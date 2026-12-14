// Licensed under the MIT License
// https://github.com/craigahobbs/fslint/blob/main/LICENSE

/** @module lib/rules */

import {
    canComplete, canCompleteList, canReachEnd, getReturnStatements, hasContinue, hasLabeledJump, isAlwaysTrue, isJumpTarget
} from './flow.js';
import {forEachChild, getStaticName, isFunction, skipChain} from './ast.js';
import {getPatternIdentifiers} from './parser.js';


//
// Helpers
//

// Is an identifier a reference to an unshadowed global variable (or an undefined variable)?
function isGlobalRef(context, node, name = null) {
    if (node.type !== 'Identifier' || (name !== null && node.name !== name)) {
        return false;
    }
    const ref = context.getReference(node);
    return ref !== null && (ref.resolved === null || ref.resolved.builtin);
}


// Is a node a reference to a global object member (e.g. "Promise.reject", "window.eval")?
function isGlobalMember(context, node, objectNames, propertyName) {
    return node.type === 'MemberExpression' && getStaticName(node) === propertyName &&
        objectNames.some((objectName) => isGlobalRef(context, node.object, objectName));
}


// Is a node a call or reference to a global function (bare or via window/globalThis/self)?
function isGlobalFunction(context, node, names) {
    return names.some((name) => isGlobalRef(context, node, name) || isGlobalMember(context, node, ['window', 'globalThis', 'self'], name));
}


// Get the location range of an arrow function's "=>" token
function arrowToken(context, fn) {
    const start = context.source.lastIndexOf('=>', fn.body.start);
    return {start, 'end': start + 2};
}


// Get the location range of a function's head (for reporting)
function functionHead(context, fn) {
    const {parent} = fn;
    if (parent.type === 'MethodDefinition' || parent.type === 'PropertyDefinition' || parent.type === 'Property') {
        return {'start': parent.start, 'end': fn.body.start};
    }
    if (fn.type === 'ArrowFunctionExpression') {
        return arrowToken(context, fn);
    }
    return {'start': fn.start, 'end': fn.body.start};
}


// Get a function's description for messages (e.g. "function 'foo'", "arrow function")
function functionName(fn) {
    const {parent} = fn;
    const tokens = [];
    const isMember = parent.type === 'MethodDefinition' || parent.type === 'PropertyDefinition' ||
        (parent.type === 'Property' && parent.value === fn);
    if (isMember && parent.static) {
        tokens.push('static');
    }
    if (isMember && parent.key.type === 'PrivateIdentifier') {
        tokens.push('private');
    }
    if (fn.async) {
        tokens.push('async');
    }
    if (fn.generator) {
        tokens.push('generator');
    }
    if (isMember) {
        tokens.push(parent.kind === 'get' ? 'getter' : (parent.kind === 'set' ? 'setter' : 'method'));
    } else {
        tokens.push(fn.type === 'ArrowFunctionExpression' ? 'arrow function' : 'function');
    }
    const name = isMember ? getStaticName(parent) : null;
    if (isMember && parent.key.type === 'PrivateIdentifier') {
        tokens.push(name);
    } else if (name !== null) {
        tokens.push(`'${name}'`);
    } else if (fn.id !== null) {
        tokens.push(`'${fn.id.name}'`);
    }
    return tokens.join(' ');
}


// Report the return statements without a value and the reachable end of a function that must return a value
function checkReturnValues(context, fn, message, endMessage) {
    const returns = getReturnStatements(fn);
    for (const ret of returns) {
        if (ret.argument === null) {
            context.report(ret, message);
        }
    }
    if (canReachEnd(fn)) {
        context.report(functionHead(context, fn), returns.length === 0 ? message : endMessage);
    }
}


// Report each write reference of a variable
function reportWrites(context, variable, message, includeInit = true) {
    for (const ref of variable.references) {
        if (ref.isWrite && (includeInit || !ref.init)) {
            context.report(ref.identifier, message);
        }
    }
}


// Is a property name a duplicate of a previously seen name? - "kind" is a bit: value (1), get (2), or set (4)
function isDuplicateName(seen, name, kind) {
    const kinds = seen.get(name) ?? 0;
    seen.set(name, kinds | kind);
    return (kinds & (1 | kind)) !== 0 || (kind === 1 && kinds !== 0);
}


// Could a node evaluate to an Error object?
function couldBeError(node) {
    switch (node.type) {
    case 'Identifier':
    case 'MemberExpression':
    case 'CallExpression':
    case 'NewExpression':
    case 'TaggedTemplateExpression':
    case 'YieldExpression':
    case 'AwaitExpression':
    case 'ChainExpression':
        return true;
    case 'AssignmentExpression':
        if (node.operator === '=' || node.operator === '&&=') {
            return couldBeError(node.right);
        }
        // The left side is an identifier or member expression, which could be an Error
        return node.operator === '||=' || node.operator === '??=';
    case 'SequenceExpression':
        return couldBeError(node.expressions[node.expressions.length - 1]);
    case 'LogicalExpression':
        return node.operator === '&&' ? couldBeError(node.right) : couldBeError(node.left) || couldBeError(node.right);
    case 'ConditionalExpression':
        return couldBeError(node.consequent) || couldBeError(node.alternate);
    default:
        return false;
    }
}


// Is a node a comparison operator binary expression?
const comparisonOperators = new Set(['==', '!=', '===', '!==', '<', '>', '<=', '>=']);
const equalityOperators = new Set(['==', '!=', '===', '!==']);
function isComparison(node) {
    return node.type === 'BinaryExpression' && comparisonOperators.has(node.operator);
}


// Is a node a "null" literal, the "undefined" global, or a "void" expression?
function isNullOrUndefined(context, node) {
    return (node.type === 'Literal' && node.value === null) || isGlobalRef(context, node, 'undefined') ||
        (node.type === 'UnaryExpression' && node.operator === 'void');
}


// Is a node a statement-position expression whose value is unused?
function isUnusedExpression(node) {
    const {parent} = node;
    if (parent.type === 'ExpressionStatement') {
        return true;
    }
    if (parent.type === 'SequenceExpression') {
        return parent.expressions[parent.expressions.length - 1] !== node || isUnusedExpression(parent);
    }
    return false;
}


// Is a node inside another node?
function isInside(node, outer) {
    return node.start >= outer.start && node.end <= outer.end;
}


// Get the scope-crossing function boundary of a reference - returns true if the reference is deferred
// (inside a function or class field initializer nested within the variable's scope)
function isDeferredReference(ref, variable) {
    for (let scope = ref.from; scope !== variable.scope; scope = scope.parent) {
        if (scope.type === 'function' || scope.type === 'class-field-initializer' || scope.type === 'class-static-block') {
            return true;
        }
    }
    return false;
}


// Get the statement list of a statement list node type
function getStatementList(node) {
    return node.type === 'SwitchCase' ? node.consequent : node.body;
}
const statementListTypes = ['Program', 'BlockStatement', 'StaticBlock', 'SwitchCase'];


// Create a handlers object with the same handler for several node types
function handleTypes(types, handler) {
    return Object.fromEntries(types.map((type) => [type, handler]));
}


// Is an expression a constant value (eslint's no-constant-condition algorithm, plus string concatenation)
function isConstant(context, node, inBooleanPosition) {
    switch (node.type) {
    case 'Literal':
    case 'ArrowFunctionExpression':
    case 'FunctionExpression':
    case 'ClassExpression':
    case 'ObjectExpression':
        return true;
    case 'TemplateLiteral':
        return (inBooleanPosition && node.quasis.some((quasi) => quasi.value.cooked !== '')) ||
            node.expressions.every((expr) => isConstant(context, expr, false));
    case 'ArrayExpression':
        return inBooleanPosition || node.elements.every((elem) => elem === null || isConstant(context, elem, false));
    case 'UnaryExpression':
        if (node.operator === 'void' || (node.operator === 'typeof' && inBooleanPosition)) {
            return true;
        }
        return isConstant(context, node.argument, node.operator === '!');
    case 'BinaryExpression':
        // String concatenation with a non-empty string is always truthy
        if (inBooleanPosition && node.operator === '+' && [node.left, node.right].some(
            (operand) => (operand.type === 'Literal' && typeof operand.value === 'string' && operand.value !== '') ||
                (operand.type === 'TemplateLiteral' && operand.quasis.some((quasi) => quasi.value.cooked !== ''))
        )) {
            return true;
        }
        return node.operator !== 'in' && isConstant(context, node.left, false) && isConstant(context, node.right, false);
    case 'LogicalExpression': {
        const isLeftConstant = isConstant(context, node.left, inBooleanPosition);
        const isRightConstant = isConstant(context, node.right, inBooleanPosition);
        return (isLeftConstant && isRightConstant) ||
            (isLeftConstant && isLogicalIdentity(node.left, node.operator)) ||
            (inBooleanPosition && isRightConstant && isLogicalIdentity(node.right, node.operator));
    }
    case 'NewExpression':
        return inBooleanPosition;
    case 'AssignmentExpression':
        if (node.operator === '=') {
            return isConstant(context, node.right, inBooleanPosition);
        }
        return (node.operator === '||=' || node.operator === '&&=') && inBooleanPosition &&
            isLogicalIdentity(node.right, node.operator.slice(0, 2));
    case 'SequenceExpression':
        return isConstant(context, node.expressions[node.expressions.length - 1], inBooleanPosition);
    case 'SpreadElement':
        return isConstant(context, node.argument, inBooleanPosition);
    case 'CallExpression':
        return isGlobalRef(context, node.callee, 'Boolean') &&
            (node.arguments.length === 0 || isConstant(context, node.arguments[0], true));
    case 'Identifier':
        return isGlobalRef(context, node, 'undefined');
    default:
        return false;
    }
}


function isLogicalIdentity(node, operator) {
    switch (node.type) {
    case 'Literal':
        return (operator === '||' && Boolean(node.value)) || (operator === '&&' && !node.value);
    case 'UnaryExpression':
        return operator === '&&' && node.operator === 'void';
    case 'LogicalExpression':
        return operator === node.operator && (isLogicalIdentity(node.left, operator) || isLogicalIdentity(node.right, operator));
    case 'AssignmentExpression':
        return node.operator === `${operator}=` && isLogicalIdentity(node.right, operator);
    default:
        return false;
    }
}


// Does an expression have constant nullishness (i.e. it is always or never null/undefined)?
function hasConstantNullishness(context, node, nonNullish) {
    if (nonNullish && isNullOrUndefined(context, node)) {
        return false;
    }
    switch (node.type) {
    case 'ObjectExpression':
    case 'ArrayExpression':
    case 'ArrowFunctionExpression':
    case 'FunctionExpression':
    case 'ClassExpression':
    case 'NewExpression':
    case 'Literal':
    case 'TemplateLiteral':
    case 'UpdateExpression':
    case 'BinaryExpression':
    case 'UnaryExpression':
        return true;
    case 'CallExpression':
        return ['Boolean', 'String', 'Number'].some((name) => isGlobalRef(context, node.callee, name));
    case 'LogicalExpression':
        return node.operator === '??' && hasConstantNullishness(context, node.right, true);
    case 'AssignmentExpression':
        if (node.operator === '=') {
            return hasConstantNullishness(context, node.right, nonNullish);
        }
        return !['&&=', '||=', '??='].includes(node.operator);
    case 'SequenceExpression':
        return hasConstantNullishness(context, node.expressions[node.expressions.length - 1], nonNullish);
    case 'Identifier':
        return isGlobalRef(context, node, 'undefined');
    default:
        return false;
    }
}


// Is an expression always a newly-constructed object?
function isAlwaysNew(context, node) {
    switch (node.type) {
    case 'ObjectExpression':
    case 'ArrayExpression':
    case 'ArrowFunctionExpression':
    case 'FunctionExpression':
    case 'ClassExpression':
        return true;
    case 'NewExpression':
        return context.getReference(node.callee)?.resolved?.builtin === true;
    case 'Literal':
        return node.regex !== undefined;
    case 'SequenceExpression':
        return isAlwaysNew(context, node.expressions[node.expressions.length - 1]);
    case 'AssignmentExpression':
        return node.operator === '=' && isAlwaysNew(context, node.right);
    case 'ConditionalExpression':
        return isAlwaysNew(context, node.consequent) && isAlwaysNew(context, node.alternate);
    default:
        return false;
    }
}


// Are two expressions the same reference (e.g. "a", "this.a", "a.b[0]")?
function isSameReference(nodeA, nodeB) {
    const left = skipChain(nodeA);
    const right = skipChain(nodeB);
    if (left.type !== right.type) {
        return false;
    }
    switch (left.type) {
    case 'ThisExpression':
    case 'Super':
        return true;
    case 'Identifier':
    case 'PrivateIdentifier':
        return left.name === right.name;
    case 'MemberExpression': {
        const name = getStaticName(left);
        if (name !== null) {
            return name === getStaticName(right) && isSameReference(left.object, right.object);
        }
        return left.computed === right.computed && isSameReference(left.object, right.object) &&
            isSameReference(left.property, right.property);
    }
    default:
        return false;
    }
}


// Get a string key for an expression's syntax (ignoring whitespace, comments, and parentheses)
function getNodeKey(node) {
    return JSON.stringify(node, (key, value) => {
        if (key === 'start' || key === 'end' || key === 'parent' || key === 'parenthesized') {
            return undefined;
        }
        return typeof value === 'bigint' ? `${value}n` : value;
    });
}


