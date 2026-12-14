// Licensed under the MIT License
// https://github.com/craigahobbs/fslint/blob/main/LICENSE

/** @module lib/linter */

import {ParseError, getLineStarts, getLocation, parse} from './parser.js';
import {browserGlobals, browserWritableGlobals, builtinGlobals} from './globals.js';
import {forEachChild, setParents} from './ast.js';
import {analyzeScopes} from './scope.js';
import {rules} from './rules.js';


// The default globals map (name to writable)
const defaultGlobals = new Map([
    ...builtinGlobals.map((name) => [name, false]),
    ...browserGlobals.map((name) => [name, false]),
    ...browserWritableGlobals.map((name) => [name, true])
]);


/**
 * The set of fslint rule names
 *
 * @type {Set<string>}
 */
export const ruleNames = new Set(rules.map((rule) => rule.name));


/**
 * Lint JavaScript source
 *
 * @param {string} source - The JavaScript source
 * @param {Object} [options = {}] - The lint options
 * @param {string} [options.sourceType = 'module'] - The source type - "module" or "script"
 * @param {string[]} [options.globals = []] - Additional global variable names
 * @param {Set<string>} [options.rules] - The rule names to run (default is all rules)
 * @param {function} [options.resolveImport] - Function that resolves a relative import specifier to null (unknown) or an
 *     object with "exists" (boolean) and "exports" (Set of export names, or null if unknown)
 * @returns {Object[]} The array of message objects with "ruleId" (null for parse errors), "message", "line", "column",
 *     "endLine", and "endColumn"
 */
export function lint(source, options = {}) {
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
        ast = parse(source, {'sourceType': options.sourceType ?? 'module'});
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
    let globals = defaultGlobals;
    if (options.globals !== undefined) {
        globals = new Map(defaultGlobals);
        for (const name of options.globals) {
            globals.set(name, true);
        }
    }
    const scopeManager = analyzeScopes(ast, globals);
    if (scopeManager.errors.length !== 0) {
        const [error] = scopeManager.errors;
        report(null, error.node, `Parsing error: ${error.message}`);
        return messages;
    }
    const references = new Map();
    for (const scope of scopeManager.scopes) {
        for (const ref of scope.references) {
            references.set(ref.identifier, ref);
        }
    }

    // Create the rules' handlers
    const context = {
        source,
        ast,
        lineStarts,
        scopeManager,
        'comments': ast.comments,
        getScope(node) {
            for (let current = node; current !== null; current = current.parent) {
                const scope = scopeManager.nodeScopes.get(current);
                if (scope !== undefined) {
                    return scope;
                }
            }
            /* c8 ignore next */
            return scopeManager.globalScope;
        },
        getReference(identifier) {
            return references.get(identifier) ?? null;
        },
        getText(node) {
            return source.slice(node.start, node.end);
        },
        getLocation(pos) {
            return getLocation(lineStarts, pos);
        },
        'resolveImport': options.resolveImport,
        'report': null
    };
    const enterHandlers = new Map();
    const exitHandlers = new Map();
    for (const rule of rules) {
        if (options.rules !== undefined && !options.rules.has(rule.name)) {
            continue;
        }
        const ruleContext = {...context, 'report': (node, message) => report(rule.name, node, message)};
        for (const [key, handler] of Object.entries(rule.create(ruleContext))) {
            const isExit = key.endsWith(':exit');
            const handlers = isExit ? exitHandlers : enterHandlers;
            const type = isExit ? key.slice(0, -5) : key;
            if (!handlers.has(type)) {
                handlers.set(type, []);
            }
            handlers.get(type).push(handler);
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

    return applyDirectives(messages, ast.comments, lineStarts, report);
}


// Directive comment regular expression
const rDirective = /^\s*(?:eslint|fslint)-(disable|enable|disable-line|disable-next-line)(?:\s+([^]*?))?\s*(?:--[^]*)?$/;


// Apply the disable directive comments to the messages - returns the filtered, sorted messages
function applyDirectives(messages, comments, lineStarts, report) {
    // Parse the directive comments
    const directives = [];
    for (const comment of comments) {
        const match = comment.value.match(rDirective);
        if (match === null) {
            continue;
        }
        const [, type, ruleList] = match;
        const ruleIds = ruleList ? ruleList.split(',').map((ruleId) => ruleId.trim()).filter((ruleId) => ruleId !== '') : [];
        const directive = {type, comment, 'rules': ruleIds.length ? ruleIds : null, 'used': new Set()};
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
                if (directive.comment.start < message.start) {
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

    // Report unused disable directives
    const messageCount = messages.length;
    for (const directive of directives) {
        if (directive.type === 'enable') {
            continue;
        }
        if (directive.rules === null) {
            if (directive.used.size === 0) {
                report(null, directive.comment, 'Unused eslint-disable directive (no problems were reported)');
            }
        } else {
            for (const ruleId of directive.rules) {
                if (ruleNames.has(ruleId) && !directive.used.has(ruleId)) {
                    report(null, directive.comment, `Unused eslint-disable directive (no problems were reported from '${ruleId}')`);
                }
            }
        }
    }
    result.push(...messages.slice(messageCount));

    return result.sort((msgA, msgB) => msgA.line - msgB.line || msgA.column - msgB.column);
}
