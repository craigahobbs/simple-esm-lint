// Licensed under the MIT License
// https://github.com/craigahobbs/simple-esm-lint/blob/main/LICENSE

/** @module lib/linter */

import {ParseError, getLineStarts, getLocation, parse} from './parser.js';
import {analyzeScopes, referenceKey} from './scope.js';
import {forEachChild, setParents} from './ast.js';
import {readonlyGlobals, writableGlobals} from './globals.js';
import {rules} from './rules.js';


// The default globals map (name to writable)
const defaultGlobals = new Map([
    ...readonlyGlobals.map((name) => [name, false]),
    ...writableGlobals.map((name) => [name, true])
]);


/**
 * The set of simple-esm-lint rule names
 *
 * @type {Set<string>}
 */
export const ruleNames = new Set(rules.map((rule) => rule.name));


/**
 * Lint JavaScript source
 *
 * @param {string} sourceText - The JavaScript source (a leading byte order mark is ignored)
 * @param {Object} [options = {}] - The lint options
 * @param {string[]} [options.globals = []] - Additional global variable names
 * @param {Set<string>} [options.rules] - The rule names to run (default is all rules)
 * @param {number} [options.maxLen = 140] - The maximum line length (the max-len rule)
 * @param {function} [options.resolveImport] - Function that resolves a relative import specifier to null (unknown) or an
 *     object with "exists" (boolean) and "exports" (Set of export names, or null if unknown)
 * @returns {Object[]} The array of message objects with "ruleId" (null for parse errors), "message", "line", "column",
 *     "endLine", "endColumn", and "start" (the source offset)
 */
export function lint(sourceText, options = {}) {
    try {
        return lintSource(sourceText, options);
    } catch (error) {
        // Extremely deeply nested code (e.g. a generated expression with thousands of operators) overflows the call stack
        /* c8 ignore next 3 */
        if (!(error instanceof Error && /call stack|recursion/i.test(error.message))) {
            throw error;
        }
        return [{
            'ruleId': null, 'message': 'Parsing error: Code is nested too deeply', 'line': 1, 'column': 1, 'endLine': 1, 'endColumn': 1,
            'start': 0
        }];
    }
}


// The parsed rule handler keys - map of handler key (e.g. "Program:exit") to {isExit, type}
const handlerKeys = new Map();


// Lint JavaScript source (may overflow the call stack)
function lintSource(sourceText, options) {
    // Ignore the byte order mark, if any
    const source = sourceText.startsWith('\uFEFF') ? sourceText.slice(1) : sourceText;
    const lineStarts = getLineStarts(source);
    const messages = [];
    const report = (ruleId, node, message) => {
        const start = getLocation(lineStarts, node.start);
        const end = getLocation(lineStarts, node.end);
        messages.push({
            ruleId, message, 'line': start.line, 'column': start.column + 1, 'endLine': end.line, 'endColumn': end.column + 1,
            'start': node.start
        });
    };

    // Parse
    let ast;
    try {
        ast = parse(source);
    } catch (error) {
        /* c8 ignore next 3 */
        if (!(error instanceof ParseError)) {
            throw error;
        }
        report(null, {'start': error.pos, 'end': error.pos}, `Parsing error: ${error.message}`);
        return messages;
    }
    setParents(ast);

    // Analyze scopes
    let configGlobals = defaultGlobals;
    if (options.globals !== undefined) {
        configGlobals = new Map(defaultGlobals);
        for (const name of options.globals) {
            configGlobals.set(name, true);
        }
    }
    const commentGlobals = getCommentGlobals(ast.comments, report);
    let globals = configGlobals;
    if (commentGlobals.size !== 0) {
        globals = new Map(configGlobals);
        for (const [name, {setting}] of commentGlobals) {
            if (setting === 'off') {
                globals.delete(name);
            } else {
                globals.set(name, setting === 'writable');
            }
        }
    }
    const scopeManager = analyzeScopes(ast, globals);
    if (scopeManager.errors.length !== 0) {
        const [error] = scopeManager.errors;
        report(null, error.node, `Parsing error: ${error.message}`);
        return messages;
    }

    // Create the rules' handlers
    const context = {
        source,
        lineStarts,
        scopeManager,
        'comments': ast.comments,
        configGlobals,
        commentGlobals,
        'userGlobals': new Set([...(options.globals ?? []), ...commentGlobals.keys()]),
        getScope(node) {
            let current = node;
            while (!scopeManager.nodeScopes.has(current)) {
                current = current.parent;
            }
            return scopeManager.nodeScopes.get(current);
        },
        getReference(identifier) {
            return identifier[referenceKey] ?? null;
        },
        getText(node) {
            return source.slice(node.start, node.end);
        },
        getLocation(pos) {
            return getLocation(lineStarts, pos);
        },
        'maxLen': options.maxLen ?? 140,
        'resolveImport': options.resolveImport
    };
    const enterHandlers = new Map();
    const exitHandlers = new Map();
    for (const rule of rules) {
        if (options.rules !== undefined && !options.rules.has(rule.name)) {
            continue;
        }
        const ruleContext = {...context, 'report': (node, message) => report(rule.name, node, message)};
        const ruleHandlers = rule.create(ruleContext);
        for (const key in ruleHandlers) {
            let handlerKey = handlerKeys.get(key);
            if (handlerKey === undefined) {
                const isExit = key.endsWith(':exit');
                handlerKey = {isExit, 'type': isExit ? key.slice(0, -5) : key};
                handlerKeys.set(key, handlerKey);
            }
            const handlers = handlerKey.isExit ? exitHandlers : enterHandlers;
            const typeHandlers = handlers.get(handlerKey.type);
            if (typeHandlers === undefined) {
                handlers.set(handlerKey.type, [ruleHandlers[key]]);
            } else {
                typeHandlers.push(ruleHandlers[key]);
            }
        }
    }

    // Traverse the AST
    const traverse = (node) => {
        const enter = enterHandlers.get(node.type);
        if (enter !== undefined) {
            for (const handler of enter) {
                handler(node);
            }
        }
        forEachChild(node, traverse);
        const exit = exitHandlers.get(node.type);
        if (exit !== undefined) {
            for (const handler of exit) {
                handler(node);
            }
        }
    };
    traverse(ast);

    return applyDirectives(messages, ast.comments, lineStarts, report, options.rules ?? ruleNames);
}