// Get the class body and static-ness of the method or field that contains a node ("this" context)
function getThisClass(node) {
    let isStatic = false;
    for (let current = node.parent; current !== null; current = current.parent) {
        if (current.type === 'FunctionExpression' || current.type === 'FunctionDeclaration') {
            const {parent} = current;
            if (parent.type !== 'MethodDefinition') {
                return null;
            }
            isStatic = parent.static;
        } else if (current.type === 'PropertyDefinition' || current.type === 'StaticBlock') {
            isStatic ||= current.static || current.type === 'StaticBlock';
        } else if (current.type === 'ClassBody') {
            return {'body': current, isStatic};
        }
    }
    return null;
}


// Is a call expression a call to a known async function (in the same file)?
function getAsyncCallName(context, call) {
    const callee = skipChain(call.callee);
    if (callee.type === 'Identifier') {
        const variable = context.getReference(callee).resolved;
        if (variable === null || variable.defs.length !== 1) {
            return null;
        }
        const [def] = variable.defs;
        let fn = null;
        if (def.type === 'FunctionName' && def.node.type === 'FunctionDeclaration') {
            fn = def.node;
        } else if (def.type === 'Variable' && def.kind === 'const' && def.node.init !== null && def.node.id === def.name) {
            fn = def.node.init;
        }
        return fn !== null && isFunction(fn) && fn.async && !fn.generator ? callee.name : null;
    }

    // this.asyncMethod()
    if (callee.type === 'MemberExpression' && callee.object.type === 'ThisExpression' && !callee.computed) {
        const thisClass = getThisClass(callee);
        const name = getStaticName(callee);
        if (thisClass !== null && thisClass.body.body.some((element) => (
            element.type === 'MethodDefinition' && element.kind === 'method' && element.static === thisClass.isStatic &&
                getStaticName(element) === name && element.value.async && !element.value.generator
        ))) {
            return `this.${name}`;
        }
    }
    return null;
}


//
// Constructor super() analysis
//

function analyzeConstructor(fn, onThisBeforeSuper) {
    const result = {'superCalls': [], 'duplicates': [], 'missing': false, 'returnsValue': false};
    const walkExpr = (node, state) => {
        switch (node.type) {
        case 'ThisExpression':
        case 'Super':
            if (!state.called) {
                onThisBeforeSuper(node);
            }
            return;
        case 'CallExpression':
            if (node.callee.type === 'Super') {
                for (const arg of node.arguments) {
                    walkExpr(arg, state);
                }
                result.superCalls.push(node);
                if (state.maybeCalled || state.inLoop) {
                    result.duplicates.push(node);
                }
                state.called = true;
                state.maybeCalled = true;
                return;
            }
            break;
        case 'FunctionExpression':
        case 'ArrowFunctionExpression':
            return;
        case 'ClassExpression':
            if (node.superClass !== null) {
                walkExpr(node.superClass, state);
            }
            return;
        case 'LogicalExpression': {
            walkExpr(node.left, state);
            const {called} = state;
            walkExpr(node.right, state);
            state.called = called;
            return;
        }
        case 'ConditionalExpression': {
            walkExpr(node.test, state);
            const stateA = {...state};
            const stateB = {...state};
            walkExpr(node.consequent, stateA);
            walkExpr(node.alternate, stateB);
            state.called = stateA.called && stateB.called;
            state.maybeCalled = stateA.maybeCalled || stateB.maybeCalled;
            return;
        }
        // no default
        }
        forEachChild(node, (child) => walkExpr(child, state));
    };
    const merge = (state, stateA, stateB) => {
        state.terminated = stateA.terminated && stateB.terminated;
        state.called = (stateA.terminated || stateA.called) && (stateB.terminated || stateB.called);
        state.maybeCalled = (!stateA.terminated && stateA.maybeCalled) || (!stateB.terminated && stateB.maybeCalled);
    };
    const canIterate = (body) => canComplete(body) || hasContinue(body, null);
    const walkStmt = (node, state) => {
        if (state.terminated) {
            return;
        }
        switch (node.type) {
        case 'BlockStatement':
            for (const stmt of node.body) {
                walkStmt(stmt, state);
            }
            break;
        case 'IfStatement': {
            walkExpr(node.test, state);
            const stateA = {...state};
            const stateB = {...state};
            walkStmt(node.consequent, stateA);
            if (node.alternate !== null) {
                walkStmt(node.alternate, stateB);
            }
            merge(state, stateA, stateB);
            break;
        }
        case 'ReturnStatement':
            if (node.argument !== null) {
                walkExpr(node.argument, state);
                result.returnsValue = true;
            } else if (!state.called) {
                result.missing = true;
            }
            state.terminated = true;
            break;
        case 'ThrowStatement':
            walkExpr(node.argument, state);
            state.terminated = true;
            break;
        case 'DoWhileStatement': {
            const {inLoop} = state;
            state.inLoop ||= canIterate(node.body);
            walkStmt(node.body, state);
            walkExpr(node.test, state);
            state.inLoop = inLoop;
            break;
        }
        case 'ForStatement':
        case 'ForInStatement':
        case 'ForOfStatement':
        case 'WhileStatement': {
            const init = node.init ?? node.right ?? node.test;
            if (init !== null) {
                if (init.type === 'VariableDeclaration') {
                    walkStmt(init, state);
                } else {
                    walkExpr(init, state);
                }
            }
            const bodyState = {...state, 'inLoop': state.inLoop || canIterate(node.body)};
            walkStmt(node.body, bodyState);
            state.maybeCalled ||= bodyState.maybeCalled;

            // An infinite loop's body is always executed
            if (node.type !== 'ForInStatement' && node.type !== 'ForOfStatement' && isAlwaysTrue(node.test)) {
                state.called ||= bodyState.called;
            }
            break;
        }
        case 'TryStatement': {
            const stateA = {...state};
            walkStmt(node.block, stateA);
            if (node.handler !== null) {
                const stateB = {...state, 'maybeCalled': state.maybeCalled || stateA.maybeCalled};
                walkStmt(node.handler.body, stateB);
                merge(state, stateA, stateB);
            } else {
                Object.assign(state, stateA);
            }
            if (node.finalizer !== null) {
                walkStmt(node.finalizer, state);
            }
            break;
        }
        case 'SwitchStatement': {
            // Walk each case, falling through to the next case unless it ends with a break or return
            walkExpr(node.discriminant, state);
            let allCalled = node.cases.some((switchCase) => switchCase.test === null);
            let {maybeCalled} = state;
            let caseState = null;
            for (const switchCase of node.cases) {
                caseState ??= {...state};
                for (const stmt of switchCase.consequent) {
                    walkStmt(stmt, caseState);
                }
                if (caseState.terminated || switchCase.consequent.at(-1)?.type === 'BreakStatement' || switchCase === node.cases.at(-1)) {
                    allCalled &&= caseState.terminated || caseState.called;
                    maybeCalled ||= !caseState.terminated && caseState.maybeCalled;
                    caseState = null;
                }
            }
            state.called ||= allCalled;
            state.maybeCalled = maybeCalled;
            break;
        }
        case 'LabeledStatement':
            walkStmt(node.body, state);
            break;
        case 'FunctionDeclaration':
            break;
        case 'ClassDeclaration':
            if (node.superClass !== null) {
                walkExpr(node.superClass, state);
            }
            break;
        default:
            forEachChild(node, (child) => walkExpr(child, state));
        }
    };

    const state = {'called': false, 'maybeCalled': false, 'terminated': false, 'inLoop': false};
    for (const stmt of fn.body.body) {
        walkStmt(stmt, state);
    }
    if (!state.terminated && !state.called) {
        result.missing = true;
    }
    return result;
}


//
// Regular expression helpers
//

// Parse the character class contents of a regular expression pattern - returns an array of arrays of code points
function getCharacterClasses(pattern, flags) {
    const isUnicode = flags.includes('u') || flags.includes('v');
    const classes = [];
    let current = null;
    for (let ix = 0; ix < pattern.length; ix++) {
        const ch = isUnicode ? pattern.codePointAt(ix) : pattern.charCodeAt(ix);
        if (ch > 0xffff) {
            ix++;
        }
        if (ch === 92) {
            // Escape
            const escapeStart = ix;
            const next = pattern[ix + 1];
            let code = null;
            const hex4 = /^u([0-9a-fA-F]{4})/.exec(pattern.slice(ix + 1));
            const hexBrace = /^u\{([0-9a-fA-F]+)\}/.exec(pattern.slice(ix + 1));
            const hex2 = /^x([0-9a-fA-F]{2})/.exec(pattern.slice(ix + 1));
            if (hexBrace !== null && isUnicode) {
                code = parseInt(hexBrace[1], 16);
                ix += hexBrace[0].length;
            } else if (hex4 !== null) {
                code = parseInt(hex4[1], 16);
                ix += hex4[0].length;
            } else if (hex2 !== null) {
                code = parseInt(hex2[1], 16);
                ix += hex2[0].length;
            } else if (isUnicode && /^[pPq]\{[^}]*\}/.test(pattern.slice(ix + 1))) {
                // Unicode property escape or class string disjunction
                ix = pattern.indexOf('}', ix);
            } else {
                ix += 1;
                if (next !== undefined && !/[dDwWsSpPqck0-9]/.test(next)) {
                    // Control or identity escape (control escape values are irrelevant to the checks)
                    code = isUnicode ? pattern.codePointAt(ix) : pattern.charCodeAt(ix);
                }
            }
            if (current !== null) {
                current.push(code === null ? null : [code, escapeStart]);
            }
        } else if (current === null) {
            if (ch === 91) {
                current = [];
                classes.push(current);
            }
        } else if (ch === 93) {
            current = null;
        } else if (ch === 45 && current.length !== 0 && pattern[ix + 1] !== ']') {
            // Range operator
            current.push(null);
        } else {
            current.push([ch, ch > 0xffff ? ix - 1 : ix]);
        }
    }
    return classes;
}


const rCombiningMark = /^\p{M}$/u;


// Check a regular expression for misleading character classes - returns an array of [message, pattern index] or null
function getMisleadingCharacterClass(pattern, flags) {
    const isUnicode = flags.includes('u') || flags.includes('v');
    for (const chars of getCharacterClasses(pattern, flags)) {
        for (let ix = 1; ix < chars.length; ix++) {
            if (chars[ix - 1] === null || chars[ix] === null) {
                continue;
            }
            const [prev, prevIndex] = chars[ix - 1];
            const [ch] = chars[ix];
            if (!isUnicode && prev >= 0xd800 && prev <= 0xdbff && ch >= 0xdc00 && ch <= 0xdfff) {
                return ["Unexpected surrogate pair in character class. Use 'u' flag.", prevIndex];
            }
            if (ch <= 0x10ffff && rCombiningMark.test(String.fromCodePoint(ch)) && !rCombiningMark.test(String.fromCodePoint(prev))) {
                return ['Unexpected combined character in character class.', prevIndex];
            }
            if (ch >= 0x1f3fb && ch <= 0x1f3ff) {
                return ['Unexpected modified Emoji in character class.', prevIndex];
            }
            if (prev >= 0x1f1e6 && prev <= 0x1f1ff && ch >= 0x1f1e6 && ch <= 0x1f1ff) {
                return ['Unexpected national flag in character class.', prevIndex];
            }
            if (ch === 0x200d && ix + 1 < chars.length) {
                return ['Unexpected joined character sequence in character class.', prevIndex];
            }
        }
    }
    return null;
}


// Get the pattern and flags of a "RegExp(...)" or "new RegExp(...)" call with string literal arguments (or null)
function getRegExpCallArgs(context, node) {
    if (!isGlobalRef(context, node.callee, 'RegExp') || node.arguments.length === 0) {
        return null;
    }
    const [pattern, flags] = node.arguments;
    if (pattern.type !== 'Literal' || typeof pattern.value !== 'string') {
        return null;
    }
    if (flags !== undefined && (flags.type !== 'Literal' || typeof flags.value !== 'string')) {
        return null;
    }
    return {'pattern': pattern.value, 'flags': flags === undefined ? '' : flags.value};
}


//
// Rules
//

/**
 * The fslint rules - objects with "name", "description", and "create" (function returning a handlers object)
 *
 * @type {Object[]}
 */
export const rules = [];
function rule(name, description, create) {
    rules.push({name, description, create});
}


rule('array-callback-return', 'Require return values in array method callbacks', (context) => {
    const methods = new Set([
        'every', 'filter', 'find', 'findIndex', 'findLast', 'findLastIndex', 'flatMap', 'map', 'reduce', 'reduceRight', 'some',
        'sort', 'toSorted'
    ]);
    return {
        'CallExpression': (node) => {
            const callee = skipChain(node.callee);
            if (callee.type !== 'MemberExpression') {
                return;
            }
            const name = getStaticName(callee);
            let callback;
            if (methods.has(name)) {
                [callback] = node.arguments;
            } else if (name === 'from' && isGlobalRef(context, callee.object, 'Array')) {
                [, callback] = node.arguments;
            }
            if (callback === undefined || !isFunction(callback) || callback.async || callback.generator) {
                return;
            }
            const method = name === 'from' ? 'Array.from' : `Array.prototype.${name}`;
            const fnName = functionName(callback);
            checkReturnValues(
                context, callback, `${method}() expects a return value from ${fnName}.`,
                `${method}() expects a value to be returned at the end of ${fnName}.`
            );
        }
    };
});


rule('consistent-return', 'Require return statements to either always or never specify values', (context) => {
    const functionReturns = [];
    const check = (fn) => {
        const returns = functionReturns.pop();
        if (!returns.some((ret) => ret.argument !== null)) {
            return;
        }
        const name = functionName(fn);
        const expectValue = returns[0].argument !== null;
        for (const ret of returns) {
            if ((ret.argument !== null) !== expectValue) {
                const name1 = name[0].toUpperCase() + name.slice(1);
                context.report(ret, `${name1} expected ${expectValue ? 'a' : 'no'} return value.`);
            }
        }
        if (canReachEnd(fn)) {
            let loc = fn.id ?? fn;
            if (fn.type === 'ArrowFunctionExpression') {
                loc = arrowToken(context, fn);
            } else if (fn.parent.type === 'MethodDefinition' || (fn.parent.type === 'Property' && fn.parent.method)) {
                loc = fn.parent.key;
            }
            context.report(loc, `Expected to return a value at the end of ${name}.`);
        }
    };
    const enter = () => {
        functionReturns.push([]);
    };
    return {
        ...handleTypes(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'], enter),
        ...handleTypes(['FunctionDeclaration:exit', 'FunctionExpression:exit', 'ArrowFunctionExpression:exit'], check),
        'ReturnStatement': (node) => {
            functionReturns.at(-1).push(node);
        }
    };
});


rule('class-methods-use-this', "Enforce that class methods use 'this'", (context) => {
    // The stack of "uses this" flags of functions, class field initializers, and static blocks
    const usesThis = [];
    const push = () => {
        usesThis.push(false);
    };
    const pop = () => {
        usesThis.pop();
    };
    const markUsed = () => {
        if (usesThis.length !== 0) {
            usesThis[usesThis.length - 1] = true;
        }
    };
    const isFieldValue = (fn) => fn.parent.type === 'PropertyDefinition' && fn.parent.value === fn;
    const exitFunction = (fn) => {
        const {parent} = fn;
        const isInstanceMethod = (parent.type === 'MethodDefinition' && parent.kind !== 'constructor') || isFieldValue(fn);
        if (!usesThis.pop() && isInstanceMethod && !parent.static) {
            context.report(functionHead(context, fn), `Expected 'this' to be used by class ${functionName(fn)}.`);
        }
    };
    // Does a computed class field key use "this" (it is evaluated outside the field initializer)?
    const keyUsesThis = (node) => {
        let found = node.type === 'ThisExpression' || node.type === 'Super';
        if (!found && node.type !== 'FunctionExpression') {
            forEachChild(node, (child) => {
                found ||= keyUsesThis(child);
            });
        }
        return found;
    };
    return {
        'FunctionDeclaration': push,
        'FunctionDeclaration:exit': exitFunction,
        'FunctionExpression': push,
        'FunctionExpression:exit': exitFunction,
        'ArrowFunctionExpression': (node) => {
            if (isFieldValue(node)) {
                push();
            }
        },
        'ArrowFunctionExpression:exit': (node) => {
            if (isFieldValue(node)) {
                exitFunction(node);
            }
        },
        'PropertyDefinition': (node) => {
            if (node.computed && keyUsesThis(node.key)) {
                markUsed();
            }
            push();
        },
        'PropertyDefinition:exit': pop,
        'StaticBlock': push,
        'StaticBlock:exit': pop,
        'ThisExpression': markUsed,
        'Super': markUsed
    };
});


rule('constructor-super', "Require 'super()' calls in constructors of derived classes", (context) => ({
    'MethodDefinition': (node) => {
        const {superClass} = node.parent.parent;
        if (node.kind !== 'constructor' || superClass === null) {
            return;
        }
        const result = analyzeConstructor(node.value, () => null);
        if (superClass.type === 'Literal' && superClass.value === null) {
            for (const superCall of result.superCalls) {
                context.report(superCall, "Unexpected 'super()' because 'super' is not a constructor.");
            }
            return;
        }
        if (result.superCalls.length === 0 && !result.returnsValue) {
            context.report(node.key, "Expected to call 'super()'.");
        } else if (result.missing) {
            context.report(node.key, "Lacked a call of 'super()' in some code paths.");
        }
        for (const superCall of result.duplicates) {
            context.report(superCall, "Unexpected duplicate 'super()'.");
        }
    }
}));


rule('dot-notation', 'Enforce dot notation whenever possible', (context) => ({
    'MemberExpression': (node) => {
        const {property} = node;
        let name = null;
        let key = null;
        if (node.computed && property.type === 'Literal' &&
            (typeof property.value === 'string' || typeof property.value === 'boolean' || property.raw === 'null')) {
            name = String(property.value);
            key = JSON.stringify(property.value);
        } else if (node.computed && property.type === 'TemplateLiteral' && property.expressions.length === 0) {
            name = property.quasis[0].value.cooked;
            key = `\`${name}\``;
        }
        if (name !== null && /^[a-zA-Z_$][\w$]*$/.test(name)) {
            context.report(property, `[${key}] is better written in dot notation.`);
        }
    }
}));


rule('eqeqeq', "Require the use of '===' and '!=='", (context) => ({
    'BinaryExpression': (node) => {
        if (node.operator === '==' || node.operator === '!=') {
            const start = context.source.indexOf(node.operator, node.left.end);
            context.report({start, 'end': start + 2}, `Expected '${node.operator}=' and instead saw '${node.operator}'.`);
        }
    }
}));


rule('for-direction', "Enforce a 'for' loop update clause that moves the counter in the right direction", (context) => {
    const getDirection = (update, name) => {
        if (update.type === 'UpdateExpression' && update.argument.type === 'Identifier' && update.argument.name === name) {
            return update.operator === '++' ? 1 : -1;
        }
        if (update.type === 'AssignmentExpression' && update.left.type === 'Identifier' && update.left.name === name &&
            (update.operator === '+=' || update.operator === '-=')) {
            const {right} = update;
            let sign = 0;
            if (right.type === 'Literal' && typeof right.value === 'number') {
                sign = Math.sign(right.value);
            } else if (right.type === 'UnaryExpression' && right.operator === '-' && right.argument.type === 'Literal' &&
                typeof right.argument.value === 'number') {
                sign = -Math.sign(right.argument.value);
            }
            return update.operator === '+=' ? sign : -sign;
        }
        return 0;
    };
    return {
        'ForStatement': (node) => {
            const {test, update} = node;
            if (test === null || update === null || test.type !== 'BinaryExpression') {
                return;
            }
            let counterDirection;
            if (test.operator === '<' || test.operator === '<=') {
                counterDirection = 1;
            } else if (test.operator === '>' || test.operator === '>=') {
                counterDirection = -1;
            } else {
                return;
            }
            let direction = 0;
            if (test.left.type === 'Identifier') {
                direction = getDirection(update, test.left.name);
            } else if (test.right.type === 'Identifier') {
                direction = -getDirection(update, test.right.name);
            }
            if (direction !== 0 && direction !== counterDirection) {
                context.report(node, 'The update clause in this loop moves the variable in the wrong direction.');
            }
        }
    };
});


rule('func-style', 'Require function declarations instead of function expressions assigned to variables', (context) => ({
    'FunctionExpression': (node) => {
        if (node.parent.type === 'VariableDeclarator') {
            context.report(node.parent, 'Expected a function declaration.');
        }
    }
}));


rule('getter-return', 'Enforce return statements in getters', (context) => {
    const checkGetter = (fn, name) => {
        if (isFunction(fn)) {
            checkReturnValues(context, fn, `Expected to return a value in ${name}.`, `Expected ${name} to always return a value.`);
        }
    };
    const checkAccessor = (node) => {
        if (node.kind === 'get') {
            checkGetter(node.value, functionName(node.value));
        }
    };
    const checkDescriptor = (descriptor) => {
        if (descriptor?.type !== 'ObjectExpression') {
            return;
        }
        for (const prop of descriptor.properties) {
            if (prop.type === 'Property' && getStaticName(prop) === 'get' && prop.kind === 'init') {
                checkGetter(prop.value, prop.method ? "method 'get'" : functionName(prop.value));
            }
        }
    };
    return {
        'MethodDefinition': checkAccessor,
        'Property': checkAccessor,
        'CallExpression': (node) => {
            const callee = skipChain(node.callee);
            if (isGlobalMember(context, callee, ['Object', 'Reflect'], 'defineProperty')) {
                checkDescriptor(node.arguments[2]);
            } else if (isGlobalMember(context, callee, ['Object'], 'defineProperties') ||
                isGlobalMember(context, callee, ['Object'], 'create')) {
                const [, descriptors] = node.arguments;
                if (descriptors?.type === 'ObjectExpression') {
                    for (const prop of descriptors.properties) {
                        if (prop.type === 'Property') {
                            checkDescriptor(prop.value);
                        }
                    }
                }
            }
        }
    };
});


rule('max-len', 'Enforce a maximum line length of 140', (context) => ({
    'Program': () => {
        const {source, lineStarts} = context;
        // A tab is at most 4 columns
        const maxChars = source.includes('\t') ? 35 : 140;
        lineStarts.forEach((lineStart, ix) => {
            // Fast check using the length including the line terminator
            const lineEnd = ix + 1 < lineStarts.length ? lineStarts[ix + 1] : source.length;
            if (lineEnd - lineStart <= maxChars) {
                return;
            }
            const line = source.slice(lineStart, lineEnd).replace(/(?:\r\n|[\r\n\u2028\u2029])$/, '');
            if (line.length <= 140 && !line.includes('\t')) {
                return;
            }
            // The length in code points, with tabs expanded
            let length = line.length - (line.match(/[\ud800-\udbff][\udc00-\udfff]/g)?.length ?? 0);
            if (line.includes('\t')) {
                length = 0;
                for (const ch of line) {
                    length += ch === '\t' ? 4 - (length % 4) : 1;
                }
            }
            if (length > 140) {
                const message = `This line has a length of ${length}. Maximum allowed is 140.`;
                context.report({'start': lineStart, 'end': lineStart + line.length}, message);
            }
        });
    }
}));


rule('no-async-promise-executor', 'Disallow using an async function as a Promise executor', (context) => ({
    'NewExpression': (node) => {
        const [executor] = node.arguments;
        if (isGlobalRef(context, node.callee, 'Promise') && executor !== undefined && isFunction(executor) && executor.async) {
            context.report({'start': executor.start, 'end': executor.start + 5}, 'Promise executor functions should not be async.');
        }
    }
}));


rule('no-caller', "Disallow the use of 'arguments.caller' or 'arguments.callee'", (context) => ({
    'MemberExpression': (node) => {
        if (node.object.type === 'Identifier' && node.object.name === 'arguments' && !node.computed &&
            (node.property.name === 'callee' || node.property.name === 'caller')) {
            context.report(node, `Avoid arguments.${node.property.name}.`);
        }
    }
}));


rule('no-case-declarations', 'Disallow lexical declarations in case clauses', (context) => ({
    'SwitchCase': (node) => {
        for (const stmt of node.consequent) {
            if ((stmt.type === 'VariableDeclaration' && stmt.kind !== 'var') || stmt.type === 'FunctionDeclaration' ||
                stmt.type === 'ClassDeclaration') {
                context.report(stmt, 'Unexpected lexical declaration in case block.');
            }
        }
    }
}));


rule('no-class-call', "Disallow calling a class without 'new'", (context) => ({
    'CallExpression': (node) => {
        const callee = skipChain(node.callee);
        const variable = callee.type === 'Identifier' ? context.getReference(callee)?.resolved : null;
        if (variable?.defs[0]?.type === 'ClassName') {
            context.report(node, `Class constructor '${callee.name}' cannot be invoked without 'new'.`);
        }
    }
}));


rule('no-compare-neg-zero', 'Disallow comparing against -0', (context) => {
    const isNegZero = (node) => node.type === 'UnaryExpression' && node.operator === '-' && node.argument.type === 'Literal' &&
        node.argument.value === 0;
    return {
        'BinaryExpression': (node) => {
            if (isComparison(node) && (isNegZero(node.left) || isNegZero(node.right))) {
                context.report(node, `Do not use the '${node.operator}' operator to compare against -0.`);
            }
        }
    };
});


rule('no-cond-assign', 'Disallow assignment operators in conditional expressions (unless parenthesized)', (context) => {
    const check = (node) => {
        const {test} = node;
        const required = node.type === 'ConditionalExpression' ? 2 : 1;
        if (test !== null && test.type === 'AssignmentExpression' && (test.parenthesized ?? 0) < required) {
            context.report(test, 'Expected a conditional expression and instead saw an assignment.');
        }
    };
    return handleTypes(['IfStatement', 'WhileStatement', 'DoWhileStatement', 'ForStatement', 'ConditionalExpression'], check);
});


rule('no-confusing-precedence', 'Disallow expressions whose operator precedence is likely misunderstood', (context) => ({
    'BinaryExpression': (node) => {
        // "!a == b" - the negation applies only to the left operand
        const {left, right, operator} = node;
        const isNegation = (operand) => operand.type === 'UnaryExpression' && operand.operator === '!';
        if (comparisonOperators.has(operator) && isNegation(left) && !left.parenthesized && !isNegation(left.argument) &&
            !isNegation(right) && !(right.type === 'Literal' && typeof right.value === 'boolean')) {
            context.report(
                node, `The '!' operator applies only to the left operand of '${operator}' - wrap the comparison in parentheses.`
            );
        }

        // "a & b === c" - the comparison is evaluated before the bitwise operator
        if ((operator === '&' || operator === '|' || operator === '^') &&
            [left, right].some((operand) => isComparison(operand) && !operand.parenthesized)) {
            context.report(node, `The comparison is evaluated before the bitwise '${operator}' operator - add parentheses.`);
        }
    }
}));


rule('no-const-assign', 'Disallow reassigning const variables', (context) => ({
    'Program:exit': () => {
        for (const variable of context.scopeManager.variables) {
            if (variable.defs.some((def) => def.type === 'Variable' && def.kind === 'const')) {
                reportWrites(context, variable, `'${variable.name}' is constant.`, false);
            }
        }
    }
}));


rule('no-constant-binary-expression', 'Disallow expressions where the operation does not affect the value', (context) => ({
    'LogicalExpression': (node) => {
        if (node.operator === '??') {
            if (hasConstantNullishness(context, node.left, false)) {
                context.report(node.left, 'Unexpected constant nullishness on the left-hand side of a `??` expression.');
            }
        } else if (isConstant(context, node.left, true)) {
            context.report(node.left, `Unexpected constant truthiness on the left-hand side of a \`${node.operator}\` expression.`);
        }
    },
    'BinaryExpression': (node) => {
        if (!equalityOperators.has(node.operator)) {
            return;
        }
        const {left, right} = node;
        const message = (otherSide) => (
            `Unexpected constant binary expression. Compares constantly with the ${otherSide}-hand side of the \`${node.operator}\`.`
        );
        if (isNullOrUndefined(context, left) && hasConstantNullishness(context, right, false)) {
            context.report(right, message('left'));
        } else if (isNullOrUndefined(context, right) && hasConstantNullishness(context, left, false)) {
            context.report(left, message('right'));
        } else if (isAlwaysNew(context, left) || isAlwaysNew(context, right)) {
            context.report(
                isAlwaysNew(context, right) ? right : left,
                'Unexpected comparison to newly constructed object. These two values can never be equal.'
            );
        }
    }
}));


rule('no-constant-condition', 'Disallow constant expressions in conditions', (context) => {
    const check = (node) => {
        const {test} = node;
        if (test === null || (node.type === 'WhileStatement' && test.type === 'Literal' && test.value === true)) {
            return;
        }
        if (isConstant(context, test, true)) {
            context.report(test, 'Unexpected constant condition.');
        }
    };
    return handleTypes(['IfStatement', 'WhileStatement', 'DoWhileStatement', 'ForStatement', 'ConditionalExpression'], check);
});


rule('no-debugger', "Disallow the use of 'debugger'", (context) => ({
    'DebuggerStatement': (node) => {
        context.report(node, "Unexpected 'debugger' statement.");
    }
}));


rule('no-dupe-class-members', 'Disallow duplicate class members', (context) => ({
    'ClassBody': (node) => {
        const seen = new Map();
        for (const element of node.body) {
            if (element.type === 'StaticBlock' || element.key.type === 'PrivateIdentifier') {
                continue;
            }
            const name = getStaticName(element);
            if (name === null) {
                continue;
            }
            const kind = element.kind === 'get' ? 2 : (element.kind === 'set' ? 4 : 1);
            if (isDuplicateName(seen, `${element.static ? 'static ' : ''}${name}`, kind)) {
                context.report(element.key, `Duplicate name '${name}'.`);
            }
        }
    }
}));


rule('no-dupe-else-if', 'Disallow duplicate conditions in if-else-if chains', (context) => {
    const splitBy = (node, operator) => (
        node.type === 'LogicalExpression' && node.operator === operator && !node.parenthesized
            ? [...splitBy(node.left, operator), ...splitBy(node.right, operator)] : [node]
    );
    const text = (node) => context.getText(node);
    const isSubset = (setA, setB) => setA.every((itemA) => setB.some((itemB) => text(itemA) === text(itemB)));
    return {
        'IfStatement': (node) => {
            const {test} = node;
            const conditions = test.type === 'LogicalExpression' && test.operator === '&&' ? [test, ...splitBy(test, '&&')] : [test];
            let listToCheck = conditions.map((cond) => splitBy(cond, '||').map((operand) => splitBy(operand, '&&')));
            for (let current = node; current.parent.type === 'IfStatement' && current.parent.alternate === current;
                current = current.parent) {
                const prevOperands = splitBy(current.parent.test, '||').map((operand) => splitBy(operand, '&&'));
                listToCheck = listToCheck.map((orOperands) => orOperands.filter(
                    (orOperand) => !prevOperands.some((prevOperand) => isSubset(prevOperand, orOperand))
                ));
                if (listToCheck.some((orOperands) => orOperands.length === 0)) {
                    context.report(test, 'This branch can never execute. Its condition is a duplicate or covered by previous ' +
                        'conditions in the if-else-if chain.');
                    break;
                }
            }
        }
    };
});


rule('no-dupe-keys', 'Disallow duplicate keys in object literals', (context) => ({
    'ObjectExpression': (node) => {
        const seen = new Map();
        for (const prop of node.properties) {
            if (prop.type !== 'Property') {
                continue;
            }
            const name = getStaticName(prop);
            if (name === null || (name === '__proto__' && !prop.computed && !prop.shorthand && !prop.method && prop.kind === 'init')) {
                continue;
            }
            if (isDuplicateName(seen, name, prop.kind === 'get' ? 2 : (prop.kind === 'set' ? 4 : 1))) {
                context.report(prop.key, `Duplicate key '${name}'.`);
            }
        }
    }
}));


rule('no-duplicate-case', 'Disallow duplicate case labels', (context) => ({
    'SwitchStatement': (node) => {
        const seen = new Set();
        for (const switchCase of node.cases) {
            if (switchCase.test !== null) {
                const key = getNodeKey(switchCase.test);
                if (seen.has(key)) {
                    context.report(switchCase, 'Duplicate case label.');
                }
                seen.add(key);
            }
        }
    }
}));


rule('no-duplicate-imports', 'Disallow duplicate module imports', (context) => {
    const seen = new Set();
    return {
        'ImportDeclaration': (node) => {
            const source = node.source.value;
            if (seen.has(source)) {
                context.report(node, `'${source}' import is duplicated.`);
            }
            seen.add(source);
        }
    };
});


rule('no-empty', 'Disallow empty block statements', (context) => {
    const hasComment = (node) => context.comments.some((comment) => comment.start > node.start && comment.end < node.end);
    return {
        'BlockStatement': (node) => {
            if (node.body.length === 0 && !isFunction(node.parent) && !hasComment(node)) {
                context.report(node, 'Empty block statement.');
            }
        },
        'SwitchStatement': (node) => {
            if (node.cases.length === 0 && !hasComment(node)) {
                const start = context.source.indexOf('{', node.discriminant.end);
                context.report({start, 'end': node.end}, 'Empty switch statement.');
            }
        }
    };
});


rule('no-empty-character-class', 'Disallow empty character classes in regular expressions', (context) => ({
    'Literal': (node) => {
        if (node.regex === undefined) {
            return;
        }
        const {pattern} = node.regex;
        let inClass = false;
        for (let ix = 0; ix < pattern.length; ix++) {
            const ch = pattern[ix];
            if (ch === '\\') {
                ix++;
            } else if (!inClass && ch === '[') {
                if (pattern[ix + 1] === ']') {
                    context.report(node, 'Empty class.');
                    return;
                }
                inClass = true;
            } else if (ch === ']') {
                inClass = false;
            }
        }
    }
}));


rule('no-empty-pattern', 'Disallow empty destructuring patterns', (context) => ({
    'ObjectPattern': (node) => {
        if (node.properties.length === 0) {
            context.report(node, 'Unexpected empty object pattern.');
        }
    },
    'ArrayPattern': (node) => {
        if (node.elements.length === 0) {
            context.report(node, 'Unexpected empty array pattern.');
        }
    }
}));


rule('no-eval', "Disallow the use of 'eval()'", (context) => ({
    'Identifier': (node) => {
        if (node.name === 'eval' && isGlobalRef(context, node)) {
            context.report(node, '`eval` can be harmful.');
        }
    },
    'MemberExpression': (node) => {
        if (isGlobalFunction(context, node, ['eval'])) {
            context.report(node.property, '`eval` can be harmful.');
        }
    }
}));


rule('no-ex-assign', 'Disallow reassigning exceptions in catch clauses', (context) => ({
    'Program:exit': () => {
        for (const variable of context.scopeManager.variables) {
            if (variable.defs.some((def) => def.type === 'CatchClause')) {
                reportWrites(context, variable, 'Do not assign to the exception parameter.');
            }
        }
    }
}));


rule('no-fallthrough', 'Disallow fallthrough of case statements', (context) => {
    const rFallthrough = /falls?\s?through/i;
    return {
        'SwitchStatement': (node) => {
            const {cases} = node;
            for (let ix = 0; ix < cases.length - 1; ix++) {
                const {consequent} = cases[ix];
                if (consequent.length === 0 || !canCompleteList(consequent)) {
                    continue;
                }
                const start = consequent[consequent.length - 1].end;
                const nextCase = cases[ix + 1];
                if (!context.comments.some((comment) => comment.start >= start && comment.end <= nextCase.start &&
                    rFallthrough.test(comment.value))) {
                    context.report(nextCase, `Expected a 'break' statement before '${nextCase.test === null ? 'default' : 'case'}'.`);
                }
            }
        }
    };
});


rule('no-floating-promise', "Disallow ignoring the promise of a known async function call (missing 'await')", (context) => {
    const checkCondition = (node) => {
        const expr = node === null ? null : skipChain(node);
        if (expr !== null && expr.type === 'CallExpression') {
            const name = getAsyncCallName(context, expr);
            if (name !== null) {
                context.report(expr, `Promise returned by async function '${name}' is always truthy - missing 'await'?`);
            }
        }
    };
    return {
        'ExpressionStatement': (node) => {
            // Calls in statement position are only reported within async functions (where "await" was likely forgotten)
            const expr = skipChain(node.expression);
            let fn = node.parent;
            while (fn !== null && !isFunction(fn)) {
                fn = fn.parent;
            }
            if (expr.type === 'CallExpression' && fn !== null && fn.async) {
                const name = getAsyncCallName(context, expr);
                if (name !== null) {
                    context.report(expr, `Promise returned by async function '${name}' is not handled - missing 'await'?`);
                }
            }
        },
        'CallExpression': (node) => {
            const callee = skipChain(node.callee);
            const [callback] = node.arguments;
            if (callee.type === 'MemberExpression' && getStaticName(callee) === 'forEach' && callback !== undefined &&
                isFunction(callback) && callback.async) {
                context.report(functionHead(context, callback), "Async callback passed to 'forEach' - its promises are not awaited.");
            }
        },
        'UnaryExpression': (node) => {
            if (node.operator === '!') {
                checkCondition(node.argument);
            }
        },
        ...handleTypes(['IfStatement', 'WhileStatement', 'DoWhileStatement', 'ForStatement', 'ConditionalExpression'], (node) => {
            checkCondition(node.test);
        })
    };
});


rule('no-func-assign', 'Disallow reassigning function declarations', (context) => ({
    'Program:exit': () => {
        for (const variable of context.scopeManager.variables) {
            if (variable.defs.some((def) => def.type === 'FunctionName' && def.node.type === 'FunctionDeclaration')) {
                reportWrites(context, variable, `'${variable.name}' is a function.`);
            }
        }
    }
}));


rule('no-global-assign', 'Disallow assignments to read-only global variables', (context) => ({
    'Program:exit': () => {
        for (const variable of context.scopeManager.globalScope.variables.values()) {
            if (variable.builtin && !variable.writable) {
                reportWrites(context, variable, `Read-only global '${variable.name}' should not be modified.`);
            }
        }
    }
}));


rule('no-implied-eval', "Disallow the use of eval()-like methods ('setTimeout' with a string)", (context) => {
    const isStringy = (node) => (
        (node.type === 'Literal' && typeof node.value === 'string') || node.type === 'TemplateLiteral' ||
        (node.type === 'BinaryExpression' && node.operator === '+' && (isStringy(node.left) || isStringy(node.right)))
    );
    return {
        'CallExpression': (node) => {
            const [arg] = node.arguments;
            if (arg !== undefined && isStringy(arg) &&
                isGlobalFunction(context, skipChain(node.callee), ['setTimeout', 'setInterval'])) {
                context.report(node, 'Implied eval. Consider passing a function instead of a string.');
            }
        }
    };
});


rule('no-import-assign', 'Disallow assigning to imported bindings', (context) => {
    const isAssignmentTarget = (node) => {
        const {parent} = node;
        return (parent.type === 'AssignmentExpression' && parent.left === node) || parent.type === 'ArrayPattern' ||
            (parent.type === 'Property' && parent.value === node && parent.parent.type === 'ObjectPattern') ||
            parent.type === 'RestElement' || (parent.type === 'AssignmentPattern' && parent.left === node) ||
            ((parent.type === 'ForInStatement' || parent.type === 'ForOfStatement') && parent.left === node);
    };
    const isMutated = (node) => {
        const target = node.parent.type === 'ChainExpression' ? node.parent : node;
        const {parent} = target;
        return parent.type === 'UpdateExpression' || (parent.type === 'UnaryExpression' && parent.operator === 'delete');
    };
    const mutationFunctions = [
        ['Object', ['assign', 'defineProperty', 'defineProperties', 'freeze', 'setPrototypeOf']],
        ['Reflect', ['defineProperty', 'deleteProperty', 'set', 'setPrototypeOf']]
    ];
    const isMutationArgument = (node) => {
        const {parent} = node;
        if (parent.type !== 'CallExpression' || parent.arguments[0] !== node) {
            return false;
        }
        const callee = skipChain(parent.callee);
        return mutationFunctions.some(([objectName, names]) => names.some((name) => isGlobalMember(context, callee, [objectName], name)));
    };
    const writeNodeTypes = new Set([
        'AssignmentExpression', 'UpdateExpression', 'UnaryExpression', 'CallExpression', 'ForInStatement', 'ForOfStatement'
    ]);
    const getWriteNode = (node) => {
        let current = node.parent;
        while (!writeNodeTypes.has(current.type)) {
            current = current.parent;
        }
        return current;
    };
    return {
        'Program:exit': () => {
            for (const variable of context.scopeManager.variables) {
                const [def] = variable.defs;
                if (def?.type !== 'ImportBinding') {
                    continue;
                }
                const isNamespace = def.node.type === 'ImportNamespaceSpecifier';
                for (const ref of variable.references) {
                    const ident = ref.identifier;
                    const {parent} = ident;
                    if (ref.isWrite) {
                        context.report(getWriteNode(ident), `'${variable.name}' is read-only.`);
                    } else if (isNamespace && ((parent.type === 'MemberExpression' && parent.object === ident &&
                        (isAssignmentTarget(parent) || isMutated(parent))) || isMutationArgument(ident))) {
                        context.report(getWriteNode(ident), `The members of '${variable.name}' are read-only.`);
                    }
                }
            }
        }
    };
});


rule('no-invalid-regexp', "Disallow invalid regular expression strings in 'RegExp' constructors", (context) => {
    const getFlagsError = (flags) => {
        if (/[^dgimsuvy]/.test(flags)) {
            return `Invalid flags supplied to RegExp constructor '${flags}'.`;
        }
        const duplicate = [...flags].find((flag, ix) => flags.indexOf(flag) !== ix);
        if (duplicate !== undefined) {
            return `Duplicate flags ('${duplicate}') supplied to RegExp constructor.`;
        }
        return flags.includes('u') && flags.includes('v') ? "Regex 'u' and 'v' flags cannot be used together." : null;
    };
    const check = (node) => {
        const args = getRegExpCallArgs(context, node);
        if (args !== null) {
            const flagsError = getFlagsError(args.flags);
            if (flagsError !== null) {
                context.report(node, flagsError);
                return;
            }
            try {
                new RegExp(args.pattern, args.flags); // eslint-disable-line no-new
            } catch (error) {
                context.report(node, `${error.message}.`);
            }
        }
    };
    return {'CallExpression': check, 'NewExpression': check};
});


rule('no-invalid-this', "Disallow 'this' where it is undefined", (context) => {
    const arrayMethods = new Set([
        'every', 'filter', 'find', 'findIndex', 'findLast', 'findLastIndex', 'flatMap', 'forEach', 'map', 'some'
    ]);
    const isUpper = (name) => name !== undefined && name[0] !== name[0].toLowerCase();
    const thisComments = context.comments.filter((comment) => comment.type === 'Block' && comment.value.includes('@this'));
    const hasThisTag = (fn) => {
        let target = fn;
        if (fn.parent.type === 'VariableDeclarator') {
            target = fn.parent.parent;
        }
        if (target.parent.type === 'ExportNamedDeclaration' || target.parent.type === 'ExportDefaultDeclaration') {
            target = target.parent;
        }
        return thisComments.some((comment) =>
            [fn, target].some((node) => comment.end <= node.start && /^\s*$/.test(context.source.slice(comment.end, node.start))));
    };
    const isValidThisFunction = (fn) => {
        const {parent} = fn;
        if (isUpper(fn.id?.name) || hasThisTag(fn)) {
            return true;
        }
        switch (parent.type) {
        case 'Property':
        case 'MethodDefinition':
        case 'PropertyDefinition':
            return parent.value === fn;
        case 'AssignmentExpression':
            return parent.left.type === 'MemberExpression' || (parent.left.type === 'Identifier' && isUpper(parent.left.name));
        case 'VariableDeclarator':
            return parent.id.type === 'Identifier' && isUpper(parent.id.name);
        case 'LogicalExpression':
            return parent.parent.type === 'AssignmentExpression' && parent.parent.left.type === 'MemberExpression';
        case 'MemberExpression':
            return parent.object === fn && ['bind', 'call', 'apply'].includes(getStaticName(parent)) &&
                parent.parent.type === 'CallExpression' && parent.parent.callee === parent;
        case 'CallExpression': {
            const callee = skipChain(parent.callee);
            if (callee.type !== 'MemberExpression') {
                return false;
            }
            const name = getStaticName(callee);
            const argIndex = parent.arguments.indexOf(fn);
            if (arrayMethods.has(name)) {
                return argIndex === 0 && parent.arguments.length >= 2;
            }
            if (name === 'from' && isGlobalRef(context, callee.object, 'Array')) {
                return argIndex === 1 && parent.arguments.length >= 3;
            }
            return name === 'apply' && isGlobalRef(context, callee.object, 'Reflect') && argIndex === 0;
        }
        default:
            return false;
        }
    };
    return {
        'ThisExpression': (node) => {
            if (context.ast.sourceType !== 'module') {
                return;
            }
            for (let current = node.parent; current !== null; current = current.parent) {
                if (current.type === 'FunctionDeclaration' || current.type === 'FunctionExpression') {
                    if (!isValidThisFunction(current)) {
                        context.report(node, "Unexpected 'this'.");
                    }
                    return;
                }
                // Class field initializers and static blocks (computed keys are evaluated outside the class)
                if ((current.type === 'PropertyDefinition' || current.type === 'MethodDefinition') && current.computed &&
                    isInside(node, current.key)) {
                    current = current.parent.parent;
                } else if (current.type === 'PropertyDefinition' || current.type === 'StaticBlock' || current.type === 'ClassBody') {
                    return;
                }
            }
            context.report(node, "Unexpected 'this'.");
        }
    };
});


rule('no-irregular-whitespace', 'Disallow irregular whitespace', (context) => {
    const stringRanges = [];
    return {
        'Literal': (node) => {
            if (typeof node.value === 'string') {
                stringRanges.push(node);
            }
        },
        'Program:exit': () => {
            // Fast check for any non-printable-ASCII character
            if (!/[^\t\n\r -~]/.test(context.source)) {
                return;
            }
            const rIrregular = /[\v\f\u0085\u00a0\u1680\u180e\u2000-\u200b\u2028\u2029\u202f\u205f\u3000\ufeff]/g;
            for (const match of context.source.matchAll(rIrregular)) {
                const pos = match.index;
                if (!stringRanges.some((range) => pos > range.start && pos < range.end)) {
                    context.report({'start': pos, 'end': pos + 1}, 'Irregular whitespace not allowed.');
                }
            }
        }
    };
});


rule('no-misleading-character-class', 'Disallow multi-code-point characters in regular expression character classes', (context) => {
    const check = (patternStart, pattern, flags) => {
        const result = getMisleadingCharacterClass(pattern, flags);
        if (result !== null) {
            const [message, index] = result;
            context.report({'start': patternStart + index, 'end': patternStart + index + 1}, message);
        }
    };
    const checkCall = (node) => {
        const args = getRegExpCallArgs(context, node);
        if (args !== null) {
            check(node.arguments[0].start + 1, args.pattern, args.flags);
        }
    };
    return {
        'Literal': (node) => {
            if (node.regex !== undefined) {
                check(node.start + 1, node.regex.pattern, node.regex.flags);
            }
        },
        'CallExpression': checkCall,
        'NewExpression': checkCall
    };
});


rule('no-misleading-indentation', 'Disallow statements indented as if they were part of a preceding unbraced body', (context) => {
    const getTrailingBody = (node) => {
        switch (node.type) {
        case 'IfStatement':
            if (node.alternate !== null) {
                return node.alternate.type === 'IfStatement' ? getTrailingBody(node.alternate) : {'owner': node, 'body': node.alternate};
            }
            return {'owner': node, 'body': node.consequent};
        case 'ForStatement':
        case 'ForInStatement':
        case 'ForOfStatement':
        case 'WhileStatement':
        case 'WithStatement':
            return {'owner': node, 'body': node.body};
        default:
            return null;
        }
    };
    const check = (node) => {
        const statements = getStatementList(node);
        for (let ix = 0; ix < statements.length - 1; ix++) {
            const trailing = getTrailingBody(statements[ix]);
            if (trailing === null || trailing.body.type === 'BlockStatement' || trailing.body.type === 'EmptyStatement') {
                continue;
            }
            const ownerLoc = context.getLocation(statements[ix].start);
            const bodyLoc = context.getLocation(trailing.body.start);
            const bodyEndLoc = context.getLocation(trailing.body.end);
            const nextLoc = context.getLocation(statements[ix + 1].start);
            if (bodyLoc.line > ownerLoc.line && nextLoc.line > bodyEndLoc.line && nextLoc.column === bodyLoc.column &&
                bodyLoc.column > ownerLoc.column) {
                const keyword = trailing.owner.type === 'IfStatement' ? 'if' : context.getText(trailing.owner).match(/^\w+/)[0];
                context.report(statements[ix + 1], `Statement is indented as part of the '${keyword}' body, but is outside it.`);
            }
        }
    };
    return handleTypes(statementListTypes, check);
});


rule('no-new-func', "Disallow 'new Function'", (context) => {
    const check = (node) => {
        const callee = skipChain(node.callee);
        if (isGlobalRef(context, callee, 'Function') ||
            (callee.type === 'MemberExpression' && isGlobalRef(context, callee.object, 'Function') &&
                ['call', 'apply', 'bind'].includes(getStaticName(callee)))) {
            context.report(node, 'The Function constructor is eval.');
        }
    };
    return {'CallExpression': check, 'NewExpression': check};
});


rule('no-new-native-nonconstructor', "Disallow 'new' operators with global non-constructor functions", (context) => ({
    'NewExpression': (node) => {
        for (const name of ['Symbol', 'BigInt']) {
            if (isGlobalRef(context, node.callee, name)) {
                context.report(node.callee, `\`${name}\` cannot be called as a constructor.`);
            }
        }
    }
}));


rule('no-new-wrappers', "Disallow 'new' operators with the String, Number, and Boolean objects", (context) => ({
    'NewExpression': (node) => {
        for (const name of ['String', 'Number', 'Boolean']) {
            if (isGlobalRef(context, node.callee, name)) {
                context.report(node, `Do not use ${name} as a constructor.`);
            }
        }
    }
}));


rule('no-obj-calls', 'Disallow calling global object properties as functions', (context) => {
    const objectNames = new Set(['Math', 'JSON', 'Reflect', 'Atomics', 'Intl']);
    const check = (node) => {
        const callee = skipChain(node.callee);
        const name = callee.type === 'Identifier' ? callee.name : (callee.type === 'MemberExpression' ? getStaticName(callee) : null);
        if (objectNames.has(name) && isGlobalFunction(context, callee, [name])) {
            context.report(node, `'${name}' is not a function.`);
        }
    };
    return {'CallExpression': check, 'NewExpression': check};
});


rule('no-param-reassign', 'Disallow reassigning function parameters', (context) => ({
    'Program:exit': () => {
        for (const variable of context.scopeManager.variables) {
            if (variable.defs[0].type === 'Parameter') {
                for (const ref of variable.references) {
                    if (ref.isWrite && !ref.init) {
                        context.report(ref.identifier, `Assignment to function parameter '${variable.name}'.`);
                    }
                }
            }
        }
    }
}));


rule('no-prototype-builtins', 'Disallow calling some Object.prototype methods directly on objects', (context) => ({
    'CallExpression': (node) => {
        const callee = skipChain(node.callee);
        if (callee.type !== 'MemberExpression') {
            return;
        }
        const name = getStaticName(callee);
        if (name === 'hasOwnProperty' || name === 'isPrototypeOf' || name === 'propertyIsEnumerable') {
            context.report(callee.property, `Do not access Object.prototype method '${name}' from target object.`);
        }
    }
}));


rule('no-redeclare', 'Disallow variable redeclaration', (context) => ({
    'Program:exit': () => {
        for (const variable of context.scopeManager.variables) {
            for (const def of variable.defs.slice(1)) {
                context.report(def.name, `'${variable.name}' is already defined.`);
            }
        }
    }
}));


rule('no-return-assign', 'Disallow assignment operators in return statements (unless parenthesized)', (context) => ({
    'AssignmentExpression': (node) => {
        // Parenthesized (or the only argument of a call)?
        const {source} = context;
        let before = node.start;
        while (before > 0 && /\s/.test(source[before - 1])) {
            before--;
        }
        let after = node.end;
        while (after < source.length && /\s/.test(source[after])) {
            after++;
        }
        if (node.parenthesized || (source[before - 1] === '(' && source[after] === ')')) {
            return;
        }
        let child = node;
        let {parent} = node;
        while (parent !== null && !/^(?:\w+Statement|ArrowFunctionExpression|FunctionExpression|ClassExpression)$/.test(parent.type)) {
            child = parent;
            ({parent} = parent);
        }
        if (parent?.type === 'ReturnStatement') {
            context.report(parent, 'Return statement should not contain assignment.');
        } else if (parent?.type === 'ArrowFunctionExpression' && parent.body === child) {
            context.report(parent, 'Arrow function should not return assignment.');
        }
    }
}));


rule('no-self-assign', 'Disallow assignments where both sides are exactly the same', (context) => {
    const check = (left, right) => {
        if (left.type === 'ArrayPattern' && right.type === 'ArrayExpression') {
            const count = Math.min(left.elements.length, right.elements.length);
            for (let ix = 0; ix < count; ix++) {
                const elemLeft = left.elements[ix];
                const elemRight = right.elements[ix];
                if (elemLeft !== null && elemRight !== null) {
                    if (elemLeft.type === 'RestElement' && elemRight.type === 'SpreadElement') {
                        check(elemLeft.argument, elemRight.argument);
                    } else if (elemRight.type === 'SpreadElement') {
                        break;
                    } else {
                        check(elemLeft, elemRight);
                    }
                }
            }
        } else if (left.type === 'ObjectPattern' && right.type === 'ObjectExpression') {
            for (const prop of right.properties) {
                if (prop.type !== 'Property' || prop.computed || prop.kind !== 'init' || prop.value.type !== 'Identifier') {
                    continue;
                }
                const name = getStaticName(prop);
                for (const leftProp of left.properties) {
                    if (leftProp.type === 'Property' && !leftProp.computed && getStaticName(leftProp) === name) {
                        check(leftProp.value, prop.value);
                    }
                }
            }
        } else if ((left.type === 'Identifier' || left.type === 'MemberExpression') && isSameReference(left, right)) {
            context.report(right, `'${context.getText(right)}' is assigned to itself.`);
        }
    };
    return {
        'AssignmentExpression': (node) => {
            if (node.operator === '=' || node.operator === '&&=' || node.operator === '||=' || node.operator === '??=') {
                check(node.left, node.right);
            }
        }
    };
});


rule('no-self-compare', 'Disallow comparisons where both sides are exactly the same', (context) => ({
    'BinaryExpression': (node) => {
        if (isComparison(node) && context.getText(node.left) === context.getText(node.right)) {
            context.report(node, 'Comparing to itself is potentially pointless.');
        }
    }
}));


rule('no-sequences', 'Disallow comma operators (unless parenthesized)', (context) => ({
    'SequenceExpression': (node) => {
        const {parent} = node;
        if (parent.type === 'ForStatement' && (parent.init === node || parent.update === node)) {
            return;
        }
        const required = parent.type === 'ArrowFunctionExpression' && parent.body === node ? 2 : 1;
        if ((node.parenthesized ?? 0) < required) {
            const start = context.source.indexOf(',', node.expressions[0].end);
            context.report({start, 'end': start + 1}, 'Unexpected use of comma operator.');
        }
    }
}));


rule('no-setter-return', 'Disallow returning values from setters', (context) => {
    const check = (node) => {
        if (node.kind === 'set') {
            for (const ret of getReturnStatements(node.value)) {
                if (ret.argument !== null) {
                    context.report(ret, 'Setter cannot return a value.');
                }
            }
        }
    };
    return {'MethodDefinition': check, 'Property': check};
});


rule('no-shadow', 'Disallow variable declarations from shadowing variables declared in an outer scope', (context) => ({
    'Program:exit': () => {
        for (const variable of context.scopeManager.variables) {
            const {scope} = variable;
            // The class name in the class scope does not shadow the class declaration
            if (scope.type === 'class' && variable.defs[0].type === 'ClassName' && scope.node.type === 'ClassDeclaration') {
                continue;
            }

            // Find the shadowed variable
            let shadowed;
            for (let outer = scope.parent; shadowed === undefined && outer !== null; outer = outer.parent) {
                shadowed = outer.variables.get(variable.name);
            }
            if (shadowed === undefined || shadowed.defs.length === 0) {
                continue;
            }

            // A function expression name that shadows the variable it initializes (e.g. "const f = function f() {}")
            const [outerDef] = shadowed.defs;
            if (scope.type === 'function-expression-name' && outerDef.type === 'Variable' && outerDef.node.init === scope.node) {
                continue;
            }

            // Shadowing a variable not yet declared (not a function)?
            const [innerName] = variable.defs;
            if (innerName.name.end < outerDef.name.start && outerDef.node.type !== 'FunctionDeclaration') {
                continue;
            }

            const loc = context.getLocation(outerDef.name.start);
            context.report(
                variable.defs[0].name,
                `'${variable.name}' is already declared in the upper scope on line ${loc.line} column ${loc.column + 1}.`
            );
        }
    }
}));


rule('no-shadow-restricted-names', 'Disallow identifiers from shadowing restricted names', (context) => {
    const restricted = new Set(['undefined', 'NaN', 'Infinity', 'arguments', 'eval', 'globalThis']);
    return {
        'Program:exit': () => {
            for (const variable of context.scopeManager.variables) {
                if (!restricted.has(variable.name) || variable.scope.type === 'class') {
                    continue;
                }
                for (const def of variable.defs) {
                    const isSafeUndefined = variable.name === 'undefined' && def.type === 'Variable' && def.node.init === null &&
                        !variable.references.some((ref) => ref.isWrite);
                    if (!isSafeUndefined) {
                        context.report(def.name, `Shadowing of global property '${variable.name}'.`);
                    }
                }
            }
        }
    };
});


rule('no-sparse-arrays', 'Disallow sparse arrays', (context) => ({
    'ArrayExpression': (node) => {
        let pos = node.start + 1;
        for (const elem of node.elements) {
            const commaPos = context.source.indexOf(',', elem === null ? pos : elem.end);
            if (elem === null) {
                context.report({'start': commaPos, 'end': commaPos + 1}, 'Unexpected comma in middle of array.');
                return;
            }
            pos = commaPos + 1;
        }
    }
}));


rule('no-tdz', 'Disallow using a let, const, or class variable before its declaration (temporal dead zone)', (context) => ({
    'Program:exit': () => {
        for (const variable of context.scopeManager.variables) {
            const [def] = variable.defs;
            if (!((def.type === 'Variable' && def.kind !== 'var') || def.type === 'ClassName')) {
                continue;
            }
            for (const ref of variable.references) {
                if (!ref.init && !ref.isExport && ref.identifier.start < def.node.end && !isDeferredReference(ref, variable) &&
                    !(def.type === 'ClassName' && ref.identifier.start > def.node.body.start)) {
                    context.report(ref.identifier, `'${variable.name}' is used before its declaration (temporal dead zone).`);
                }
            }
        }
    }
}));


rule('no-template-curly-in-string', 'Disallow template literal placeholder syntax in regular strings', (context) => ({
    'Literal': (node) => {
        if (typeof node.value === 'string' && /\$\{[^}]+\}/.test(node.value)) {
            context.report(node, 'Unexpected template string expression.');
        }
    }
}));