// Global settings of "global" directive comments
const globalSettings = {
    'null': 'readonly', 'false': 'readonly', 'readable': 'readonly', 'readonly': 'readonly',
    'true': 'writable', 'writeable': 'writable', 'writable': 'writable', 'off': 'off'
};


// Get the globals declared by "global" directive comments (e.g. "/* global name, other:writable -- description */") -
// returns a map of name to {setting, comments}
function getCommentGlobals(comments, report) {
    const commentGlobals = new Map();
    for (const comment of comments) {
        if (comment.type !== 'Block') {
            continue;
        }
        const justification = /\s-{2,}\s/.exec(comment.value);
        const directive = (justification === null ? comment.value : comment.value.slice(0, justification.index)).trim();
        const match = /^globals?(?:\s|$)/.exec(directive);
        if (match === null) {
            continue;
        }
        const items = new Map();
        for (const item of directive.slice(match[0].length).trim().replace(/(?<!\s)\s*([:,])\s*/g, '$1').split(/\s|,+/)) {
            if (item !== '') {
                const [name, value = null] = item.split(':');
                items.set(name, value);
            }
        }
        for (const [name, value] of items) {
            const setting = Object.hasOwn(globalSettings, `${value}`) ? globalSettings[`${value}`] : null;
            if (setting === null) {
                report(null, comment, `'${value}' is not a valid configuration for a global (use 'readonly', 'writable', or 'off')`);
                continue;
            }
            const commentGlobal = commentGlobals.get(name) ?? {'comments': []};
            commentGlobal.setting = setting;
            commentGlobal.comments.push(comment);
            commentGlobals.set(name, commentGlobal);
        }
    }
    return commentGlobals;
}


// Directive comment regular expression ("simple-lint-" is the prefix of simple-esm-lint's former name)
const rDirective = /^\s*(eslint|simple-esm-lint|simple-lint)-(disable|enable|disable-line|disable-next-line)(?:\s+([^]*?))?\s*(?:--[^]*)?$/;


// Apply the disable directive comments to the messages - returns the filtered, sorted messages
function applyDirectives(messages, comments, lineStarts, report, enabledRules) {
    // Parse the directive comments
    const directives = [];
    for (const comment of comments) {
        const match = comment.value.match(rDirective);
        if (match === null) {
            continue;
        }
        const [, prefix, type, ruleList] = match;
        const ruleIds = ruleList ? ruleList.split(',').map((ruleId) => ruleId.trim()).filter((ruleId) => ruleId !== '') : [];
        const directive = {prefix, type, comment, 'rules': ruleIds.length ? ruleIds : null, 'used': new Set()};
        if (type === 'disable-line' || type === 'disable-next-line') {
            const {line} = getLocation(lineStarts, type === 'disable-line' ? comment.start : comment.end);
            directive.line = type === 'disable-line' ? line : line + 1;
        }
        directives.push(directive);
    }

    // Filter the suppressed messages
    const result = messages.filter((message) => {
        let suppressedBy = null;
        for (const directive of directives) {
            if (directive.rules !== null && !directive.rules.includes(message.ruleId)) {
                continue;
            }
            if (directive.type === 'disable' || directive.type === 'enable') {
                if (directive.comment.start <= message.start) {
                    suppressedBy = directive.type === 'disable' ? directive : null;
                }
            } else if (directive.line === message.line) {
                suppressedBy = directive;
                break;
            }
        }
        if (suppressedBy !== null) {
            suppressedBy.used.add(message.ruleId);
            return false;
        }
        return true;
    });

    // Report unknown rules and unused disable directives
    const messageCount = messages.length;
    for (const directive of directives) {
        for (const ruleId of directive.rules ?? []) {
            if (!ruleNames.has(ruleId)) {
                report(null, directive.comment, `Unknown rule '${ruleId}' in ${directive.prefix}-${directive.type} directive`);
            }
        }
        if (directive.type === 'enable') {
            continue;
        }
        const unused = `Unused ${directive.prefix}-disable directive`;
        if (directive.rules === null) {
            if (directive.used.size === 0) {
                report(null, directive.comment, `${unused} (no problems were reported)`);
            }
        } else {
            for (const ruleId of directive.rules) {
                if (enabledRules.has(ruleId) && !directive.used.has(ruleId)) {
                    report(null, directive.comment, `${unused} (no problems were reported from '${ruleId}')`);
                }
            }
        }
    }
    result.push(...messages.slice(messageCount));

    return result.sort((msgA, msgB) => msgA.line - msgB.line || msgA.column - msgB.column);
}