rule('no-this-before-super', "Disallow 'this'/'super' before calling 'super()' in constructors", (context) => ({
    'MethodDefinition': (node) => {
        const {superClass} = node.parent.parent;
        if (node.kind !== 'constructor' || superClass === null || (superClass.type === 'Literal' && superClass.value === null)) {
            return;
        }
        analyzeConstructor(node.value, (thisNode) => {
            const keyword = thisNode.type === 'ThisExpression' ? 'this' : 'super';
            context.report(thisNode, `'${keyword}' is not allowed before 'super()'.`);
        });
    }
}));


rule('no-throw-literal', 'Disallow throwing literals as exceptions', (context) => ({
    'ThrowStatement': (node) => {
        if (!couldBeError(node.argument)) {
            context.report(node, 'Expected an error object to be thrown.');
        } else if (isGlobalRef(context, node.argument, 'undefined')) {
            context.report(node, 'Do not throw undefined.');
        }
    }
}));


rule('no-unassigned-vars', 'Disallow let or var variables that are read but never assigned', (context) => ({
    'Program:exit': () => {
        for (const variable of context.scopeManager.variables) {
            // Every declaration is an uninitialized let or var (not a for-in/of loop variable)?
            const isUnassigned = (def) => def.type === 'Variable' && def.kind !== 'const' && def.node.init === null &&
                def.node.parent.parent.type !== 'ForInStatement' && def.node.parent.parent.type !== 'ForOfStatement';
            if (variable.defs.every(isUnassigned) && !variable.references.some((ref) => ref.isWrite) &&
                variable.references.some((ref) => ref.isRead)) {
                for (const def of variable.defs) {
                    context.report(def.name, `'${variable.name}' is always 'undefined' because it's never assigned.`);
                }
            }
        }
    }
}));


rule('no-undef', 'Disallow the use of undeclared variables and confusing browser globals', (context) => {
    // Browser globals that are almost always a mistake when used without "window."
    const confusingGlobals = new Set([
        'blur', 'close', 'closed', 'defaultStatus', 'event', 'external', 'find', 'focus', 'frameElement', 'frames', 'length', 'name',
        'onblur', 'onerror', 'onfocus', 'onload', 'onresize', 'onunload', 'open', 'opener', 'origin', 'parent', 'print', 'status',
        'stop', 'top'
    ]);
    const getClassMemberHint = (ref) => {
        const thisClass = getThisClass(ref.identifier);
        if (thisClass !== null && thisClass.body.body.some((element) => element.type !== 'StaticBlock' &&
            getStaticName(element) === ref.identifier.name)) {
            return ` - did you mean 'this.${ref.identifier.name}'`;
        }
        return '';
    };
    return {
        'Program:exit': () => {
            for (const ref of context.scopeManager.through) {
                const {parent} = ref.identifier;
                if (parent.type === 'UnaryExpression' && parent.operator === 'typeof') {
                    continue;
                }
                context.report(ref.identifier, `'${ref.identifier.name}' is not defined${getClassMemberHint(ref)}.`);
            }
            for (const variable of context.scopeManager.globalScope.variables.values()) {
                if (variable.builtin && confusingGlobals.has(variable.name)) {
                    for (const ref of variable.references) {
                        context.report(ref.identifier, `'${variable.name}' is a confusing browser global - use 'window.${variable.name}' ` +
                            'if that is intended, otherwise declare it.');
                    }
                }
            }
        }
    };
});


rule('no-unexpected-multiline', 'Disallow confusing multiline expressions', (context) => {
    const {source} = context;
    // Find the first occurrence of a character after a position, skipping whitespace, comments, and closing parentheses -
    // returns [position, has newline between the previous token and the character]
    const findAfter = (pos, char) => {
        let ix = pos;
        let tokenEnd = pos;
        while (source[ix] !== char) {
            if (source.startsWith('//', ix)) {
                ix = source.indexOf('\n', ix);
            } else if (source.startsWith('/*', ix)) {
                ix = source.indexOf('*/', ix) + 2;
            } else {
                if (source[ix] === ')') {
                    tokenEnd = ix + 1;
                }
                ix++;
            }
        }
        return [ix, /[\n\r\u2028\u2029]/.test(source.slice(tokenEnd, ix))];
    };
    return {
        'CallExpression': (node) => {
            if (node.optional) {
                return;
            }
            const [parenPos, hasNewline] = findAfter(node.callee.end, '(');
            if (hasNewline) {
                context.report({'start': parenPos, 'end': parenPos + 1}, 'Unexpected newline between function and ( of function call.');
            }
        },
        'MemberExpression': (node) => {
            if (!node.computed || node.optional) {
                return;
            }
            const [bracketPos, hasNewline] = findAfter(node.object.end, '[');
            if (hasNewline) {
                context.report({'start': bracketPos, 'end': bracketPos + 1}, 'Unexpected newline between object and [ of property access.');
            }
        },
        'TaggedTemplateExpression': (node) => {
            const [quasiPos, hasNewline] = findAfter(node.tag.end, '`');
            if (hasNewline) {
                context.report({'start': quasiPos, 'end': node.quasi.end}, 'Unexpected newline between template tag and template literal.');
            }
        },
        'BinaryExpression': (node) => {
            // "a\n/b/g" is parsed as "(a / b) / g"
            const {left} = node;
            if (node.operator !== '/' || left.type !== 'BinaryExpression' || left.operator !== '/' || left.parenthesized ||
                !/^\/[dgimsuvy]+(?![\w$])/.test(source.slice(left.end))) {
                return;
            }
            const [slashPos, hasNewline] = findAfter(left.left.end, '/');
            if (hasNewline) {
                context.report({'start': slashPos, 'end': slashPos + 1}, 'Unexpected newline between numerator and division operator.');
            }
        }
    };
});


rule('no-unmodified-loop-condition', 'Disallow loop conditions whose variables are never modified in the loop', (context) => {
    const isDynamic = (node) => {
        let dynamic = false;
        const visit = (child) => {
            const {type} = child;
            if (type === 'CallExpression' || type === 'NewExpression' || type === 'MemberExpression' || type === 'YieldExpression' ||
                type === 'TaggedTemplateExpression') {
                dynamic = true;
            } else if (!dynamic && !isFunction(child) && type !== 'ClassExpression') {
                forEachChild(child, visit);
            }
        };
        visit(node);
        return dynamic;
    };
    // Check each group of a condition split by logical operators - a group is reported only if none of its variables are modified
    const checkGroup = (node, group) => {
        if (group.type === 'LogicalExpression') {
            checkGroup(node, group.left);
            checkGroup(node, group.right);
        } else if (!isDynamic(group)) {
            const idents = [];
            const collect = (child) => {
                if (child.type === 'Identifier') {
                    idents.push(child);
                } else {
                    forEachChild(child, collect);
                }
            };
            collect(group);
            // Ignore global variables
            const locals = idents.map((ident) => [ident, context.getReference(ident)?.resolved ?? null]).filter(
                ([, variable]) => variable !== null && !variable.builtin
            );
            if (!locals.some(([, variable]) => variable.references.some(
                (ref) => ref.isWrite && !ref.init && (isInside(ref.identifier, node) || isDeferredReference(ref, variable))
            ))) {
                for (const [ident] of locals) {
                    context.report(ident, `'${ident.name}' is not modified in this loop.`);
                }
            }
        }
    };
    const check = (node) => {
        if (node.test !== null) {
            checkGroup(node, node.test);
        }
    };
    return handleTypes(['WhileStatement', 'DoWhileStatement', 'ForStatement'], check);
});


rule('no-unreachable', 'Disallow unreachable code', (context) => {
    const isIgnored = (stmt) => stmt.type === 'FunctionDeclaration' || stmt.type === 'EmptyStatement' ||
        (stmt.type === 'VariableDeclaration' && stmt.kind === 'var' && stmt.declarations.every((decl) => decl.init === null));
    const check = (node) => {
        const statements = getStatementList(node);
        const ix = statements.findIndex((stmt) => !canComplete(stmt));
        const unreachable = ix === -1 ? [] : statements.slice(ix + 1).filter((stmt) => !isIgnored(stmt));
        if (unreachable.length !== 0) {
            context.report({'start': unreachable[0].start, 'end': unreachable[unreachable.length - 1].end}, 'Unreachable code.');
        }
    };
    return handleTypes(statementListTypes, check);
});


rule('no-unreachable-loop', 'Disallow loops with a body that allows only one iteration', (context) => {
    const check = (node) => {
        const label = node.parent.type === 'LabeledStatement' ? node.parent.label.name : null;
        if (!canComplete(node.body) && !hasContinue(node.body, label)) {
            context.report(node, 'Invalid loop. Its body allows only one iteration.');
        }
    };
    return handleTypes(['WhileStatement', 'DoWhileStatement', 'ForStatement'], check);
});


rule('no-unresolved-import', 'Disallow importing modules or names that do not exist', (context) => {
    const check = (node, names) => {
        const source = node.source?.value;
        if (typeof source !== 'string' || context.resolveImport === undefined || !/^\.{0,2}\//.test(source)) {
            return;
        }
        const resolved = context.resolveImport(source.replace(/[?#].*$/, ''));
        if (resolved === null) {
            return;
        }
        if (!resolved.exists) {
            context.report(node.source, `Unable to resolve path to module '${source}'.`);
            return;
        }
        if (resolved.exports === null) {
            return;
        }
        for (const [nameNode, name] of names) {
            if (!resolved.exports.has(name)) {
                context.report(nameNode, name === 'default' ? `No default export found in '${source}'.`
                    : `'${name}' is not exported by '${source}'.`);
            }
        }
    };
    const getName = (node) => node.name ?? node.value;
    return {
        'ImportDeclaration': (node) => {
            check(node, node.specifiers.filter((spec) => spec.type !== 'ImportNamespaceSpecifier').map((spec) => (
                spec.type === 'ImportDefaultSpecifier' ? [spec, 'default'] : [spec.imported, getName(spec.imported)]
            )));
        },
        'ExportNamedDeclaration': (node) => {
            check(node, node.specifiers.map((spec) => [spec.local, getName(spec.local)]));
        },
        'ExportAllDeclaration': (node) => {
            check(node, []);
        },
        'ImportExpression': (node) => {
            if (node.source.type === 'Literal') {
                check(node, []);
            }
        }
    };
});


rule('no-unsafe-finally', 'Disallow control flow statements in finally blocks', (context) => {
    const check = (node) => {
        const label = node.label?.name ?? null;
        for (let current = node; current.parent !== null; current = current.parent) {
            const {parent} = current;
            if (isFunction(parent) || parent.type === 'ClassBody') {
                return;
            }
            if (node.type === 'BreakStatement' || node.type === 'ContinueStatement') {
                if (label === null ? isJumpTarget(parent, node.type)
                    : (parent.type === 'LabeledStatement' && parent.label.name === label)) {
                    return;
                }
            }
            if (parent.type === 'TryStatement' && parent.finalizer === current) {
                context.report(node, `Unsafe usage of ${node.type}.`);
                return;
            }
        }
    };
    return handleTypes(['ReturnStatement', 'ThrowStatement', 'BreakStatement', 'ContinueStatement'], check);
});


rule('no-unsafe-negation', "Disallow negating the left operand of relational operators ('in', 'instanceof')", (context) => ({
    'BinaryExpression': (node) => {
        if ((node.operator === 'in' || node.operator === 'instanceof') && node.left.type === 'UnaryExpression' &&
            node.left.operator === '!' && !node.left.parenthesized) {
            context.report(node.left, `Unexpected negating the left operand of '${node.operator}' operator.`);
        }
    }
}));


rule('no-unsafe-optional-chaining', 'Disallow optional chaining in contexts where the undefined value is not allowed', (context) => {
    const checkNode = (node) => {
        if (node === null || node === undefined) {
            return;
        }
        switch (node.type) {
        case 'ChainExpression':
            context.report(
                node, "Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
            );
            break;
        case 'ConditionalExpression':
            checkNode(node.consequent);
            checkNode(node.alternate);
            break;
        case 'LogicalExpression':
            if (node.operator === '&&') {
                checkNode(node.left);
            }
            checkNode(node.right);
            break;
        case 'SequenceExpression':
            checkNode(node.expressions[node.expressions.length - 1]);
            break;
        case 'AwaitExpression':
            checkNode(node.argument);
            break;
        // no default
        }
    };
    const isPattern = (node) => node.type === 'ObjectPattern' || node.type === 'ArrayPattern';
    return {
        'CallExpression': (node) => {
            if (!node.optional) {
                checkNode(node.callee);
            }
        },
        'NewExpression': (node) => checkNode(node.callee),
        'MemberExpression': (node) => {
            if (!node.optional) {
                checkNode(node.object);
            }
        },
        'TaggedTemplateExpression': (node) => checkNode(node.tag),
        'SpreadElement': (node) => {
            if (node.parent.type !== 'ObjectExpression') {
                checkNode(node.argument);
            }
        },
        'ForOfStatement': (node) => checkNode(node.right),
        'VariableDeclarator': (node) => {
            if (isPattern(node.id)) {
                checkNode(node.init);
            }
        },
        'AssignmentExpression': (node) => {
            if (isPattern(node.left)) {
                checkNode(node.right);
            }
        },
        'AssignmentPattern': (node) => {
            if (isPattern(node.left)) {
                checkNode(node.right);
            }
        },
        'ClassDeclaration': (node) => checkNode(node.superClass),
        'ClassExpression': (node) => checkNode(node.superClass),
        'BinaryExpression': (node) => {
            if (node.operator === 'in' || node.operator === 'instanceof') {
                checkNode(node.right);
            }
        }
    };
});


rule('no-unused-expressions', 'Disallow unused expressions', (context) => {
    const isValid = (node) => {
        switch (node.type) {
        case 'AssignmentExpression':
        case 'CallExpression':
        case 'NewExpression':
        case 'AwaitExpression':
        case 'YieldExpression':
        case 'UpdateExpression':
        case 'ImportExpression':
            return true;
        case 'UnaryExpression':
            return node.operator === 'delete' || node.operator === 'void';
        case 'ChainExpression':
            return isValid(node.expression);
        default:
            return false;
        }
    };
    return {
        'ExpressionStatement': (node) => {
            if (node.directive === undefined && !isValid(node.expression)) {
                context.report(node, 'Expected an assignment or function call and instead saw an expression.');
            }
        }
    };
});


rule('no-unused-labels', 'Disallow unused labels', (context) => ({
    'LabeledStatement': (node) => {
        if (!hasLabeledJump(node.body, node.label.name)) {
            context.report(node.label, `'${node.label.name}:' is defined but never used.`);
        }
    }
}));


rule('no-unused-private-class-members', 'Disallow unused private class members', (context) => {
    const classes = [];
    return {
        'ClassBody': (node) => {
            const members = new Map();
            for (const element of node.body) {
                if (element.type !== 'StaticBlock' && element.key.type === 'PrivateIdentifier') {
                    const isAccessor = element.kind === 'get' || element.kind === 'set';
                    members.set(element.key.name, {'node': element.key, isAccessor, 'used': false});
                }
            }
            classes.push(members);
        },
        'ClassBody:exit': () => {
            for (const [name, member] of classes.pop()) {
                if (!member.used) {
                    context.report(member.node, `'#${name}' is defined but never used.`);
                }
            }
        },
        'PrivateIdentifier': (node) => {
            const {parent} = node;
            if (parent.type === 'MethodDefinition' || parent.type === 'PropertyDefinition') {
                return;
            }

            // Write-only access?
            let isWriteOnly = false;
            if (parent.type === 'MemberExpression') {
                const grandparent = parent.parent;
                const isStatement = grandparent.parent.type === 'ExpressionStatement';
                isWriteOnly = (grandparent.type === 'AssignmentExpression' && grandparent.left === parent &&
                    (grandparent.operator === '=' || isStatement)) ||
                    (grandparent.type === 'UpdateExpression' && isStatement) ||
                    grandparent.type === 'ArrayPattern' || grandparent.type === 'RestElement' ||
                    (grandparent.type === 'Property' && grandparent.parent.type === 'ObjectPattern') ||
                    (grandparent.type === 'AssignmentPattern' && grandparent.left === parent) ||
                    ((grandparent.type === 'ForInStatement' || grandparent.type === 'ForOfStatement') && grandparent.left === parent);
            }

            // Mark the member used (assigning an accessor calls its setter)
            const member = classes.findLast((members) => members.has(node.name)).get(node.name);
            member.used ||= !isWriteOnly || member.isAccessor;
        }
    };
});


rule('no-unused-result', 'Disallow calling methods and functions that return a new value without using the result', (context) => {
    // The String and Array methods that return a new value - method name to [min args, max args]
    const methods = {
        'concat': [1, Infinity], 'normalize': [0, 1], 'padEnd': [1, 2], 'padStart': [1, 2], 'repeat': [1, 1], 'replace': [2, 2],
        'replaceAll': [2, 2], 'slice': [0, 2], 'substring': [1, 2], 'toLowerCase': [0, 0], 'toReversed': [0, 0], 'toSorted': [0, 1],
        'toSpliced': [1, Infinity], 'toUpperCase': [0, 0], 'trim': [0, 0], 'trimEnd': [0, 0], 'trimStart': [0, 0]
    };
    const functions = ['parseInt', 'parseFloat', 'String', 'Number', 'Boolean', 'isNaN', 'isFinite', 'encodeURIComponent',
        'decodeURIComponent', 'encodeURI', 'decodeURI'];
    const staticMethods = {
        'Array': ['from', 'isArray', 'of'],
        'Math': null,
        'Number': ['isFinite', 'isInteger', 'isNaN', 'isSafeInteger', 'parseFloat', 'parseInt'],
        'Object': ['entries', 'fromEntries', 'getOwnPropertyNames', 'getPrototypeOf', 'hasOwn', 'is', 'keys', 'values'],
        'JSON': ['stringify']
    };
    return {
        'ExpressionStatement': (node) => {
            const expr = skipChain(node.expression);
            if (expr.type !== 'CallExpression') {
                return;
            }
            const callee = skipChain(expr.callee);
            let name = null;
            if (callee.type === 'Identifier' && functions.includes(callee.name) && isGlobalRef(context, callee)) {
                ({name} = callee);
            } else if (callee.type === 'MemberExpression') {
                const property = getStaticName(callee);
                const objectName = callee.object.type === 'Identifier' ? callee.object.name : null;
                if (objectName !== null && Object.hasOwn(staticMethods, objectName) && isGlobalRef(context, callee.object)) {
                    if (staticMethods[objectName] === null || staticMethods[objectName].includes(property)) {
                        name = `${objectName}.${property}`;
                    }
                } else if (Object.hasOwn(methods, property) && callee.object.type !== 'ThisExpression' &&
                    expr.arguments.length >= methods[property][0] && expr.arguments.length <= methods[property][1]) {
                    name = property;
                }
            }
            if (name !== null) {
                context.report(expr, `The result of '${name}' is unused - it does not modify its arguments or object.`);
            }
        }
    };
});


rule('no-unused-vars', 'Disallow unused variables', (context) => {
    // Get the function or class nodes that a variable is defined as (for self-reference detection)
    const getOwnNodes = (variable) => variable.defs.map((def) => {
        if (def.type === 'FunctionName' || def.type === 'ClassName') {
            return def.node;
        }
        if (def.type === 'Variable' && def.node.init !== null && def.node.id === def.name &&
            (isFunction(def.node.init) || def.node.init.type === 'ClassExpression')) {
            return def.node.init;
        }
        return null;
    }).filter((node) => node !== null);

    // Is a read reference a "read for itself" (e.g. "a++", "a += 1", "a = a + 1" in statement position)?
    const isReadForItself = (ref, variable) => {
        const {parent} = ref.identifier;
        if (ref.isWrite) {
            return (parent.type === 'UpdateExpression' && isUnusedExpression(parent)) ||
                (parent.type === 'AssignmentExpression' && !['&&=', '||=', '??='].includes(parent.operator) && isUnusedExpression(parent));
        }
        for (let current = ref.identifier; current.parent !== null; current = current.parent) {
            if (isFunction(current)) {
                return false;
            }
            const assign = current.parent;
            if (assign.type === 'AssignmentExpression' && assign.right === current && assign.left.type === 'Identifier' &&
                context.getReference(assign.left)?.resolved === variable && isUnusedExpression(assign)) {
                return true;
            }
        }
        return false;
    };

    const isExported = (def) => {
        let {parent} = def.node;
        if (def.type === 'Variable') {
            ({parent} = parent);
        } else if (def.type !== 'FunctionName' && def.type !== 'ClassName') {
            return false;
        }
        return parent.type === 'ExportNamedDeclaration' || parent.type === 'ExportDefaultDeclaration';
    };

    const isUsed = (variable) => {
        if (variable.defs.some(isExported)) {
            return true;
        }
        const ownNodes = getOwnNodes(variable);
        return variable.references.some((ref) => ref.isExport || (
            ref.isRead && !ownNodes.some((ownNode) => isInside(ref.identifier, ownNode)) && !isReadForItself(ref, variable)
        ));
    };

    return {
        'Program:exit': () => {
            for (const variable of context.scopeManager.variables) {
                const {scope} = variable;
                const [def] = variable.defs;
                if (scope.type === 'function-expression-name' || isUsed(variable) ||
                    (scope.type === 'class' && def.type === 'ClassName' && scope.node.id === def.name)) {
                    continue;
                }
                let suffix = '';
                if (def.type === 'Parameter') {
                    // Setter parameters, ignored names, and parameters before the last used parameter are allowed
                    const fnParent = def.node.parent;
                    const params = def.node.params.flatMap((param) => getPatternIdentifiers(param));
                    if (((fnParent.type === 'Property' || fnParent.type === 'MethodDefinition') && fnParent.kind === 'set') ||
                        /^_/.test(variable.name) || (def.name.parent === def.node && params.slice(params.indexOf(def.name) + 1).some(
                            (param) => scope.variables.get(param.name).references.length !== 0
                        ))) {
                        continue;
                    }
                    suffix = ' Allowed unused args must match /^_/u.';
                }
                const writes = variable.references.filter((ref) => ref.isWrite);
                let hasDefault = false;
                for (let node = def.name; def.type === 'Parameter' && node !== def.node; node = node.parent) {
                    hasDefault ||= node.parent.type === 'AssignmentPattern' && node.parent.left === node;
                }
                const scopeWrites = writes.filter((ref) => ref.from.variableScope === scope.variableScope);
                context.report(
                    scopeWrites.length !== 0 ? scopeWrites.at(-1).identifier : def.name,
                    `'${variable.name}' is ${writes.length !== 0 || hasDefault ? 'assigned a value' : 'defined'} but never used.${suffix}`
                );
            }
        }
    };
});


rule('no-var', "Require 'let' or 'const' instead of 'var'", (context) => ({
    'VariableDeclaration': (node) => {
        if (node.kind === 'var') {
            context.report(node, 'Unexpected var, use let or const instead.');
        }
    }
}));


rule('prefer-const', "Require 'const' declarations for variables that are never reassigned", (context) => {
    const canBeConst = (variable) => {
        const writes = variable.references.filter((ref) => ref.isWrite);
        return writes.length === 1 && writes[0].init;
    };
    return {
        'VariableDeclaration': (node) => {
            if (node.kind !== 'let' || node.parent.type === 'ForStatement') {
                return;
            }
            const scope = context.getScope(node.declarations[0].id);
            const variables = node.declarations.flatMap((decl) => getPatternIdentifiers(decl.id)).map(
                (ident) => scope.variables.get(ident.name)
            );
            for (const variable of variables) {
                if (canBeConst(variable)) {
                    context.report(variable.defs[0].name, `'${variable.name}' is never reassigned. Use 'const' instead.`);
                }
            }
        }
    };
});


rule('prefer-destructuring', 'Require destructuring from arrays and objects', (context) => {
    const check = (left, right, node) => {
        if (right.type !== 'MemberExpression' || right.object.type === 'Super' || right.property.type === 'PrivateIdentifier') {
            return;
        }
        const {property} = right;
        if (Number.isInteger(property.value)) {
            context.report(node, 'Use array destructuring.');
        } else if ((property.type === 'Literal' && left.name === property.value) ||
            (property.type === 'Identifier' && !right.computed && left.name === property.name)) {
            context.report(node, 'Use object destructuring.');
        }
    };
    return {
        'VariableDeclarator': (node) => {
            if (node.init !== null) {
                check(node.id, node.init, node);
            }
        },
        'AssignmentExpression': (node) => {
            if (node.operator === '=') {
                check(node.left, node.right, node);
            }
        }
    };
});


rule('prefer-promise-reject-errors', 'Require using Error objects as Promise rejection reasons', (context) => {
    const checkArgs = (node) => {
        const [arg] = node.arguments;
        if (arg === undefined || !couldBeError(arg) || isGlobalRef(context, arg, 'undefined')) {
            context.report(node, 'Expected the Promise rejection reason to be an Error.');
        }
    };
    return {
        'CallExpression': (node) => {
            if (isGlobalMember(context, skipChain(node.callee), ['Promise'], 'reject')) {
                checkArgs(node);
            }
        },
        'NewExpression': (node) => {
            const [executor] = node.arguments;
            if (!isGlobalRef(context, node.callee, 'Promise') || executor === undefined || !isFunction(executor) ||
                executor.params.length < 2 || executor.params[1].type !== 'Identifier') {
                return;
            }
            const scope = context.scopeManager.nodeScopes.get(executor);
            const reject = scope.variables.get(executor.params[1].name);
            for (const ref of reject.references) {
                const {parent} = ref.identifier;
                if (parent.type === 'CallExpression' && parent.callee === ref.identifier) {
                    checkArgs(parent);
                }
            }
        }
    };
});


rule('prefer-template', 'Require template literals instead of string concatenation', (context) => {
    const isConcatenation = (node) => node.type === 'BinaryExpression' && node.operator === '+';
    const isString = (node) => (node.type === 'Literal' && typeof node.value === 'string') || node.type === 'TemplateLiteral';
    const hasNonString = (node) => (isConcatenation(node) ? hasNonString(node.left) || hasNonString(node.right) : !isString(node));
    const reported = new Set();
    const check = (node) => {
        if (!isString(node) || !isConcatenation(node.parent)) {
            return;
        }
        let top = node.parent;
        while (isConcatenation(top.parent)) {
            top = top.parent;
        }
        if (!reported.has(top) && hasNonString(top)) {
            reported.add(top);
            context.report(top, 'Unexpected string concatenation.');
        }
    };
    return {'Literal': check, 'TemplateLiteral': check};
});


rule('quotes', 'Enforce single quotes (double quotes allowed to avoid escaping)', (context) => ({
    'Literal': (node) => {
        if (typeof node.value !== 'string' || node.raw[0] !== '"' || node.value.includes("'")) {
            return;
        }
        context.report(node, 'Strings must use singlequote.');
    }
}));


rule('require-yield', "Require generator functions to contain 'yield'", (context) => {
    const hasYield = (node) => {
        if (node.type === 'YieldExpression') {
            return true;
        }
        let found = false;
        if (!isFunction(node)) {
            forEachChild(node, (child) => {
                found ||= hasYield(child);
            });
        }
        return found;
    };
    const check = (node) => {
        if (node.generator && node.body.body.length !== 0 && !hasYield(node.body)) {
            context.report(functionHead(context, node), "This generator function does not have 'yield'.");
        }
    };
    return {'FunctionDeclaration': check, 'FunctionExpression': check};
});


rule('no-invalid-sort-comparator', 'Disallow sort comparators that return a boolean', (context) => {
    const relationalOperators = new Set(['<', '>', '<=', '>=']);
    const isBoolean = (node) => node !== null && node.type === 'BinaryExpression' && relationalOperators.has(node.operator);
    return {
        'CallExpression': (node) => {
            const callee = skipChain(node.callee);
            const [comparator] = node.arguments;
            const name = callee.type === 'MemberExpression' ? getStaticName(callee) : null;
            if ((name !== 'sort' && name !== 'toSorted') || comparator === undefined || !isFunction(comparator)) {
                return;
            }
            const returns = comparator.expression ? [comparator.body] : getReturnStatements(comparator).map((ret) => ret.argument);
            if (returns.length !== 0 && returns.every(isBoolean)) {
                context.report(comparator, 'Sort comparator returns a boolean - it must return a negative, zero, or positive number.');
            }
        }
    };
});


rule('sort-imports', 'Enforce sorted import declarations within modules', (context) => {
    // The import member syntax: "none", "all" (namespace), "multiple", or "single"
    const syntaxOrder = ['none', 'all', 'multiple', 'single'];
    const getSyntax = (node) => {
        if (node.specifiers.length === 0) {
            return 'none';
        }
        if (node.specifiers[0].type === 'ImportNamespaceSpecifier') {
            return 'all';
        }
        return node.specifiers.length === 1 ? 'single' : 'multiple';
    };
    let previous = null;
    return {
        'ImportDeclaration': (node) => {
            // Declaration order
            if (previous !== null) {
                const syntax = getSyntax(node);
                const previousSyntax = getSyntax(previous);
                if (syntax !== previousSyntax) {
                    if (syntaxOrder.indexOf(syntax) < syntaxOrder.indexOf(previousSyntax)) {
                        context.report(node, `Expected '${syntax}' syntax before '${previousSyntax}' syntax.`);
                    }
                } else if (node.specifiers.length !== 0 && previous.specifiers.length !== 0 &&
                    node.specifiers[0].local.name < previous.specifiers[0].local.name) {
                    context.report(node, 'Imports should be sorted alphabetically.');
                }
            }
            previous = node;

            // Member order
            const members = node.specifiers.filter((specifier) => specifier.type === 'ImportSpecifier');
            const unsorted = members.find((member, ix) => ix !== 0 && members[ix - 1].local.name > member.local.name);
            if (unsorted !== undefined) {
                context.report(unsorted, `Member '${unsorted.local.name}' of the import declaration should be sorted alphabetically.`);
            }
        }
    };
});


rule('use-isnan', 'Require calls to isNaN() when checking for NaN', (context) => {
    const isNaNNode = (node) => (node.type === 'SequenceExpression' ? isNaNNode(node.expressions[node.expressions.length - 1])
        : isGlobalRef(context, node, 'NaN') || isGlobalMember(context, node, ['Number'], 'NaN'));
    return {
        'BinaryExpression': (node) => {
            if (isComparison(node) && (isNaNNode(node.left) || isNaNNode(node.right))) {
                context.report(node, 'Use the isNaN function to compare with NaN.');
            }
        },
        'SwitchStatement': (node) => {
            if (isNaNNode(node.discriminant)) {
                context.report(node, "'switch(NaN)' can never match a case clause. Use Number.isNaN instead of the switch.");
            }
            for (const switchCase of node.cases) {
                if (switchCase.test !== null && isNaNNode(switchCase.test)) {
                    context.report(switchCase, "'case NaN' can never match. Use Number.isNaN before the switch.");
                }
            }
        }
    };
});


rule('valid-typeof', 'Enforce comparing typeof expressions against valid strings', (context) => {
    const validTypes = new Set(['bigint', 'boolean', 'function', 'number', 'object', 'string', 'symbol', 'undefined']);
    const isTypeof = (node) => node.type === 'UnaryExpression' && node.operator === 'typeof';
    return {
        'BinaryExpression': (node) => {
            if (!equalityOperators.has(node.operator)) {
                return;
            }
            for (const [operand, other] of [[node.left, node.right], [node.right, node.left]]) {
                if (!isTypeof(operand)) {
                    continue;
                }
                let value = null;
                if (other.type === 'Literal' && typeof other.value === 'string') {
                    ({value} = other);
                } else if (other.type === 'TemplateLiteral' && other.expressions.length === 0) {
                    value = other.quasis[0].value.cooked;
                } else if (isGlobalRef(context, other, 'undefined')) {
                    value = 'undefined ';
                } else if (other.type === 'Literal') {
                    value = '';
                }
                if (value !== null && !validTypes.has(value)) {
                    context.report(other, 'Invalid typeof comparison value.');
                }
            }
        }
    };
});


// Sort the rules by name
rules.sort((ruleA, ruleB) => ruleA.name.localeCompare(ruleB.name));
