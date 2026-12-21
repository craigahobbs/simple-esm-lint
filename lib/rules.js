// Licensed under the MIT License
// https://github.com/craigahobbs/simple-esm-lint/blob/main/LICENSE

/** @module lib/rules */

import {
    canComplete, canCompleteList, canReachEnd, getJumpTarget, getReturnStatements, hasLabeledJump, hasLoopContinue, isAlwaysTrue,
    isJumpTarget, isReachable
} from './flow.js';
import {forEachChild, getChildKeys, getStaticName, isFunction, skipChain} from './ast.js';
import {ecmascriptGlobals} from './globals.js';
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
    if (node.type !== 'MemberExpression' || getStaticName(node) !== propertyName) {
        return false;
    }
    for (const objectName of objectNames) {
        if (isGlobalRef(context, node.object, objectName)) {
            return true;
        }
    }
    return false;
}


// Is a node a call or reference to a global function (bare or via window/globalThis/self)?
const globalObjects = ['window', 'globalThis', 'self'];
function isGlobalFunction(context, node, names) {
    for (const name of names) {
        if (isGlobalRef(context, node, name) || isGlobalMember(context, node, globalObjects, name)) {
            return true;
        }
    }
    return false;
}


// Find the first occurrence of a token's text at or after a position, skipping comments
function findToken(context, text, pos) {
    const {source, comments} = context;
    let start = source.indexOf(text, pos);
    for (;;) {
        // Find the last comment that starts at or before the token (binary search)
        let low = 0;
        let high = comments.length;
        while (low < high) {
            const mid = (low + high) >> 1;
            if (comments[mid].start <= start) {
                low = mid + 1;
            } else {
                high = mid;
            }
        }
        if (low === 0 || comments[low - 1].end <= start) {
            return start;
        }
        start = source.indexOf(text, comments[low - 1].end);
    }
}


// Get the location range of an arrow function's "=>" token
function arrowToken(context, fn) {
    const start = findToken(context, '=>', fn.params.length === 0 ? fn.start : fn.params.at(-1).end);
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
    if (parent.type === 'MethodDefinition' && parent.kind === 'constructor') {
        return 'constructor';
    }
    const tokens = [];
    const isMember = parent.type === 'MethodDefinition' || parent.type === 'PropertyDefinition' ||
        (parent.type === 'Property' && parent.value === fn);
    const isPrivate = isMember && parent.key.type === 'PrivateIdentifier';
    if (isMember && parent.static) {
        tokens.push('static');
    }
    if (isPrivate) {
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
    if (isPrivate) {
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
function reportWrites(context, variable, message) {
    for (const ref of variable.references) {
        if (ref.isWrite && !ref.init) {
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


// Get the location range of a name in a "global" directive comment
function globalCommentName(comment, name) {
    const rName = new RegExp(`[\\s,]${name.replace(/[$()*+.?[\\\]^{|}]/g, '\\$&')}(?:$|[\\s,:])`, 'g');
    rName.lastIndex = comment.value.indexOf('global') + 6;
    const start = comment.start + 2 + rName.exec(comment.value).index + 1;
    return {start, 'end': start + name.length};
}


// Get the comments immediately before a position (separated from it only by whitespace and other comments)
function getCommentsBefore(context, pos) {
    const {comments, source} = context;
    let low = 0;
    let high = comments.length;
    while (low < high) {
        const mid = (low + high) >> 1;
        if (comments[mid].end <= pos) {
            low = mid + 1;
        } else {
            high = mid;
        }
    }
    let end = pos;
    let ix = low - 1;
    while (ix >= 0 && source.slice(comments[ix].end, end).trim() === '') {
        end = comments[ix].start;
        ix--;
    }
    return comments.slice(ix + 1, low);
}



// Is a reference deferred - inside a function or an instance field initializer nested within the variable's scope?
// (static field initializers and static blocks are evaluated with their class)
function isDeferredReference(ref, variable) {
    for (let scope = ref.from; scope !== variable.scope; scope = scope.parent) {
        if (scope.type === 'function' || (scope.type === 'class-field-initializer' && !scope.node.parent.static)) {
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
    const handlers = {};
    for (const type of types) {
        handlers[type] = handler;
    }
    return handlers;
}


// Is an expression a constant value (eslint's isConstant)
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
        return isStaticBoolean(context, node);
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
        return ['Boolean', 'String', 'Number', 'Symbol', 'BigInt'].some((name) => isGlobalRef(context, node.callee, name));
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


// Is an expression a constant boolean (e.g. "true", "Boolean(1)", "!x")?
function isStaticBoolean(context, node) {
    switch (node.type) {
    case 'Literal':
        return typeof node.value === 'boolean';
    case 'CallExpression':
        return isGlobalRef(context, node.callee, 'Boolean') &&
            (node.arguments.length === 0 || isConstant(context, node.arguments[0], true));
    case 'UnaryExpression':
        return node.operator === '!' && isConstant(context, node.argument, true);
    default:
        return false;
    }
}


// Does an expression always or never loosely equal ("==") a boolean?
function hasConstantLooseBooleanComparison(context, node) {
    switch (node.type) {
    case 'ObjectExpression':
    case 'ClassExpression':
    case 'ArrowFunctionExpression':
    case 'FunctionExpression':
    case 'Literal':
        return true;
    case 'ArrayExpression':
        // Arrays of more than one element are never 0 or 1 when coerced to number
        return node.elements.length === 0 || node.elements.filter((elem) => elem !== null && elem.type !== 'SpreadElement').length > 1;
    case 'UnaryExpression':
        if (node.operator === '!') {
            return isConstant(context, node.argument, true);
        }
        return node.operator === 'void' || node.operator === 'typeof';
    case 'CallExpression':
        return isStaticBoolean(context, node);
    case 'Identifier':
        return isGlobalRef(context, node, 'undefined');
    case 'TemplateLiteral':
        return node.expressions.length === 0;
    case 'AssignmentExpression':
        return node.operator === '=' && hasConstantLooseBooleanComparison(context, node.right);
    case 'SequenceExpression':
        return hasConstantLooseBooleanComparison(context, node.expressions.at(-1));
    default:
        return false;
    }
}


// Does an expression always or never strictly equal ("===") a boolean?
const numericOrStringOperators = new Set(['+', '-', '*', '/', '%', '|', '^', '&', '**', '<<', '>>', '>>>']);
function hasConstantStrictBooleanComparison(context, node) {
    switch (node.type) {
    case 'ObjectExpression':
    case 'ArrayExpression':
    case 'ArrowFunctionExpression':
    case 'FunctionExpression':
    case 'ClassExpression':
    case 'NewExpression':
    case 'TemplateLiteral':
    case 'Literal':
    case 'UpdateExpression':
        return true;
    case 'BinaryExpression':
        return numericOrStringOperators.has(node.operator);
    case 'UnaryExpression':
        if (node.operator === '!') {
            return isConstant(context, node.argument, true);
        }
        return node.operator !== 'delete';
    case 'SequenceExpression':
        return hasConstantStrictBooleanComparison(context, node.expressions.at(-1));
    case 'Identifier':
        return isGlobalRef(context, node, 'undefined');
    case 'AssignmentExpression':
        if (node.operator === '=') {
            return hasConstantStrictBooleanComparison(context, node.right);
        }
        return !['&&=', '||=', '??='].includes(node.operator);
    case 'CallExpression':
        return ['String', 'Number', 'BigInt', 'Symbol'].some((name) => isGlobalRef(context, node.callee, name)) ||
            isStaticBoolean(context, node);
    default:
        return false;
    }
}


// Is an expression always a newly-constructed object?
const ecmascriptGlobalNames = new Set(ecmascriptGlobals);
function isAlwaysNew(context, node) {
    switch (node.type) {
    case 'ObjectExpression':
    case 'ArrayExpression':
    case 'ArrowFunctionExpression':
    case 'FunctionExpression':
    case 'ClassExpression':
        return true;
    case 'NewExpression':
        return node.callee.type === 'Identifier' && ecmascriptGlobalNames.has(node.callee.name) && isGlobalRef(context, node.callee);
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
    const result = {'superCalls': [], 'duplicates': new Set(), 'missing': false, 'returnsValue': false};

    // A path state has "called" (super() was called on every path), "calls" (the super() calls of any path), and "terminated"
    const copyState = (state) => ({...state, 'calls': new Set(state.calls)});

    // Merge two path states into a state (which may be one of them)
    const merge = (state, stateA, stateB) => {
        const calls = new Set([...(stateA.terminated ? [] : stateA.calls), ...(stateB.terminated ? [] : stateB.calls)]);
        state.called = (stateA.terminated || stateA.called) && (stateB.terminated || stateB.called);
        state.terminated = stateA.terminated && stateB.terminated;
        state.calls = calls;
    };

    // The merged states of the break and continue statements, by target statement
    const breaks = new Map();
    const continues = new Map();
    const jump = (exits, node, state) => {
        const target = getJumpTarget(node);
        const exit = exits.get(target);
        if (exit === undefined) {
            exits.set(target, copyState(state));
        } else {
            merge(exit, exit, state);
        }
        state.terminated = true;
    };
    const land = (exits, target, state) => {
        const exit = exits.get(target);
        if (exit !== undefined) {
            merge(state, state, exit);
        }
    };

    // The super() calls of a loop body are duplicates if any of them can be followed by another iteration
    const markRepeated = (firstCall, entryState, backEdgeState) => {
        if (!backEdgeState.terminated && backEdgeState.calls.size > entryState.calls.size) {
            for (const superCall of result.superCalls.slice(firstCall)) {
                result.duplicates.add(superCall);
            }
        }
    };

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
                if (state.calls.size !== 0) {
                    result.duplicates.add(node);
                }
                state.called = true;
                state.calls.add(node);
                return;
            }
            break;
        case 'FunctionDeclaration':
        case 'FunctionExpression':
        case 'ArrowFunctionExpression':
            return;
        case 'ClassDeclaration':
        case 'ClassExpression':
            // A nested class's "extends" expression and computed keys are evaluated by the constructor
            if (node.superClass !== null) {
                walkExpr(node.superClass, state);
            }
            for (const member of node.body.body) {
                if (member.computed) {
                    walkExpr(member.key, state);
                }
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
            const stateA = copyState(state);
            const stateB = copyState(state);
            walkExpr(node.consequent, stateA);
            walkExpr(node.alternate, stateB);
            merge(state, stateA, stateB);
            return;
        }
        // no default
        }
        forEachChild(node, (child) => walkExpr(child, state));
    };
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
            const stateA = copyState(state);
            const stateB = copyState(state);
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
        case 'BreakStatement':
            jump(breaks, node, state);
            break;
        case 'ContinueStatement':
            jump(continues, node, state);
            break;
        case 'DoWhileStatement': {
            // The loop's body is always executed, and an infinite loop is left only by a break
            const firstCall = result.superCalls.length;
            const bodyState = copyState(state);
            walkStmt(node.body, bodyState);
            land(continues, node, bodyState);
            walkExpr(node.test, bodyState);
            markRepeated(firstCall, state, bodyState);
            Object.assign(state, bodyState);
            state.terminated ||= isAlwaysTrue(node.test);
            land(breaks, node, state);
            break;
        }
        case 'ForStatement':
        case 'ForInStatement':
        case 'ForOfStatement':
        case 'WhileStatement': {
            // The loop's initializer, iterated expression, variable, and test are evaluated before its body
            for (const child of [node.init, node.right, node.left, node.test].filter(Boolean)) {
                walkExpr(child, state);
            }

            // The loop's update is evaluated after its body
            const firstCall = result.superCalls.length;
            const bodyState = copyState(state);
            walkStmt(node.body, bodyState);
            land(continues, node, bodyState);
            if (node.type === 'ForStatement' && node.update !== null) {
                walkExpr(node.update, bodyState);
            }
            markRepeated(firstCall, state, bodyState);

            // The loop's body may not be executed, and an infinite loop is left only by a break
            merge(state, state, bodyState);
            state.terminated = node.type !== 'ForInStatement' && node.type !== 'ForOfStatement' && isAlwaysTrue(node.test);
            land(breaks, node, state);
            break;
        }
        case 'TryStatement': {
            const firstCall = result.superCalls.length;
            const stateA = copyState(state);
            walkStmt(node.block, stateA);

            // The catch block is entered from anywhere in the try block
            if (node.handler !== null) {
                const stateB = copyState(state);
                stateB.calls = new Set([...stateB.calls, ...result.superCalls.slice(firstCall)]);
                walkStmt(node.handler.body, stateB);
                merge(stateA, stateA, stateB);
            }

            // The finally block is entered from anywhere in the try and catch blocks
            if (node.finalizer !== null) {
                const finalState = copyState(state);
                finalState.calls = new Set([...finalState.calls, ...result.superCalls.slice(firstCall)]);
                const firstFinalCall = result.superCalls.length;
                walkStmt(node.finalizer, finalState);
                stateA.called ||= finalState.called;
                stateA.terminated ||= finalState.terminated;
                stateA.calls = new Set([...stateA.calls, ...result.superCalls.slice(firstFinalCall)]);
            }
            Object.assign(state, stateA);
            break;
        }
        case 'SwitchStatement': {
            // A case is entered from the switch, or by falling through from the case before it
            walkExpr(node.discriminant, state);
            let caseState = {...state, 'terminated': true};
            for (const switchCase of node.cases) {
                const entryState = copyState(state);
                merge(entryState, entryState, caseState);
                caseState = entryState;
                for (const stmt of switchCase.consequent) {
                    walkStmt(stmt, caseState);
                }
            }

            // The switch is left from the end of its last case, by a break, and when no case matches
            if (node.cases.some((switchCase) => switchCase.test === null)) {
                Object.assign(state, caseState);
            } else {
                merge(state, state, caseState);
            }
            land(breaks, node, state);
            break;
        }
        case 'LabeledStatement':
            walkStmt(node.body, state);
            land(breaks, node, state);
            break;
        default:
            walkExpr(node, state);
        }
    };

    // The parameter default values are evaluated before the body
    const state = {'called': false, 'calls': new Set(), 'terminated': false};
    for (const param of fn.params) {
        walkExpr(param, state);
    }
    for (const stmt of fn.body.body) {
        walkStmt(stmt, state);
    }
    if (!state.terminated && !state.called) {
        result.missing = true;
    }
    return result;
}


// Get the static value of an expression (eslint-utils' getStaticValue, for primitive values) - returns {value} or null
const staticBinaryOperators = new Map([
    ['+', (left, right) => left + right],
    ['-', (left, right) => left - right],
    ['*', (left, right) => left * right],
    ['/', (left, right) => left / right],
    ['%', (left, right) => left % right],
    ['**', (left, right) => left ** right],
    ['==', (left, right) => left == right], // simple-esm-lint-disable-line eqeqeq
    ['!=', (left, right) => left != right], // simple-esm-lint-disable-line eqeqeq
    ['===', (left, right) => left === right],
    ['!==', (left, right) => left !== right],
    ['<', (left, right) => left < right],
    ['<=', (left, right) => left <= right],
    ['>', (left, right) => left > right],
    ['>=', (left, right) => left >= right],
    ['<<', (left, right) => left << right],
    ['>>', (left, right) => left >> right],
    ['>>>', (left, right) => left >>> right],
    ['|', (left, right) => left | right],
    ['^', (left, right) => left ^ right],
    ['&', (left, right) => left & right]
]);
const staticGlobals = new Map([['undefined', undefined], ['NaN', NaN], ['Infinity', Infinity]]);
function getStaticValue(context, node, variables = new Set()) {
    switch (node.type) {
    case 'Literal':
        return {'value': node.value};
    case 'TemplateLiteral': {
        let value = node.quasis[0].value.cooked;
        for (let ix = 0; ix < node.expressions.length; ix++) {
            const expr = getStaticValue(context, node.expressions[ix], variables);
            if (expr === null) {
                return null;
            }
            value += `${expr.value}${node.quasis[ix + 1].value.cooked}`;
        }
        return {value};
    }
    case 'BinaryExpression': {
        const operator = staticBinaryOperators.get(node.operator);
        const left = operator === undefined ? null : getStaticValue(context, node.left, variables);
        const right = left === null ? null : getStaticValue(context, node.right, variables);
        if (right === null) {
            return null;
        }
        try {
            return {'value': operator(left.value, right.value)};
        } catch {
            // Mixed BigInt and number operations
            return null;
        }
    }
    case 'UnaryExpression': {
        if (node.operator === 'void') {
            return {'value': undefined};
        }
        const arg = node.operator === 'delete' ? null : getStaticValue(context, node.argument, variables);
        if (arg === null || (typeof arg.value === 'bigint' && node.operator === '+')) {
            // Unary plus of a BigInt is a TypeError
            return null;
        }
        switch (node.operator) {
        case '-':
            return {'value': -arg.value};
        case '+':
            return {'value': +arg.value};
        case '!':
            return {'value': !arg.value};
        case '~':
            return {'value': ~arg.value};
        default:
            return {'value': typeof arg.value};
        }
    }
    case 'LogicalExpression': {
        const left = getStaticValue(context, node.left, variables);
        if (left === null) {
            return null;
        }
        if ((node.operator === '||' && left.value) || (node.operator === '&&' && !left.value) ||
            (node.operator === '??' && left.value !== null && left.value !== undefined)) {
            return left;
        }
        return getStaticValue(context, node.right, variables);
    }
    case 'ConditionalExpression': {
        const test = getStaticValue(context, node.test, variables);
        return test === null ? null : getStaticValue(context, test.value ? node.consequent : node.alternate, variables);
    }
    case 'SequenceExpression':
        return getStaticValue(context, node.expressions.at(-1), variables);
    case 'AssignmentExpression':
        return node.operator === '=' ? getStaticValue(context, node.right, variables) : null;
    case 'Identifier': {
        // Built-in global constants and variables that are never reassigned
        const variable = context.getReference(node)?.resolved ?? null;
        if (variable === null) {
            return null;
        }
        if (variable.builtin) {
            return staticGlobals.has(variable.name) ? {'value': staticGlobals.get(variable.name)} : null;
        }
        const [def] = variable.defs;
        if (variables.has(variable) || variable.defs.length !== 1 || def.type !== 'Variable' || def.node.id !== def.name ||
            def.node.init === null) {
            return null;
        }
        if (def.kind !== 'const' && (variable.references.filter((ref) => ref.init).length !== 1 ||
            !variable.references.every((ref) => ref.init || !ref.isWrite))) {
            return null;
        }
        variables.add(variable);
        const value = getStaticValue(context, def.node.init, variables);
        variables.delete(variable);
        return value;
    }
    default:
        return null;
    }
}


//
// Regular expression helpers
//

// Parse the character classes of a regular expression pattern - returns an array of arrays of characters (objects with
// "value", "start", and "end" pattern indexes, and "braced" for "\u{...}" escapes) or null for sequence separators
const rControlEscapes = {'b': 8, 'f': 12, 'n': 10, 'r': 13, 't': 9, 'v': 11};
function getCharacterClasses(pattern, flags) {
    const isUnicode = flags.includes('u') || flags.includes('v');
    const isSets = flags.includes('v');
    const classes = [];
    const stack = [];
    let current = null;
    let rangeMax = null;
    for (let ix = 0; ix < pattern.length; ix++) {
        const start = ix;
        let value = isUnicode ? pattern.codePointAt(ix) : pattern.charCodeAt(ix);
        if (value > 0xffff) {
            ix++;
        }
        if (current === null) {
            // Outside of character classes, skip escapes and find the next class
            if (value === 92) {
                ix++;
            } else if (value === 91) {
                current = [];
                classes.push(current);
            }
            continue;
        }
        let braced = false;
        if (value === 92) {
            // Escape
            const rest = pattern.slice(ix + 1);
            const [next] = rest;
            const hex4 = /^u([0-9a-fA-F]{4})(?:\\u([dD][c-fC-F][0-9a-fA-F]{2}))?/.exec(rest);
            const hexBrace = /^u\{([0-9a-fA-F]+)\}/.exec(rest);
            const hex2 = /^x([0-9a-fA-F]{2})/.exec(rest);
            const control = /^c[a-zA-Z]/.exec(rest);
            value = null;
            if (hexBrace !== null && isUnicode) {
                value = parseInt(hexBrace[1], 16);
                braced = true;
                ix += hexBrace[0].length;
            } else if (hex4 !== null) {
                value = parseInt(hex4[1], 16);
                ix += 5;
                if (isUnicode && hex4[2] !== undefined && value >= 0xd800 && value <= 0xdbff) {
                    // Surrogate pair escape
                    value = ((value - 0xd800) * 0x400) + parseInt(hex4[2], 16) - 0xdc00 + 0x10000;
                    ix += 6;
                }
            } else if (hex2 !== null) {
                value = parseInt(hex2[1], 16);
                ix += 3;
            } else if (control !== null) {
                value = control[0].charCodeAt(1) % 32;
                ix += 2;
            } else if (isUnicode && /^[pP]\{[^}]*\}/.test(rest)) {
                // Unicode property escape
                ix = pattern.indexOf('}', ix);
            } else if (isSets && /^q\{/.test(rest)) {
                // Class string disjunction
                ix = pattern.indexOf('}', ix);
            } else if (next !== undefined) {
                ix += 1;
                if (next in rControlEscapes) {
                    value = rControlEscapes[next];
                } else if (next === '0' && !/^0[0-9]/.test(rest)) {
                    value = 0;
                } else if (!isUnicode && /^[0-7]/.test(rest)) {
                    // Legacy octal escape
                    const [octal] = /^(?:[0-3][0-7]{0,2}|[4-7][0-7]?)/.exec(rest);
                    value = parseInt(octal, 8);
                    ix += octal.length - 1;
                } else if (!/[dDwWsS0-7]/.test(next)) {
                    // Identity escape (only syntax characters with the "u" flag)
                    value = pattern.charCodeAt(ix);
                }
            }
        } else if (isSets && value === 91) {
            // Nested character class
            current.push(null);
            stack.push(current);
            current = [];
            classes.push(current);
            continue;
        } else if (value === 93) {
            current = stack.pop() ?? null;
            continue;
        } else if (isSets && (pattern.startsWith('--', ix) || pattern.startsWith('&&', ix))) {
            // Class set operator
            current.push(null);
            ix++;
            continue;
        } else if (value === 45 && current.length !== 0 && current.at(-1) !== null && current.at(-1) !== rangeMax &&
            pattern[ix + 1] !== ']') {
            // Range operator - the range's ends are separate character sequences
            current.push(null);
            rangeMax = undefined;
            continue;
        }
        const char = value === null ? null : {value, start, 'end': ix + 1, braced};
        current.push(char);
        if (rangeMax === undefined) {
            rangeMax = char;
        }
    }
    return classes;
}


// Find the misleading multi-code-point characters in a regular expression's character classes - returns an array of
// [message, start, end] (pattern indexes)
const rCombiningMark = /^\p{M}$/u;
function getMisleadingCharacters(pattern, flags) {
    const isCombining = (char) => char.value <= 0x10ffff && rCombiningMark.test(String.fromCodePoint(char.value));
    const isSurrogatePair = (lead, trail) => lead.value >= 0xd800 && lead.value <= 0xdbff && trail.value >= 0xdc00 && trail.value <= 0xdfff;
    const isModifier = (char) => char.value >= 0x1f3fb && char.value <= 0x1f3ff;
    const isRegionalIndicator = (char) => char.value >= 0x1f1e6 && char.value <= 0x1f1ff;
    const kinds = [
        [
            "Unexpected surrogate pair in character class. Use 'u' flag.",
            (prev, char) => isSurrogatePair(prev, char) && !prev.braced && !char.braced
        ],
        ['Unexpected surrogate pair in character class.', (prev, char) => isSurrogatePair(prev, char) && (prev.braced || char.braced)],
        ['Unexpected combined character in character class.', (prev, char) => isCombining(char) && !isCombining(prev)],
        ['Unexpected modified Emoji in character class.', (prev, char) => isModifier(char) && !isModifier(prev)],
        ['Unexpected national flag in character class.', (prev, char) => isRegionalIndicator(prev) && isRegionalIndicator(char)]
    ];
    const zwjMessage = 'Unexpected joined character sequence in character class.';
    const matches = kinds.map(() => []);
    const zwjMatches = [];
    for (const chars of getCharacterClasses(pattern, flags)) {
        let zwjStart = null;
        let zwjEnd = null;
        for (let ix = 1; ix < chars.length; ix++) {
            const prev = chars[ix - 1];
            const char = chars[ix];
            if (prev === null || char === null) {
                continue;
            }
            kinds.forEach(([, test], kindIndex) => {
                if (test(prev, char)) {
                    matches[kindIndex].push([prev.start, char.end]);
                }
            });

            // Joined character sequences (consecutive joins are one sequence)
            const next = chars[ix + 1] ?? null;
            if (char.value === 0x200d && next !== null && prev.value !== 0x200d && next.value !== 0x200d) {
                if (zwjEnd !== prev.end) {
                    if (zwjStart !== null) {
                        zwjMatches.push([zwjStart, zwjEnd]);
                    }
                    zwjStart = prev.start;
                }
                zwjEnd = next.end;
            }
        }
        if (zwjStart !== null) {
            zwjMatches.push([zwjStart, zwjEnd]);
        }
    }
    return [
        ...kinds.flatMap(([message], kindIndex) => matches[kindIndex].map(([start, end]) => [message, start, end])),
        ...zwjMatches.map(([start, end]) => [zwjMessage, start, end])
    ];
}


// Get the source ranges of each code unit of a string literal or template literal's value (from its source text)
function getCodeUnitRanges(raw, offset) {
    const ranges = [];
    const rEscape = /\\(?:x[0-9a-fA-F]{2}|u\{([0-9a-fA-F]+)\}|u[0-9a-fA-F]{4}|[0-3][0-7]{0,2}|[4-7][0-7]?|\r\n|[^])/y;
    for (let ix = 1; ix < raw.length - 1;) {
        let length = raw[0] === '`' && raw.startsWith('\r\n', ix) ? 2 : 1;
        let count = 1;
        if (raw[ix] === '\\') {
            rEscape.lastIndex = ix;
            const [escape, codePoint] = rEscape.exec(raw);
            ({length} = escape);
            if (/^\\[\r\n\u2028\u2029]/.test(escape)) {
                count = 0;
            } else if (codePoint !== undefined && parseInt(codePoint, 16) > 0xffff) {
                count = 2;
            }
        }
        for (let unit = 0; unit < count; unit++) {
            ranges.push({'start': offset + ix, 'end': offset + ix + length});
        }
        ix += length;
    }
    return ranges;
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


// Decode the unicode escapes of a regular expression group name
function decodeGroupName(name) {
    return name.replace(/\\u(?:\{([\da-fA-F]+)\}|([\da-fA-F]{4}))/g, (match, hex, hex4) => String.fromCodePoint(parseInt(hex ?? hex4, 16)));
}


// Parse a regular expression pattern - returns null if the pattern is invalid. Otherwise, returns an object with the
// "characters" array ("start", "end", code point "value", and innermost class "cls"), the "classes" array ("start",
// "end", "negate", and "expression" - true if the class has "&&" or "--"), the "backrefs" array ("start", "end",
// "parent", and "ref" - the group number or name), and the capturing "groups" array. Nodes have "type" ("Pattern",
// "Alternative", "Group", "CapturingGroup", or lookaround "Assertion") and "parent". Group nodes also have "start", "end",
// "name", "lookbehind", and "negate".
function parseRegExp(pattern, flags) {
    const isSets = flags.includes('v');
    const isUnicode = isSets || flags.includes('u');
    try {
        new RegExp(pattern, `${flags.includes('u') ? 'u' : ''}${isSets ? 'v' : ''}`); // simple-esm-lint-disable-line no-new
    } catch {
        return null;
    }

    // Count the capturing groups and determine if there are named groups
    let groupCount = 0;
    let hasNames = isUnicode;
    for (const [text] of pattern.matchAll(/\\.|\[(?:\\.|[^\\\]])*\]|\((?:\?<(?![=!]))?(?!\?)/gs)) {
        if (text[0] === '(') {
            groupCount++;
            hasNames ||= text.length > 1;
        }
    }

    // Parse the pattern
    const result = {'characters': [], 'classes': [], 'backrefs': [], 'groups': []};
    let ix = 0;
    const readCode = () => {
        const value = isUnicode ? pattern.codePointAt(ix) : pattern.charCodeAt(ix);
        ix += value > 0xffff ? 2 : 1;
        return value;
    };
    const parseChar = (cls) => {
        const start = ix;
        const value = readCode();
        result.characters.push({start, 'end': ix, value, cls});
    };
    const parseEscape = (cls, parent = null) => {
        const start = ix;
        const next = pattern[ix + 1];
        const rest = pattern.slice(ix + 1);
        const [digits] = /^\d*/.exec(rest);
        const hex = /^(?:x([\da-fA-F]{2})|u([\da-fA-F]{4})|u\{([\da-fA-F]+)\})/.exec(rest);
        ix += 2;
        let value;
        if ('dDsSwW'.includes(next) || (cls === null && (next === 'b' || next === 'B'))) {
            // Character set or assertion
            return;
        } else if (isUnicode && (next === 'p' || next === 'P')) {
            // Unicode property escape
            ix = pattern.indexOf('}', ix) + 1;
            return;
        } else if (cls === null && ((next === 'k' && hasNames) || (next !== '0' && digits !== '' && Number(digits) <= groupCount))) {
            // Backreference
            ix = next === 'k' ? pattern.indexOf('>', ix) + 1 : start + 1 + digits.length;
            const ref = next === 'k' ? decodeGroupName(pattern.slice(start + 3, ix - 1)) : Number(digits);
            result.backrefs.push({start, 'end': ix, parent, ref});
            return;
        } else if (/^c[a-zA-Z]/.test(rest) || (cls !== null && !isUnicode && /^c[\d_]/.test(rest))) {
            // Control letter escape
            value = pattern.charCodeAt(ix++) % 32;
        } else if (next === 'c') {
            // Annex B - a literal backslash
            ix--;
            value = 92;
        } else if ('fnrtvb'.includes(next)) {
            // Control escape (or backspace in a class)
            value = [12, 10, 13, 9, 11, 8]['fnrtvb'.indexOf(next)];
        } else if (hex !== null && (hex[3] === undefined || isUnicode)) {
            // Hex or unicode escape
            value = parseInt(hex[1] ?? hex[2] ?? hex[3], 16);
            ix = start + 1 + hex[0].length;
        } else if (next === '0' || (!isUnicode && next >= '1' && next <= '7')) {
            // Null or legacy octal escape
            const [octal] = /^(?:[0-3][0-7]{0,2}|[4-7][0-7]?)/.exec(rest);
            value = parseInt(octal, 8);
            ix = start + 1 + octal.length;
        } else {
            // Identity escape
            ix--;
            value = readCode();
        }
        result.characters.push({start, 'end': ix, value, cls});
    };
    const parseClass = () => {
        const cls = {'start': ix, 'end': 0, 'negate': pattern[ix + 1] === '^', 'expression': false};
        result.classes.push(cls);
        ix += cls.negate ? 2 : 1;
        while (pattern[ix] !== ']') {
            if (isSets && pattern.startsWith('\\q{', ix)) {
                // Class string disjunction
                ix += 3;
                while (pattern[ix] !== '}') {
                    if (pattern[ix] === '|') {
                        ix++;
                    } else if (pattern[ix] === '\\') {
                        parseEscape(cls);
                    } else {
                        parseChar(cls);
                    }
                }
                ix++;
            } else if (pattern[ix] === '\\') {
                parseEscape(cls);
            } else if (isSets && pattern[ix] === '[') {
                parseClass();
            } else if (isSets && (pattern.startsWith('&&', ix) || pattern.startsWith('--', ix))) {
                cls.expression = true;
                ix += 2;
            } else {
                parseChar(cls);
            }
        }
        ix++;
        cls.end = ix;
    };
    const parseGroup = (parent) => {
        const [text, lookbehind, lookaround, name] = /^\((?:\?(?:(<?)([=!])|<([^>]*)>|[^:]*:))?/.exec(pattern.slice(ix));
        let type = 'Group';
        if (lookaround !== undefined) {
            type = 'Assertion';
        } else if (text === '(' || name !== undefined) {
            type = 'CapturingGroup';
        }
        const group = {
            type, 'start': ix, 'end': 0, parent, 'name': name === undefined ? null : decodeGroupName(name),
            'lookbehind': lookbehind === '<', 'negate': lookaround === '!'
        };
        if (type === 'CapturingGroup') {
            result.groups.push(group);
        }
        ix += text.length;
        parseAlternatives(group);
        group.end = ix;
    };
    const parseAlternatives = (node) => {
        do {
            const alternative = {'type': 'Alternative', 'parent': node};
            while (ix < pattern.length && pattern[ix] !== '|' && pattern[ix] !== ')') {
                if (pattern[ix] === '\\') {
                    parseEscape(null, alternative);
                } else if (pattern[ix] === '[') {
                    parseClass();
                } else if (pattern[ix] === '(') {
                    parseGroup(alternative);
                } else {
                    parseChar(null);
                }
            }
        } while (pattern[ix++] === '|');
    };
    parseAlternatives({'type': 'Pattern', 'parent': null});
    return result;
}


//
// Rules
//

/**
 * The simple-esm-lint rules - objects with "name", "description", and "create" (function returning a handlers object)
 *
 * @type {Object[]}
 */
export const rules = [];
function rule(name, description, create) {
    rules.push({name, description, create});
}


// Group the static or non-static getters and setters of object literal properties or class elements by key
// - returns an array of {get, set} element index arrays
function groupAccessors(context, nodes, isStatic) {
    const accessors = new Map();
    for (let index = 0; index < nodes.length; index++) {
        const node = nodes[index];
        if ((node.kind === 'get' || node.kind === 'set') && Boolean(node.static) === isStatic) {
            // The key is the static name, or the key's tokens (its syntax and its text without comments and whitespace)
            const name = node.key.type === 'PrivateIdentifier' ? null : getStaticName(node);
            let key = `name:${name}`;
            if (name === null) {
                let text = context.getText(node.key);
                for (const comment of context.comments.filter((cmt) => isInside(cmt, node.key)).reverse()) {
                    text = text.slice(0, comment.start - node.key.start) + text.slice(comment.end - node.key.start);
                }
                key = `key:${getNodeKey(node.key)}:${text.replace(/\s+/g, '')}`;
            }
            if (!accessors.has(key)) {
                accessors.set(key, {'get': [], 'set': []});
            }
            accessors.get(key)[node.kind].push(index);
        }
    }
    return [...accessors.values()];
}


rule('accessor-pairs', 'Enforce getter and setter pairs in objects and classes', (context) => {
    // Report the setters without a getter of an object literal or class body element list
    const checkList = (nodes, isStatic, messagePrefix) => {
        for (const accessor of groupAccessors(context, nodes, isStatic)) {
            if (accessor.get.length === 0) {
                for (const index of accessor.set) {
                    const setter = nodes[index].value;
                    context.report(functionHead(context, setter), `${messagePrefix}${functionName(setter)}.`);
                }
            }
        }
    };

    // Is an object expression a property descriptor (e.g. "Object.defineProperty(obj, 'name', {...})")?
    const isArgument = (node, objectName, methodName, index) => {
        const call = node.parent;
        return call.type === 'CallExpression' && call.arguments[index] === node &&
            isGlobalMember(context, skipChain(call.callee), [objectName], methodName);
    };
    const isPropertyDescriptor = (node) => {
        if (isArgument(node, 'Object', 'defineProperty', 2) || isArgument(node, 'Reflect', 'defineProperty', 2)) {
            return true;
        }
        const {parent} = node;
        return parent.type === 'Property' && parent.value === node &&
            (isArgument(parent.parent, 'Object', 'create', 1) || isArgument(parent.parent, 'Object', 'defineProperties', 1));
    };

    return {
        'ObjectExpression': (node) => {
            checkList(node.properties, false, 'Getter is not present for ');
            if (isPropertyDescriptor(node)) {
                const names = new Set(node.properties.map((prop) => (prop.kind === 'init' && !prop.computed ? prop.key.name : null)));
                if (names.has('set') && !names.has('get')) {
                    context.report(node, 'Getter is not present in property descriptor.');
                }
            }
        },
        'ClassBody': (node) => {
            checkList(node.body, false, 'Getter is not present for class ');
            checkList(node.body, true, 'Getter is not present for class ');
        }
    };
});


rule('array-callback-return', 'Require return values in array method callbacks', (context) => {
    const rMethod = /^(?:every|filter|find(?:Last)?(?:Index)?|flatMap|map|reduce(?:Right)?|some|sort|toSorted)$/;

    // Get the array method name of a callback function (or null)
    const getMethodName = (fn) => {
        let node = fn;
        for (;;) {
            const {parent} = node;
            switch (parent.type) {
            case 'LogicalExpression':
            case 'ConditionalExpression':
            case 'ChainExpression':
                node = parent;
                break;
            case 'ReturnStatement': {
                // The return value of an IIFE
                let func = parent.parent;
                while (!isFunction(func)) {
                    func = func.parent;
                }
                if (func.parent.type !== 'CallExpression' || func.parent.callee !== func) {
                    return null;
                }
                node = func.parent;
                break;
            }
            case 'CallExpression': {
                const callee = skipChain(parent.callee);
                const name = callee.type === 'MemberExpression' ? getStaticName(callee) ?? '' : '';
                const objectName = callee.type === 'MemberExpression' && callee.object.type === 'Identifier' ? callee.object.name : '';
                if (!fn.async && name === 'from' && objectName.endsWith('Array') && parent.arguments[1] === node) {
                    return 'Array.from';
                }
                if (!fn.async && rMethod.test(name) && parent.arguments[0] === node) {
                    return `Array.prototype.${name}`;
                }
                return name === 'fromAsync' && objectName === 'Array' && parent.arguments[1] === node ? 'Array.fromAsync' : null;
            }
            default:
                return null;
            }
        }
    };

    const check = (fn) => {
        const method = fn.generator ? null : getMethodName(fn);
        if (method !== null) {
            const fnName = functionName(fn);
            checkReturnValues(
                context, fn, `${method}() expects a return value from ${fnName}.`,
                `${method}() expects a value to be returned at the end of ${fnName}.`
            );
        }
    };
    return {'FunctionExpression': check, 'ArrowFunctionExpression': check};
});


rule('arrow-body-style', 'Require braces around arrow function bodies', (context) => {
    const rSpaceAndComments = /(?:\s|\/\*[^]*?\*\/|\/\/.*)*/y;
    return {
        'ArrowFunctionExpression': (node) => {
            const {body} = node;
            if (body.type !== 'BlockStatement' || body.body.length !== 1 || body.body[0].type !== 'ReturnStatement') {
                return;
            }

            // Is the first token of the returned value an opening brace?
            const [ret] = body.body;
            rSpaceAndComments.lastIndex = ret.start + 'return'.length;
            rSpaceAndComments.exec(context.source);
            if (ret.argument !== null && context.source[rSpaceAndComments.lastIndex] === '{') {
                context.report(body, 'Unexpected block statement surrounding arrow body; parenthesize the returned value and ' +
                    'move it immediately after the `=>`.');
            } else {
                context.report(body, 'Unexpected block statement surrounding arrow body; move the returned value immediately after ' +
                    'the `=>`.');
            }
        }
    };
});


// Does a name contain an underscore (ignoring leading and trailing underscores) and isn't an all-uppercase constant name?
function isUnderscored(name) {
    const nameBody = name.replace(/^_+|_+$/g, '');
    return nameBody.includes('_') && nameBody !== nameBody.toUpperCase();
}


rule('camelcase', 'Enforce camelcase naming convention', (context) => {
    // Report an identifier once (shorthand properties have separate key and value nodes at the same position)
    const reported = new Set();
    const report = (node) => {
        if (!reported.has(node.start)) {
            reported.add(node.start);
            context.report(node, node.type === 'PrivateIdentifier'
                ? `#${node.name} is not in camel case.` : `Identifier '${node.name}' is not in camel case.`);
        }
    };
    const checkName = (node) => {
        if (isUnderscored(node.name)) {
            report(node);
        }
    };

    // Report a variable reference, except call arguments/callees and default values
    const reportReference = (ident) => {
        const {parent} = ident;
        if (parent.type !== 'CallExpression' && parent.type !== 'NewExpression' &&
            (parent.type !== 'AssignmentPattern' || parent.right !== ident)) {
            report(ident);
        }
    };

    // Is a member expression an assignment target?
    const isAssignmentTarget = (node) => {
        const {parent} = node;
        switch (parent.type) {
        case 'AssignmentExpression':
        case 'AssignmentPattern':
            return parent.left === node;
        case 'Property':
            return parent.parent.type === 'ObjectPattern' && parent.value === node;
        default:
            return parent.type === 'ArrayPattern' || parent.type === 'RestElement';
        }
    };

    const checkLabel = (node) => {
        if (node.label !== null) {
            checkName(node.label);
        }
    };
    const checkClassMember = (node) => {
        if (node.key.type === 'PrivateIdentifier' || (node.key.type === 'Identifier' && !node.computed)) {
            checkName(node.key);
        }
    };
    return {
        'Program:exit': () => {
            // Declared variables (declarations and non-initializer references)
            for (const variable of context.scopeManager.variables) {
                if (isUnderscored(variable.name)) {
                    report(variable.defs[0].name);
                    for (const ref of variable.references) {
                        if (!ref.init) {
                            reportReference(ref.identifier);
                        }
                    }
                }
            }

            // Global variable references
            for (const ref of context.scopeManager.references) {
                if (isGlobalRef(context, ref.identifier) && isUnderscored(ref.identifier.name)) {
                    reportReference(ref.identifier);
                }
            }
        },
        'Property': (node) => {
            if (node.parent.type === 'ObjectExpression' && !node.computed && node.key.type === 'Identifier') {
                checkName(node.key);
            }
        },
        'MethodDefinition': checkClassMember,
        'PropertyDefinition': checkClassMember,
        'MemberExpression': (node) => {
            if (!node.computed && node.property.type === 'Identifier' && isAssignmentTarget(node)) {
                checkName(node.property);
            }
        },
        'ExportSpecifier': (node) => {
            if (node.exported.type === 'Identifier') {
                checkName(node.exported);
            }
        },
        'ExportAllDeclaration': (node) => {
            if (node.exported?.type === 'Identifier') {
                checkName(node.exported);
            }
        },
        'LabeledStatement': checkLabel,
        'BreakStatement': checkLabel,
        'ContinueStatement': checkLabel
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
        // A nested class has its own "this", except in its "extends" expression and its computed keys
        if (node.type === 'ClassExpression') {
            return (node.superClass !== null && keyUsesThis(node.superClass)) ||
                node.body.body.some((member) => member.type !== 'StaticBlock' && member.computed && keyUsesThis(member.key));
        }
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
        // ES5 constructors (capitalized function names) and class constructors may return a value or nothing
        const isConstructor = (fn.id !== null && fn.id.name[0] !== fn.id.name[0].toLocaleLowerCase()) ||
            (fn.parent.type === 'MethodDefinition' && fn.parent.kind === 'constructor');
        if (expectValue && !isConstructor && canReachEnd(fn)) {
            // Report the function's name, or else its first token ("function", "async", or an accessor's "(")
            let loc = fn.id;
            if (fn.type === 'ArrowFunctionExpression') {
                loc = arrowToken(context, fn);
            } else if (fn.parent.type === 'MethodDefinition' || (fn.parent.type === 'Property' && fn.parent.method)) {
                loc = fn.parent.key;
            } else if (loc === null) {
                loc = {'start': fn.start, 'end': fn.start + /^(?:\w+|.)/.exec(context.source.slice(fn.start, fn.start + 8))[0].length};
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


rule('constructor-super', "Require 'super()' calls in constructors of derived classes", (context) => {
    // Could a class heritage expression be a constructor?
    const isPossibleConstructor = (node) => {
        switch (node.type) {
        case 'ClassExpression':
        case 'FunctionExpression':
        case 'ThisExpression':
        case 'MemberExpression':
        case 'CallExpression':
        case 'NewExpression':
        case 'ChainExpression':
        case 'YieldExpression':
        case 'TaggedTemplateExpression':
        case 'MetaProperty':
            return true;
        case 'Identifier':
            return node.name !== 'undefined';
        case 'AssignmentExpression':
            if (node.operator === '=' || node.operator === '&&=') {
                return isPossibleConstructor(node.right);
            }
            return (node.operator === '||=' || node.operator === '??=') &&
                (isPossibleConstructor(node.left) || isPossibleConstructor(node.right));
        case 'LogicalExpression':
            return (node.operator !== '&&' && isPossibleConstructor(node.left)) || isPossibleConstructor(node.right);
        case 'ConditionalExpression':
            return isPossibleConstructor(node.alternate) || isPossibleConstructor(node.consequent);
        case 'SequenceExpression':
            return isPossibleConstructor(node.expressions.at(-1));
        default:
            return false;
        }
    };

    return {
        'MethodDefinition': (node) => {
            const {superClass} = node.parent.parent;
            if (node.kind !== 'constructor' || superClass === null) {
                return;
            }
            const result = analyzeConstructor(node.value, () => null);
            if (result.superCalls.length === 0 && !result.returnsValue) {
                context.report(node.key, "Expected to call 'super()'.");
            } else if (result.missing) {
                context.report(node.key, "Lacked a call of 'super()' in some code paths.");
            }
            const isConstructor = isPossibleConstructor(superClass);
            for (const superCall of result.superCalls) {
                if (result.duplicates.has(superCall)) {
                    context.report(superCall, "Unexpected duplicate 'super()'.");
                } else if (!isConstructor) {
                    context.report(superCall, "Unexpected 'super()' because 'super' is not a constructor.");
                }
            }
        }
    };
});


rule('curly', 'Enforce consistent brace style for all control statements', (context) => {
    const check = (body, name, condition = ' condition') => {
        if (body.type !== 'BlockStatement') {
            context.report(body, `Expected { after '${name}'${condition}.`);
        }
    };
    return {
        'IfStatement': (node) => {
            check(node.consequent, 'if');
            if (node.alternate !== null && node.alternate.type !== 'IfStatement') {
                check(node.alternate, 'else', '');
            }
        },
        'WhileStatement': (node) => check(node.body, 'while'),
        'DoWhileStatement': (node) => check(node.body, 'do', ''),
        'ForStatement': (node) => check(node.body, 'for'),
        'ForInStatement': (node) => check(node.body, 'for-in', ''),
        'ForOfStatement': (node) => check(node.body, 'for-of', '')
    };
});


rule('default-case-last', 'Enforce `default` clauses in `switch` statements to be last', (context) => ({
    'SwitchStatement': (node) => {
        const defaultCase = node.cases.find((switchCase) => switchCase.test === null);
        if (defaultCase !== undefined && defaultCase !== node.cases.at(-1)) {
            context.report(defaultCase, 'Default clause should be the last clause.');
        }
    }
}));


rule('default-param-last', 'Enforce default parameters to be last', (context) => {
    const check = (fn) => {
        const lastRequired = fn.params.findLastIndex((param) => param.type !== 'AssignmentPattern' && param.type !== 'RestElement');
        for (const param of fn.params.slice(0, lastRequired + 1)) {
            if (param.type === 'AssignmentPattern') {
                context.report(param, 'Default parameters should be last.');
            }
        }
    };
    return handleTypes(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'], check);
});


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
            const start = findToken(context, node.operator, node.left.end);
            context.report({start, 'end': start + 2}, `Expected '${node.operator}=' and instead saw '${node.operator}'.`);
        }
    }
}));


rule('for-direction', "Enforce a 'for' loop update clause that moves the counter in the right direction", (context) => {
    // The expressions of the update clause that change the counter (e.g. "ix++, jx--")
    const getUpdates = (update, name) => {
        if (update.type === 'SequenceExpression') {
            return update.expressions.flatMap((expr) => getUpdates(expr, name));
        }
        const target = update.type === 'UpdateExpression' ? update.argument : (update.type === 'AssignmentExpression' ? update.left : null);
        return target !== null && target.type === 'Identifier' && target.name === name ? [update] : [];
    };
    // Get the amount that the update clause adds to a counter - zero if it doesn't change the counter, NaN if unknown
    const getAmount = (updateClause, name) => {
        const updates = getUpdates(updateClause, name);
        if (updates.length !== 1) {
            return updates.length === 0 ? 0 : NaN;
        }
        const [update] = updates;
        if (update.type === 'UpdateExpression') {
            return update.operator === '++' ? 1 : -1;
        }
        if (update.operator === '+=' || update.operator === '-=') {
            const amount = getStaticValue(context, update.right);
            const value = amount !== null && ['bigint', 'boolean', 'number'].includes(typeof amount.value) ? Number(amount.value) : NaN;
            return update.operator === '+=' ? value : -value;
        }
        return NaN;
    };
    return {
        'ForStatement': (node) => {
            const {test, update} = node;
            if (test === null || update === null || test.type !== 'BinaryExpression') {
                return;
            }
            let wrongDirection;
            if (test.operator === '<' || test.operator === '<=') {
                wrongDirection = -1;
            } else if (test.operator === '>' || test.operator === '>=') {
                wrongDirection = 1;
            } else {
                return;
            }

            // The counter may be on either side of the test (e.g. "ix < 10" or "10 > ix") - if both sides are counters, the
            // difference between them must change in the right direction (e.g. "lo < hi; lo += 2, hi++")
            const leftAmount = test.left.type === 'Identifier' ? getAmount(update, test.left.name) : 0;
            const rightAmount = test.right.type === 'Identifier' ? getAmount(update, test.right.name) : 0;
            const wrongAmount = (leftAmount - rightAmount) * wrongDirection;
            if (wrongAmount > 0 || (wrongAmount === 0 && leftAmount !== 0)) {
                context.report(node, 'The update clause in this loop moves the variable in the wrong direction.');
            }
        }
    };
});


// The ES5 reserved words
const reservedWords = new Set([
    'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'default', 'delete', 'do', 'else', 'enum', 'export',
    'extends', 'false', 'finally', 'for', 'function', 'if', 'import', 'in', 'instanceof', 'new', 'null', 'return', 'super',
    'switch', 'this', 'throw', 'true', 'try', 'typeof', 'var', 'void', 'while', 'with', 'yield'
]);


rule('func-name-matching', 'Require function names to match the name of the variable or property to which they are assigned', (context) => {
    // Is a name a valid identifier (not a reserved word)? ES5 identifiers are BMP letters (and may be "yield").
    const rIdentifierES5 = /^(?![^]*[\u{10000}-\u{10ffff}])[\p{L}\p{Nl}$_][\p{L}\p{Nl}\p{Mn}\p{Mc}\p{Nd}\p{Pc}$\u200c\u200d]*$/u;
    const rIdentifierES6 = /^[\p{ID_Start}$_][\p{ID_Continue}$\u200c\u200d]*$/u;
    const isIdentifier = (name, isES5 = false) => (isES5 ? rIdentifierES5 : rIdentifierES6).test(name) &&
        (!reservedWords.has(name) || (isES5 && name === 'yield'));
    const isNamedFunction = (node) => node.type === 'FunctionExpression' && node.id !== null;
    return {
        'VariableDeclarator': (node) => {
            const {id, init} = node;
            if (init !== null && isNamedFunction(init) && id.type === 'Identifier' && id.name !== init.id.name) {
                context.report(node, `Function name \`${init.id.name}\` should match variable name \`${id.name}\`.`);
            }
        },
        'AssignmentExpression': (node) => {
            const {left, right} = node;
            if (!isNamedFunction(right) || (left.type !== 'Identifier' && left.type !== 'MemberExpression') ||
                (left.computed && left.property.type !== 'Literal')) {
                return;
            }

            // Module exports assignments are ignored (e.g. "module.exports = function name() {}")
            const isProp = left.type === 'MemberExpression';
            const name = isProp ? getStaticName(left) : left.name;
            if (isProp && left.object.type === 'Identifier' && left.object.name === 'module' && name === 'exports') {
                return;
            }
            if (name !== null && isIdentifier(name, true) && name !== right.id.name) {
                const kind = isProp ? 'property' : 'variable';
                context.report(node, `Function name \`${right.id.name}\` should match ${kind} name \`${name}\`.`);
            }
        },
        ...handleTypes(['Property', 'PropertyDefinition'], (node) => {
            const {key, value} = node;
            if (value === null || !isNamedFunction(value)) {
                return;
            }
            let name = null;
            if (key.type === 'Identifier' && !node.computed) {
                ({name} = key);
            } else if (key.type === 'Literal' && typeof key.value === 'string' && isIdentifier(key.value)) {
                name = key.value;
            }
            if (name !== null && name !== value.id.name) {
                context.report(node, `Function name \`${value.id.name}\` should match property name \`${name}\`.`);
            }
        })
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
    const checkGetter = (fn) => {
        if (isFunction(fn)) {
            const name = functionName(fn);
            checkReturnValues(context, fn, `Expected to return a value in ${name}.`, `Expected ${name} to always return a value.`);
        }
    };
    const checkAccessor = (node) => {
        if (node.kind === 'get') {
            checkGetter(node.value);
        }
    };
    const checkDescriptor = (descriptor) => {
        if (descriptor?.type !== 'ObjectExpression') {
            return;
        }
        for (const prop of descriptor.properties) {
            if (prop.type === 'Property' && getStaticName(prop) === 'get' && prop.kind === 'init') {
                checkGetter(prop.value);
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


rule('grouped-accessor-pairs', 'Require grouped accessor pairs in object literals and classes', (context) => {
    // Report the non-adjacent getter/setter pairs of an object literal or class body element list
    const checkList = (nodes, isStatic) => {
        for (const {'get': getters, 'set': setters} of groupAccessors(context, nodes, isStatic)) {
            if (getters.length === 1 && setters.length === 1 && Math.abs(getters[0] - setters[0]) > 1) {
                const former = nodes[Math.min(getters[0], setters[0])].value;
                const latter = nodes[Math.max(getters[0], setters[0])].value;
                context.report(
                    functionHead(context, latter), `Accessor pair ${functionName(former)} and ${functionName(latter)} should be grouped.`
                );
            }
        }
    };
    return {
        'ObjectExpression': (node) => {
            checkList(node.properties, false);
        },
        'ClassBody': (node) => {
            checkList(node.body, false);
            checkList(node.body, true);
        }
    };
});


// Is a name shorter than two graphemes (user-perceived characters)?
function isShortName(name) {
    // Fast path - two leading ASCII characters are two graphemes
    if (name.length >= 2 && name.charCodeAt(0) < 0x80 && name.charCodeAt(1) < 0x80) {
        return false;
    }
    return (/^[\w$]*$/.test(name) ? name.length : [...new Intl.Segmenter('en-US').segment(name)].length) < 2;
}


rule('id-length', 'Enforce minimum and maximum identifier lengths', (context) => {
    // Is an identifier a reportable name (a declaration, property name, or assignment target)?
    const isReportable = (node) => {
        const {parent} = node;
        switch (parent.type) {
        case 'MemberExpression': {
            const target = parent.parent;
            return !parent.computed && ((target.type === 'AssignmentExpression' && target.left === parent) ||
                (target.type === 'Property' && target.value === parent && target.parent.type === 'ObjectPattern' &&
                    target.parent.parent.left === target.parent));
        }
        case 'AssignmentPattern':
            return parent.left === node;
        case 'VariableDeclarator':
            return parent.id === node;
        case 'Property':
            if (parent.parent.type === 'ObjectPattern') {
                return parent.value.name === parent.key.name ? parent.key === node : parent.value === node;
            }
            return !parent.computed && parent.key.name === node.name;
        case 'ImportSpecifier':
            return parent.local === node && (parent.imported.name ?? parent.imported.value) !== node.name;
        case 'ImportDefaultSpecifier':
        case 'ImportNamespaceSpecifier':
        case 'RestElement':
        case 'FunctionExpression':
        case 'ArrowFunctionExpression':
        case 'ClassDeclaration':
        case 'FunctionDeclaration':
        case 'MethodDefinition':
        case 'PropertyDefinition':
        case 'CatchClause':
        case 'ArrayPattern':
            return true;
        default:
            return false;
        }
    };

    // Report an identifier once (shorthand properties have separate key and value nodes at the same position)
    const reported = new Set();
    const check = (node) => {
        if (isShortName(node.name) && !reported.has(node.start) && isReportable(node)) {
            reported.add(node.start);
            const name = node.type === 'PrivateIdentifier' ? `#${node.name}` : node.name;
            context.report(node, `Identifier name '${name}' is too short (< 2).`);
        }
    };
    return {
        'Identifier': check,
        'PrivateIdentifier': check
    };
});


rule('logical-assignment-operators', 'Require or disallow logical assignment operator shorthand', (context) => ({
    'AssignmentExpression': (node) => {
        const {right} = node;
        if (node.operator !== '=' || right.type !== 'LogicalExpression') {
            return;
        }

        // Find the leftmost operand of the logical expression chain (e.g. "a" in "a || b || c")
        let {left} = right;
        while (left.type === 'LogicalExpression' && left.operator === right.operator && !left.parenthesized) {
            ({left} = left);
        }
        if (isSameReference(node.left, left)) {
            context.report(node, `Assignment (=) can be replaced with operator assignment (${right.operator}=).`);
        }
    },
    'LogicalExpression': (node) => {
        const {left, right} = node;
        if (right.type === 'AssignmentExpression' && right.operator === '=' &&
            ((left.type === 'Identifier' && left.name !== 'undefined') || left.type === 'MemberExpression') &&
            isSameReference(left, right.left)) {
            context.report(node, `Logical expression can be replaced with an assignment (${node.operator}=).`);
        }
    }
}));


rule('max-len', 'Enforce a maximum line length (140 by default)', (context) => ({
    'Program': () => {
        const {source, lineStarts, maxLen} = context;
        // A tab is at most 4 columns
        const maxChars = source.includes('\t') ? Math.floor(maxLen / 4) : maxLen;
        lineStarts.forEach((lineStart, ix) => {
            // Fast check using the length including the line terminator
            const lineEnd = ix + 1 < lineStarts.length ? lineStarts[ix + 1] : source.length;
            if (lineEnd - lineStart <= maxChars) {
                return;
            }
            const line = source.slice(lineStart, lineEnd).replace(/(?:\r\n|[\r\n\u2028\u2029])$/, '');

            // A tab adds at most three columns
            let tabCount = 0;
            for (let ixTab = line.indexOf('\t'); ixTab !== -1; ixTab = line.indexOf('\t', ixTab + 1)) {
                tabCount++;
            }
            if (line.length + 3 * tabCount <= maxLen) {
                return;
            }
            // The length in code points, with tabs expanded
            let length = 0;
            for (const ch of line) {
                length += ch === '\t' ? 4 - (length % 4) : 1;
            }
            if (length > maxLen) {
                const message = `This line has a length of ${length}. Maximum allowed is ${maxLen}.`;
                context.report({'start': lineStart, 'end': lineStart + line.length}, message);
            }
        });
    }
}));


// The capitalized built-in functions that may be called without 'new'
const capsAllowed = new Set([
    'Array', 'Boolean', 'Date', 'Error', 'Function', 'Number', 'Object', 'RegExp', 'String', 'Symbol', 'BigInt'
]);


rule('new-cap', 'Require constructor names to begin with a capital letter', (context) => {
    const isBuiltin = (node, name) => (
        node.type === 'Identifier' && node.name === name && context.getReference(node).resolved?.builtin === true
    );

    // Is a node a reference to a global built-in (e.g. "Date", "globalThis.Date")?
    const isGlobalBuiltin = (node, name) => {
        const expr = skipChain(node);
        if (expr.type === 'MemberExpression') {
            return getStaticName(expr) === name &&
                ['global', 'globalThis', 'self', 'window'].some((global) => isBuiltin(expr.object, global));
        }
        return isBuiltin(expr, name);
    };

    // Get a call's callee name and report location (or null)
    const getCallee = (node) => {
        const callee = skipChain(node.callee);
        if (callee.type === 'Identifier') {
            return [callee.name, callee];
        }
        const name = callee.type === 'MemberExpression' ? getStaticName(callee) : null;
        return name ? [name, callee.property] : null;
    };

    // Get the capitalization of a name's first character ("upper", "lower", or "non-alpha")
    const getCap = (name) => {
        const first = String.fromCodePoint(name.codePointAt(0));
        const lower = first.toLowerCase();
        if (lower === first.toUpperCase()) {
            return 'non-alpha';
        }
        return first === lower ? 'lower' : 'upper';
    };

    return {
        'NewExpression': (node) => {
            const callee = getCallee(node);
            if (callee !== null && getCap(callee[0]) === 'lower') {
                context.report(callee[1], 'A constructor name should not start with a lowercase letter.');
            }
        },
        'CallExpression': (node) => {
            const callee = getCallee(node);
            if (callee === null || getCap(callee[0]) !== 'upper') {
                return;
            }
            const [name, loc] = callee;
            const calleeExpr = skipChain(node.callee);
            if ((name === 'UTC' && calleeExpr.type === 'MemberExpression' && isGlobalBuiltin(calleeExpr.object, 'Date')) ||
                (capsAllowed.has(name) && isGlobalBuiltin(calleeExpr, name))) {
                return;
            }
            context.report(loc, 'A function with a name starting with an uppercase letter should only be used as a constructor.');
        }
    };
});


rule('no-array-constructor', 'Disallow `Array` constructors', (context) => {
    const check = (node) => {
        const args = node.arguments;
        if (isGlobalRef(context, node.callee, 'Array') && (args.length !== 1 || args[0].type === 'SpreadElement')) {
            context.report(node, 'The array literal notation [] is preferable.');
        }
    };
    return {'CallExpression': check, 'NewExpression': check};
});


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


rule('no-class-assign', 'Disallow reassigning class members', (context) => ({
    'Program:exit': () => {
        for (const variable of context.scopeManager.variables) {
            if (variable.defs[0].type === 'ClassName') {
                reportWrites(context, variable, `'${variable.name}' is a class.`);
            }
        }
    }
}));


rule('no-class-call', "Disallow calling a class without 'new'", (context) => ({
    'CallExpression': (node) => {
        const callee = skipChain(node.callee);
        const variable = callee.type === 'Identifier' ? context.getReference(callee).resolved : null;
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


// The node types whose "test" is a boolean context
const testTypes = new Set(['IfStatement', 'DoWhileStatement', 'WhileStatement', 'ConditionalExpression', 'ForStatement']);


rule('no-cond-assign', 'Disallow assignment operators in conditional expressions (unless parenthesized)', (context) => {
    const check = (node) => {
        const {test} = node;
        const required = node.type === 'ConditionalExpression' ? 2 : 1;
        if (test !== null && test.type === 'AssignmentExpression' && (test.parenthesized ?? 0) < required) {
            context.report(test, 'Expected a conditional expression and instead saw an assignment.');
        }
    };
    return handleTypes(testTypes, check);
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


// The constant variable declaration kinds
const constantKinds = new Set(['const', 'using', 'await using']);


rule('no-const-assign', 'Disallow reassigning const variables', (context) => ({
    'Program:exit': () => {
        for (const variable of context.scopeManager.variables) {
            if (variable.defs.some((def) => def.type === 'Variable' && constantKinds.has(def.kind))) {
                reportWrites(context, variable, `'${variable.name}' is constant.`);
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
        const {left, right, operator} = node;
        if (!equalityOperators.has(operator)) {
            return;
        }

        // Get the operand that compares constantly with the other (null/undefined or boolean) operand
        const isLoose = operator === '==' || operator === '!=';
        const hasConstantBooleanComparison = isLoose ? hasConstantLooseBooleanComparison : hasConstantStrictBooleanComparison;
        const getConstantOperand = (operand, other) => (
            (isNullOrUndefined(context, other) && hasConstantNullishness(context, operand, false)) ||
            (isStaticBoolean(context, other) && hasConstantBooleanComparison(context, operand))
        );
        const message = (otherSide) => (
            `Unexpected constant binary expression. Compares constantly with the ${otherSide}-hand side of the \`${operator}\`.`
        );
        if (getConstantOperand(right, left)) {
            context.report(right, message('left'));
        } else if (getConstantOperand(left, right)) {
            context.report(left, message('right'));
        } else if (isLoose) {
            if (isAlwaysNew(context, left) && isAlwaysNew(context, right)) {
                context.report(left, 'Unexpected comparison of two newly constructed objects. These two values can never be equal.');
            }
        } else if (isAlwaysNew(context, left) || isAlwaysNew(context, right)) {
            context.report(
                isAlwaysNew(context, left) ? left : right,
                'Unexpected comparison to newly constructed object. These two values can never be equal.'
            );
        }
    }
}));


rule('no-constant-condition', 'Disallow constant expressions in conditions', (context) => {
    const check = (node) => {
        if (isConstant(context, node.test, true)) {
            context.report(node.test, 'Unexpected constant condition.');
        }
    };

    // Constant loop conditions are reported on loop exit, unless the loop yields (generator loops)
    const loopSets = [];
    let loops = new Set();
    const enterLoop = (node) => {
        if (node.test !== null && !(node.type === 'WhileStatement' && node.test.type === 'Literal' && node.test.value === true) &&
            isConstant(context, node.test, true)) {
            loops.add(node);
        }
    };
    const exitLoop = (node) => {
        if (loops.delete(node)) {
            context.report(node.test, 'Unexpected constant condition.');
        }
    };
    const enterFunction = () => {
        loopSets.push(loops);
        loops = new Set();
    };
    const exitFunction = () => {
        loops = loopSets.pop();
    };
    return {
        'IfStatement': check,
        'ConditionalExpression': check,
        ...handleTypes(['WhileStatement', 'DoWhileStatement', 'ForStatement'], enterLoop),
        ...handleTypes(['WhileStatement:exit', 'DoWhileStatement:exit', 'ForStatement:exit'], exitLoop),
        ...handleTypes(['FunctionDeclaration', 'FunctionExpression'], enterFunction),
        ...handleTypes(['FunctionDeclaration:exit', 'FunctionExpression:exit'], exitFunction),
        'YieldExpression': () => {
            loops.clear();
        }
    };
});


rule('no-constructor-return', 'Disallow returning value from constructor', (context) => ({
    'ReturnStatement': (node) => {
        let fn = node.parent;
        while (!isFunction(fn)) {
            fn = fn.parent;
        }
        if (node.argument !== null && fn.parent.type === 'MethodDefinition' && fn.parent.kind === 'constructor') {
            context.report(node, 'Unexpected return statement in constructor.');
        }
    }
}));


rule('no-control-regex', 'Disallow control characters in regular expressions', (context) => {
    const getRegExp = (node) => {
        const {parent} = node;
        if (typeof node.value !== 'string' || (parent.type !== 'CallExpression' && parent.type !== 'NewExpression') ||
            parent.arguments[0] !== node || !isGlobalRef(context, parent.callee, 'RegExp')) {
            return node.regex ?? null;
        }
        const [, flags] = parent.arguments;
        return {'pattern': node.value, 'flags': flags?.type === 'Literal' && typeof flags.value === 'string' ? flags.value : ''};
    };
    return {
        'Literal': (node) => {
            const regex = getRegExp(node);
            const parsed = regex === null ? null : parseRegExp(regex.pattern, regex.flags);
            if (parsed === null) {
                return;
            }
            const controls = parsed.characters.filter(({start, value}) => value <= 0x1f &&
                (regex.pattern[start] !== '\\' || 'xu'.includes(regex.pattern[start + 1])));
            if (controls.length !== 0) {
                const names = controls.map(({value}) => `\\x${value.toString(16).padStart(2, '0')}`);
                context.report(node, `Unexpected control character(s) in regular expression: ${names.join(', ')}.`);
            }
        }
    };
});


rule('no-debugger', "Disallow the use of 'debugger'", (context) => ({
    'DebuggerStatement': (node) => {
        context.report(node, "Unexpected 'debugger' statement.");
    }
}));


rule('no-div-regex', 'Disallow equal signs explicitly at the beginning of regular expressions', (context) => ({
    'Literal': (node) => {
        if (node.regex !== undefined && node.regex.pattern.startsWith('=')) {
            context.report(node, "A regular expression literal can be confused with '/='.");
        }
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
        node.type === 'LogicalExpression' && node.operator === operator
            ? [...splitBy(node.left, operator), ...splitBy(node.right, operator)] : [node]
    );
    // Conditions are compared by their syntax, ignoring whitespace, comments, and parentheses
    const keys = new Map();
    const key = (node) => {
        if (!keys.has(node)) {
            keys.set(node, getNodeKey(node));
        }
        return keys.get(node);
    };
    const isSubset = (setA, setB) => setA.every((itemA) => setB.some((itemB) => key(itemA) === key(itemB)));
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
    // Map of module name to the array of its imports' kinds ("named" or "namespace" imports can't be merged)
    const seen = new Map();
    return {
        'ImportDeclaration': (node) => {
            const source = node.source.value.trim();
            if (source === '') {
                return;
            }
            const specifier = node.specifiers.find((spec) => spec.type !== 'ImportDefaultSpecifier');
            const kind = specifier === undefined ? null : specifier.type;
            const kinds = seen.get(source) ?? [];
            if (kinds.some((prevKind) => prevKind === null || kind === null || prevKind === kind)) {
                context.report(node, `'${source}' import is duplicated.`);
            }
            kinds.push(kind);
            seen.set(source, kinds);
        }
    };
});


rule('no-else-return', 'Disallow `else` blocks after `return` statements in `if` statements', (context) => {
    const endsWithReturn = (node) => (node.type === 'BlockStatement' ? node.body.at(-1)?.type : node.type) === 'ReturnStatement';
    const isReturnOrIf = (node) => node.type === 'ReturnStatement' ||
        (node.type === 'IfStatement' && node.alternate !== null && endsWithReturn(node.alternate) && endsWithReturn(node.consequent));
    const alwaysReturns = (node) => (node.type === 'BlockStatement' ? node.body.some(isReturnOrIf) : isReturnOrIf(node));
    return {
        'IfStatement': (node) => {
            // Check the final "else" of an if-else-if chain whose branches all return
            if (!statementListTypes.includes(node.parent.type)) {
                return;
            }
            let current = node;
            const consequents = [];
            for (; current.type === 'IfStatement'; current = current.alternate) {
                if (current.alternate === null) {
                    return;
                }
                consequents.push(current.consequent);
            }
            if (consequents.every(alwaysReturns)) {
                context.report(current, "Unnecessary 'else' after 'return'.");
            }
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
            const body = {'start': findToken(context, '{', node.discriminant.end), 'end': node.end};
            if (node.cases.length === 0 && !hasComment(body)) {
                context.report(body, 'Empty switch statement.');
            }
        }
    };
});


rule('no-empty-character-class', 'Disallow empty character classes in regular expressions', (context) => ({
    'Literal': (node) => {
        if (node.regex === undefined) {
            return;
        }
        const {pattern, flags} = node.regex;
        const isSets = flags.includes('v');

        // Report each empty (non-negated) class - classes nest with the "v" flag
        let depth = 0;
        for (let ix = 0; ix < pattern.length; ix++) {
            const ch = pattern[ix];
            if (ch === '\\') {
                ix++;
            } else if (ch === '[' && (depth === 0 || isSets)) {
                if (pattern[ix + 1] === ']') {
                    context.report(node, 'Empty class.');
                    ix++;
                } else {
                    depth++;
                    if (pattern[ix + 1] === '^') {
                        ix++;
                    }
                }
            } else if (ch === ']' && depth !== 0) {
                depth--;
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


rule('no-empty-static-block', 'Disallow empty static blocks', (context) => ({
    'StaticBlock': (node) => {
        if (node.body.length !== 0) {
            return;
        }
        const start = findToken(context, '{', node.start);
        if (!context.comments.some((comment) => comment.start > start && comment.end < node.end)) {
            context.report({start, 'end': node.end}, 'Unexpected empty static block.');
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
        if (isGlobalMember(context, node, globalObjects, 'eval')) {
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


// The native built-in objects
const nativeBuiltins = new Set([
    'AggregateError', 'Array', 'ArrayBuffer', 'AsyncDisposableStack', 'Atomics', 'BigInt', 'BigInt64Array', 'BigUint64Array',
    'Boolean', 'DataView', 'Date', 'DisposableStack', 'Error', 'EvalError', 'FinalizationRegistry', 'Float16Array',
    'Float32Array', 'Float64Array', 'Function', 'Infinity', 'Int16Array', 'Int32Array', 'Int8Array', 'Intl', 'Iterator', 'JSON',
    'Map', 'Math', 'NaN', 'Number', 'Object', 'Promise', 'Proxy', 'RangeError', 'ReferenceError', 'Reflect', 'RegExp', 'Set',
    'SharedArrayBuffer', 'String', 'SuppressedError', 'Symbol', 'SyntaxError', 'Temporal', 'TypeError', 'URIError',
    'Uint16Array', 'Uint32Array', 'Uint8Array', 'Uint8ClampedArray', 'WeakMap', 'WeakRef', 'WeakSet'
]);


rule('no-extend-native', 'Disallow extending native types', (context) => ({
    'MemberExpression': (node) => {
        const {object} = node;
        if (object.type !== 'Identifier' || !nativeBuiltins.has(object.name) || getStaticName(node) !== 'prototype' ||
            context.getReference(object).resolved?.builtin !== true) {
            return;
        }
        const prototype = node.parent.type === 'ChainExpression' ? node.parent : node;
        const {parent} = prototype;
        const message = `${object.name} prototype is read only, properties should not be added.`;
        if (parent.type === 'MemberExpression' && parent.object === prototype && parent.parent.type === 'AssignmentExpression' &&
            parent.parent.left === parent) {
            context.report(parent.parent, message);
        } else if (parent.type === 'CallExpression' && parent.arguments[0] === prototype) {
            const callee = skipChain(parent.callee);
            if (callee.type === 'MemberExpression' && callee.object.type === 'Identifier' && callee.object.name === 'Object' &&
                /^definePropert(?:y|ies)$/.test(getStaticName(callee))) {
                context.report(parent, message);
            }
        }
    }
}));


rule('no-extra-bind', 'Disallow unnecessary calls to `.bind()`', (context) => {
    // The stack of function, class field, and static block "this" info
    const stack = [];
    const isBound = (node) => {
        const {parent} = node;
        if (parent.type !== 'MemberExpression' || getStaticName(parent) !== 'bind') {
            return false;
        }
        const bind = parent.parent.type === 'ChainExpression' ? parent.parent : parent;
        const call = bind.parent;
        return call.type === 'CallExpression' && call.callee === bind && call.arguments.length === 1 &&
            call.arguments[0].type !== 'SpreadElement';
    };
    const report = (node) => {
        context.report(node.parent.property, 'The function binding is unnecessary.');
    };
    const enter = (node) => {
        stack.push({'isBound': isBound(node), 'thisFound': false, 'key': null});
    };
    const exit = (node) => {
        const info = stack.pop();
        if (info.isBound && !info.thisFound) {
            report(node);
        }
    };
    return {
        'FunctionDeclaration': enter,
        'FunctionDeclaration:exit': exit,
        'FunctionExpression': enter,
        'FunctionExpression:exit': exit,
        'ArrowFunctionExpression:exit': (node) => {
            if (isBound(node)) {
                report(node);
            }
        },
        'PropertyDefinition': (node) => {
            stack.push({'isBound': false, 'thisFound': false, 'key': node.key});
        },
        'PropertyDefinition:exit': exit,
        'StaticBlock': enter,
        'StaticBlock:exit': exit,
        'ThisExpression': (node) => {
            // "this" in a class field's key belongs to the enclosing function
            let ix = stack.length - 1;
            while (ix >= 0 && stack[ix].key !== null && isInside(node, stack[ix].key)) {
                ix -= 1;
            }
            if (ix >= 0) {
                stack[ix].thisFound = true;
            }
        }
    };
});


rule('no-extra-boolean-cast', 'Disallow unnecessary boolean casts', (context) => {
    const isBooleanCall = (node) => (node.type === 'CallExpression' || node.type === 'NewExpression') &&
        isGlobalRef(context, node.callee, 'Boolean');

    // Is an expression in a boolean context (a test, the argument of "Boolean()", or the operand of "!")?
    const isBooleanContext = (node) => {
        const {parent} = node;
        if (parent.type === 'ChainExpression') {
            return isBooleanContext(parent);
        }
        return (isBooleanCall(parent) && parent.arguments[0] === node) || (testTypes.has(parent.type) && parent.test === node) ||
            (parent.type === 'UnaryExpression' && parent.operator === '!');
    };
    return {
        'UnaryExpression': (node) => {
            const {parent} = node;
            if (node.operator === '!' && parent.type === 'UnaryExpression' && parent.operator === '!' && isBooleanContext(parent)) {
                context.report(parent, 'Redundant double negation.');
            }
        },
        'CallExpression': (node) => {
            if (isGlobalRef(context, node.callee, 'Boolean') && isBooleanContext(node)) {
                context.report(node, 'Redundant Boolean call.');
            }
        }
    };
});


rule('no-fallthrough', 'Disallow fallthrough of case statements', (context) => {
    const rFallthrough = /falls?\s?through/i;
    const rDirective = /^(?:eslint(?:-env|-enable|-disable(?:(?:-next)?-line)?)?|exported|globals?)(?:\s|$)/;

    // Is the last comment before a position a fallthrough comment?
    const isFallthroughComment = (pos) => {
        const comment = getCommentsBefore(context, pos).at(-1);
        return comment !== undefined && rFallthrough.test(comment.value) && !rDirective.test(comment.value.trim());
    };

    return {
        'SwitchStatement': (node) => {
            const {cases} = node;
            for (let ix = 0; ix < cases.length - 1; ix++) {
                const switchCase = cases[ix];
                const {consequent} = switchCase;
                const nextCase = cases[ix + 1];

                // An empty case falls through only if followed by a blank (or comment) line
                if (consequent.length === 0) {
                    if (context.getLocation(nextCase.start).line <= context.getLocation(switchCase.end).line + 1) {
                        continue;
                    }
                } else if (!canCompleteList(consequent)) {
                    continue;
                }

                // Fallthrough comment as the last comment in a braced case's block, or the last comment before the next case
                const [block] = consequent;
                if (consequent.length === 1 && block.type === 'BlockStatement' && isFallthroughComment(block.end - 1)) {
                    continue;
                }
                if (!isFallthroughComment(nextCase.start)) {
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
            while (fn !== null && !isFunction(fn) && fn.type !== 'StaticBlock') {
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
        ...handleTypes(testTypes, (node) => {
            checkCondition(node.test);
        })
    };
});


rule('no-func-assign', 'Disallow reassigning function declarations', (context) => ({
    'Program:exit': () => {
        for (const variable of context.scopeManager.variables) {
            if (variable.defs.some((def) => def.type === 'FunctionName')) {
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


// The node types that can write an import binding or a namespace member
const writeNodeTypes = new Set([
    'AssignmentExpression', 'UpdateExpression', 'UnaryExpression', 'CallExpression', 'ForInStatement', 'ForOfStatement'
]);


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
                if (def.type !== 'ImportBinding') {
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
    const validFlags = 'dgimsuvy';
    const isString = (node) => node !== undefined && node.type === 'Literal' && typeof node.value === 'string';

    // Get the flags error message (or null)
    const getFlagsError = (flags) => {
        if (flags.includes('u') && flags.includes('v')) {
            return "Regex 'u' and 'v' flags cannot be used together";
        }
        let rest = flags;
        for (const flag of validFlags) {
            rest = rest.replace(flag, '');
        }
        const duplicates = [...rest].filter((flag) => validFlags.includes(flag));
        if (duplicates.length !== 0) {
            return `Duplicate flags ('${duplicates.join('')}') supplied to RegExp constructor`;
        }
        return rest === '' ? null : `Invalid flags supplied to RegExp constructor '${rest}'`;
    };

    // Get the pattern error message (or null) - JavaScript engine messages are adjusted to match eslint's (regexpp)
    const getPatternError = (pattern, flags) => {
        try {
            new RegExp(pattern, flags); // simple-esm-lint-disable-line no-new
            return null;
        } catch ({message}) {
            const detailIndex = message.lastIndexOf(': ') + 2;
            const detail = message.slice(detailIndex);
            let fixed = detail;
            if (flags === 'v' && ((detail === 'Unterminated character class' && /(?:\[\^?|-|&&)$/.test(pattern)) ||
                detail === 'Invalid character class')) {
                fixed = 'Invalid character in character class';
            } else if (flags !== '' && detail === '\\ at end of pattern') {
                fixed = 'Invalid escape';
            } else if (detail === 'Invalid Unicode escape') {
                fixed = /\\u/.test(pattern) ? 'Invalid unicode escape' : 'Invalid escape';
            } else if (detail === 'Invalid quantifier') {
                fixed = 'Nothing to repeat';
            }
            return `${message.slice(0, detailIndex)}${fixed}`;
        }
    };

    const check = (node) => {
        if (!isGlobalRef(context, node.callee, 'RegExp')) {
            return;
        }
        const [patternNode, flagsNode] = node.arguments;
        let flags = '';
        if (flagsNode !== undefined) {
            flags = isString(flagsNode) ? flagsNode.value : null;
        }
        const flagsError = flags ? getFlagsError(flags) : null;
        if (flagsError !== null) {
            context.report(node, `${flagsError}.`);
            return;
        }
        if (!isString(patternNode)) {
            return;
        }

        // If the flags are unknown, report the pattern only if it is invalid in all modes
        const pattern = patternNode.value;
        let message;
        if (flags === null) {
            message = getPatternError(pattern, 'u') && getPatternError(pattern, 'v') && getPatternError(pattern, '');
        } else {
            message = getPatternError(pattern, flags.includes('u') ? 'u' : (flags.includes('v') ? 'v' : ''));
        }
        if (message) {
            context.report(node, `${message}.`);
        }
    };
    return {'CallExpression': check, 'NewExpression': check};
});


// The relational operators
const relationalOperators = new Set(['<', '>', '<=', '>=']);


rule('no-invalid-sort-comparator', 'Disallow sort comparators that return a boolean', (context) => {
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


rule('no-invalid-this', "Disallow 'this' where it is undefined", (context) => {
    const rArrayMethod = /^(?:every|filter|find(?:Last)?(?:Index)?|flatMap|forEach|map|some)$/;
    const rThisTag = /^[\s*]*@this/m;
    const isUpper = (name) => name[0] !== name[0].toLocaleLowerCase();
    const isCallee = (node) => node.parent.type === 'CallExpression' && node.parent.callee === node;
    const isNullish = (node) => (node.type === 'Literal' && node.value === null) ||
        (node.type === 'Identifier' && node.name === 'undefined') || (node.type === 'UnaryExpression' && node.operator === 'void');

    // Does a function have a JSDoc "@this" tag (or a "@this" comment just before it)?
    const hasThisTag = (fn) => {
        if (getCommentsBefore(context, fn.start).some((comment) => rThisTag.test(comment.value))) {
            return true;
        }
        let target = fn;
        if (fn.type === 'FunctionDeclaration') {
            if (fn.parent.type.startsWith('Export')) {
                target = fn.parent;
            }
        } else if (fn.parent.type !== 'CallExpression' && fn.parent.type !== 'NewExpression') {
            let {parent} = fn;
            while (parent !== null && getCommentsBefore(context, parent.start).length === 0 && !parent.type.includes('Function') &&
                parent.type !== 'MethodDefinition' && parent.type !== 'Property') {
                ({parent} = parent);
            }
            if (parent !== null && parent.type !== 'FunctionDeclaration' && parent.type !== 'Program') {
                target = parent;
            }
        }
        const comment = getCommentsBefore(context, target.start).at(-1);
        return comment !== undefined && comment.type === 'Block' && comment.value[0] === '*' &&
            context.getLocation(target.start).line - context.getLocation(comment.end).line <= 1 && rThisTag.test(comment.value);
    };

    // Is "this" the default binding (undefined in strict mode) in a function? (eslint's isDefaultThisBinding)
    const isDefaultThisBinding = (fn) => {
        if (fn.id !== null && isUpper(fn.id.name)) {
            return false;
        }
        let node = fn;
        for (;;) {
            const {parent} = node;
            switch (parent.type) {
            case 'LogicalExpression':
            case 'ConditionalExpression':
            case 'ChainExpression':
                node = parent;
                break;
            case 'ReturnStatement': {
                // The return value of an IIFE
                let func = parent.parent;
                while (!isFunction(func)) {
                    func = func.parent;
                }
                if (!isCallee(func)) {
                    return true;
                }
                node = func.parent;
                break;
            }
            case 'ArrowFunctionExpression':
                if (node !== parent.body || !isCallee(parent)) {
                    return true;
                }
                node = parent.parent;
                break;
            case 'Property':
            case 'PropertyDefinition':
            case 'MethodDefinition':
                return parent.value !== node;
            case 'AssignmentExpression':
            case 'AssignmentPattern':
                return parent.left.type !== 'MemberExpression' &&
                    !(fn.id === null && parent.left.type === 'Identifier' && isUpper(parent.left.name));
            case 'VariableDeclarator':
                return !(fn.id === null && parent.init === node && parent.id.type === 'Identifier' && isUpper(parent.id.name));
            case 'MemberExpression': {
                if (parent.object !== node || !['bind', 'call', 'apply'].includes(getStaticName(parent))) {
                    return true;
                }
                const callee = parent.parent.type === 'ChainExpression' ? parent.parent : parent;
                return !isCallee(callee) || callee.parent.arguments.length === 0 || isNullish(callee.parent.arguments[0]);
            }
            case 'CallExpression': {
                // Functions called with a "this" argument (Reflect.apply, Array.from, array methods)
                const callee = skipChain(parent.callee);
                const args = parent.arguments;
                if (callee.type !== 'MemberExpression') {
                    return true;
                }
                const name = getStaticName(callee);
                const objectName = callee.object.type === 'Identifier' ? callee.object.name : null;
                if (objectName === 'Reflect' && name === 'apply') {
                    return args.length !== 3 || args[0] !== node || isNullish(args[1]);
                }
                if ((objectName?.endsWith('Array') && name === 'from') || (objectName === 'Array' && name === 'fromAsync')) {
                    return args.length !== 3 || args[1] !== node || isNullish(args[2]);
                }
                if (rArrayMethod.test(name ?? '')) {
                    return args.length !== 2 || args[0] !== node || isNullish(args[1]);
                }
                return true;
            }
            default:
                return true;
            }
        }
    };

    return {
        'ThisExpression': (node) => {
            for (let current = node.parent; current !== null; current = current.parent) {
                if (current.type === 'FunctionDeclaration' || current.type === 'FunctionExpression') {
                    if (isDefaultThisBinding(current) && !hasThisTag(current)) {
                        context.report(node, "Unexpected 'this'.");
                    }
                    return;
                }
                // Class field initializers and static blocks (computed keys are evaluated outside the class)
                if ((current.type === 'PropertyDefinition' || current.type === 'MethodDefinition') && current.computed &&
                    isInside(node, current.key)) {
                    current = current.parent.parent;
                } else if (current.type === 'PropertyDefinition' || current.type === 'StaticBlock') {
                    return;
                }
            }
            context.report(node, "Unexpected 'this'.");
        }
    };
});


// The irregular whitespace characters
const rIrregularWhitespace = /[\v\f\u0085\u00a0\u1680\u180e\u2000-\u200b\u2028\u2029\u202f\u205f\u3000\ufeff]/;


rule('no-irregular-whitespace', 'Disallow irregular whitespace', (context) => {
    // Most sources have no irregular whitespace - then there is nothing to collect (the printable ASCII check is fast)
    const hasIrregular = /[^\t\n\r -~]/.test(context.source) && rIrregularWhitespace.test(context.source);
    const stringRanges = [];
    return {
        'Literal': (node) => {
            if (hasIrregular && typeof node.value === 'string') {
                stringRanges.push(node);
            }
        },
        'Program:exit': () => {
            if (!hasIrregular) {
                return;
            }
            const rIrregular = new RegExp(rIrregularWhitespace.source, 'g');
            for (const match of context.source.matchAll(rIrregular)) {
                const pos = match.index;
                if (!stringRanges.some((range) => pos > range.start && pos < range.end)) {
                    context.report({'start': pos, 'end': pos + 1}, 'Irregular whitespace not allowed.');
                }
            }
        }
    };
});


rule('no-labels', 'Disallow labeled statements', (context) => {
    const checkJump = (node) => {
        if (node.label !== null) {
            const keyword = node.type === 'BreakStatement' ? 'break' : 'continue';
            context.report(node, `Unexpected label in ${keyword} statement.`);
        }
    };
    return {
        'LabeledStatement': (node) => {
            context.report(node, 'Unexpected labeled statement.');
        },
        'BreakStatement': checkJump,
        'ContinueStatement': checkJump
    };
});


rule('no-lone-blocks', 'Disallow unnecessary nested blocks', (context) => {
    // Does a statement declare a block-level binding? (function declarations are block-scoped in modules)
    const isBlockBinding = (stmt) => (stmt.type === 'VariableDeclaration' && stmt.kind !== 'var') || stmt.type === 'ClassDeclaration' ||
        stmt.type === 'FunctionDeclaration';
    return {
        'BlockStatement:exit': (node) => {
            const {parent} = node;
            const isNested = parent.type === 'BlockStatement' || parent.type === 'StaticBlock';
            const isLone = isNested || parent.type === 'Program' ||
                (parent.type === 'SwitchCase' && (parent.consequent.length !== 1 || parent.consequent[0] !== node));
            if ((isLone && !node.body.some(isBlockBinding)) || (isNested && parent.body.length === 1)) {
                context.report(node, isNested ? 'Nested block is redundant.' : 'Block is redundant.');
            }
        }
    };
});


rule('no-loop-func', 'Disallow function declarations that contain unsafe references inside loop statements', (context) => {
    const skippedIIFEs = new Set();
    const loopFunctions = new Map();
    // Get the loop that contains a node (not crossing a function, except skipped IIFEs)
    const getLoop = (node) => {
        for (let current = node; current.parent !== null; current = current.parent) {
            const {parent} = current;
            if (parent.type === 'WhileStatement' || parent.type === 'DoWhileStatement' ||
                (parent.type === 'ForStatement' && parent.init !== current) ||
                ((parent.type === 'ForInStatement' || parent.type === 'ForOfStatement') && parent.right !== current)) {
                return parent;
            }
            if (isFunction(parent) && !skippedIIFEs.has(parent)) {
                return null;
            }
        }
        return null;
    };
    // Is a variable reference from a function in a loop safe (constant, a let declared in the loop, or never modified
    // after the outermost loop starts)?
    const isSafe = (loop, variable) => {
        const [def] = variable.defs;
        const kind = def?.type === 'Variable' ? def.kind : '';
        const declaration = def?.node.parent;
        if (constantKinds.has(kind) || (kind === 'let' && declaration.start > loop.start && declaration.end < loop.end)) {
            return true;
        }
        const border = kind === 'let' ? declaration.end : 0;
        let topLoop = loop;
        for (let current = loop; current !== null && current.start >= border; current = getLoop(current)) {
            topLoop = current;
        }
        return variable.references.every((ref) => !ref.isWrite ||
            (ref.from.variableScope === variable.scope.variableScope && ref.identifier.start < topLoop.start));
    };
    return {
        ...handleTypes(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'], (node) => {
            const loop = getLoop(node);
            if (loop === null) {
                return;
            }

            // Skip IIFEs (unless a named function expression refers to itself)
            if (!node.async && !node.generator && node.parent.type === 'CallExpression' && node.parent.callee === node &&
                !(node.id !== null && context.getScope(node).parent.variables.get(node.id.name).references.length !== 0)) {
                skippedIIFEs.add(node);
                return;
            }
            loopFunctions.set(node, loop);
        }),
        'Program:exit': () => {
            if (loopFunctions.size === 0) {
                return;
            }

            // Collect each loop function's references to variables declared outside it
            const through = new Map([...loopFunctions.keys()].map((fn) => [fn, []]));
            for (const ref of context.scopeManager.references) {
                for (let scope = ref.from; ref.resolved !== null && scope !== ref.resolved.scope; scope = scope.parent) {
                    if (scope.type === 'function') {
                        through.get(scope.node)?.push(ref);
                    }
                }
            }
            for (const [fn, loop] of loopFunctions) {
                const refs = through.get(fn).toSorted((refA, refB) => refA.identifier.start - refB.identifier.start);
                const names = new Set(refs.filter((ref) => !isSafe(loop, ref.resolved)).map((ref) => ref.identifier.name));
                if (names.size !== 0) {
                    const varNames = [...names].join("', '");
                    context.report(fn, `Function declared in a loop contains unsafe references to variable(s) '${varNames}'.`);
                }
            }
        }
    };
});


// Get a decimal number string's significant digits and magnitude (e.g. "12.50e3" is ['125', 4])
function getSignificantDigits(text, isFloat) {
    const [coefficient, exponent] = text.split('e');
    const trimmed = coefficient.replace(/^0+(?=.)/, '');
    const point = trimmed.indexOf('.');
    let digits = trimmed;
    let magnitude = trimmed.length - 1;
    if (!isFloat && !text.includes('.')) {
        digits = trimmed.replace(/(?<=.)0+$/, '');
    } else if (point === 0) {
        digits = trimmed.slice(1).replace(/^0+(?=.)/, '');
        magnitude = digits.length - trimmed.length;
    } else if (point !== -1) {
        digits = trimmed.replace('.', '');
        magnitude = point - 1;
    }
    return [digits, magnitude + (exponent === undefined ? 0 : parseInt(exponent, 10))];
}


rule('no-loss-of-precision', 'Disallow literal numbers that lose precision', (context) => ({
    'Literal': (node) => {
        // Numbers hold any 15 significant decimal digits (without an exponent), and any 13 hex digits
        if (typeof node.value !== 'number' || (node.raw.length <= 15 && !/^[0-9._]+e/i.test(node.raw))) {
            return;
        }
        const raw = node.raw.replaceAll('_', '').toLowerCase();
        let losesPrecision;
        if (/^0[box]/.test(raw)) {
            losesPrecision = !raw.endsWith(node.value.toString({'b': 2, 'o': 8, 'x': 16}[raw[1]]));
        } else {
            const [digits, magnitude] = getSignificantDigits(raw.replace(/\.(?=e|$)/, ''), false);
            if (node.value === 0) {
                losesPrecision = !/^0+$/.test(digits);
            } else if (digits.length > 100) {
                losesPrecision = true;
            } else {
                const [storedDigits, storedMagnitude] = getSignificantDigits(node.value.toPrecision(digits.length), true);
                losesPrecision = digits !== storedDigits || magnitude !== storedMagnitude;
            }
        }
        if (losesPrecision) {
            context.report(node, 'This number literal will lose precision at runtime.');
        }
    }
}));


rule('no-misleading-character-class', 'Disallow multi-code-point characters in regular expression character classes', (context) => {
    const checked = new Set();
    const check = (node, pattern, flags) => {
        // Ignore invalid regular expressions
        if (flags.includes('u') && flags.includes('v')) {
            return;
        }
        try {
            new RegExp(pattern, flags.includes('v') ? 'v' : (flags.includes('u') ? 'u' : '')); // simple-esm-lint-disable-line no-new
        } catch {
            return;
        }
        const matches = getMisleadingCharacters(pattern, flags);
        if (matches.length === 0) {
            return;
        }

        // Report non-literal patterns once per message
        let ranges;
        if (node.regex !== undefined) {
            ranges = Array.from({'length': pattern.length}, (unused, ix) => ({'start': node.start + 1 + ix, 'end': node.start + 2 + ix}));
        } else if ((node.type === 'Literal' && typeof node.value === 'string') ||
            (node.type === 'TemplateLiteral' && node.expressions.length === 0)) {
            ranges = getCodeUnitRanges(context.getText(node), node.start);
        } else {
            for (const message of new Set(matches.map(([matchMessage]) => matchMessage))) {
                context.report(node, message);
            }
            return;
        }
        for (const [message, start, end] of matches) {
            context.report({'start': ranges[start].start, 'end': ranges[end - 1].end}, message);
        }
    };
    const checkCall = (node) => {
        const [patternNode, flagsNode] = node.arguments;
        if (patternNode === undefined || !isGlobalFunction(context, node.callee, ['RegExp'])) {
            return;
        }
        const pattern = patternNode.regex === undefined ? getStaticValue(context, patternNode) : {'regex': patternNode.regex};
        if (pattern === null || pattern.value instanceof RegExp || (flagsNode === undefined && pattern.regex !== undefined)) {
            return;
        }
        let flags = '';
        if (flagsNode !== undefined) {
            if (flagsNode.regex === undefined) {
                flags = getStaticValue(context, flagsNode);
                flags = flags === null ? null : String(flags.value);
            } else {
                flags = `/${flagsNode.regex.pattern}/${flagsNode.regex.flags}`;
            }
            if (pattern.regex !== undefined) {
                checked.add(patternNode);
            }
        }
        if (flags !== null) {
            check(patternNode, pattern.regex?.pattern ?? String(pattern.value), flags);
        }
    };
    return {
        'Literal': (node) => {
            if (node.regex !== undefined && !checked.has(node)) {
                check(node, node.regex.pattern, node.regex.flags);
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
            return {'owner': node, 'body': node.body};
        case 'LabeledStatement':
            return getTrailingBody(node.body);
        default:
            return null;
        }
    };
    const check = (node) => {
        const statements = getStatementList(node);
        for (let ix = 0; ix < statements.length - 1; ix++) {
            // Check the statement's unbraced body, and that body's unbraced body (e.g. a loop in a loop)
            for (let trailing = getTrailingBody(statements[ix]); trailing !== null && trailing.body.type !== 'BlockStatement' &&
                trailing.body.type !== 'EmptyStatement'; trailing = getTrailingBody(trailing.body)) {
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
        }
    };
    return handleTypes(statementListTypes, check);
});


rule('no-multi-assign', 'Disallow use of chained assignment expressions', (context) => ({
    'AssignmentExpression': (node) => {
        const {parent} = node;
        if ((parent.type === 'VariableDeclarator' && parent.init === node) ||
            (parent.type === 'PropertyDefinition' && parent.value === node) ||
            (parent.type === 'AssignmentExpression' && parent.right === node)) {
            context.report(node, 'Unexpected chained assignment.');
        }
    }
}));


rule('no-multi-str', 'Disallow multiline strings', (context) => ({
    'Literal': (node) => {
        if (typeof node.value === 'string' && /[\n\r\u2028\u2029]/.test(node.raw)) {
            context.report(node, 'Multiline support is limited to browsers supporting ES5 only.');
        }
    }
}));


rule('no-new', 'Disallow `new` operators outside of assignments or comparisons', (context) => ({
    'ExpressionStatement': (node) => {
        if (node.expression.type === 'NewExpression') {
            context.report(node, "Do not use 'new' for side effects.");
        }
    }
}));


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


// The global objects that are not functions
const nonCallableObjectNames = new Set(['Math', 'JSON', 'Reflect', 'Atomics', 'Intl']);


rule('no-obj-calls', 'Disallow calling global object properties as functions', (context) => {
    const check = (node) => {
        const callee = skipChain(node.callee);
        const name = callee.type === 'Identifier' ? callee.name : (callee.type === 'MemberExpression' ? getStaticName(callee) : null);
        if (nonCallableObjectNames.has(name) && isGlobalFunction(context, callee, [name])) {
            context.report(node, `'${name}' is not a function.`);
        }
    };
    return {'CallExpression': check, 'NewExpression': check};
});


rule('no-object-constructor', 'Disallow calls to the `Object` constructor without an argument', (context) => {
    const check = (node) => {
        if (node.arguments.length === 0 && isGlobalRef(context, node.callee, 'Object')) {
            context.report(node, 'The object literal notation {} is preferable.');
        }
    };
    return {'CallExpression': check, 'NewExpression': check};
});


rule('no-param-reassign', 'Disallow reassigning function parameters', (context) => ({
    'Program:exit': () => {
        for (const variable of context.scopeManager.variables) {
            if (variable.defs[0].type === 'Parameter') {
                reportWrites(context, variable, `Assignment to function parameter '${variable.name}'.`);
            }
        }
    }
}));


rule('no-promise-executor-return', 'Disallow returning values from Promise executor functions', (context) => {
    const message = 'Return values from promise executor functions cannot be read.';
    const isExecutor = (fn) => fn.parent.type === 'NewExpression' && fn.parent.arguments[0] === fn &&
        isGlobalRef(context, fn.parent.callee, 'Promise');
    return {
        'ArrowFunctionExpression': (node) => {
            if (node.body.type !== 'BlockStatement' && isExecutor(node)) {
                context.report(node.body, message);
            }
        },
        'ReturnStatement': (node) => {
            let fn = node.parent;
            while (!isFunction(fn)) {
                fn = fn.parent;
            }
            if (node.argument !== null && isExecutor(fn)) {
                context.report(node, message);
            }
        }
    };
});


rule('no-proto', 'Disallow the use of the `__proto__` property', (context) => ({
    'MemberExpression': (node) => {
        if (getStaticName(node) === '__proto__') {
            context.report(node, "The '__proto__' property is deprecated.");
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

        // Globals declared by "global" directive comments
        for (const [name, {setting, comments}] of context.commentGlobals) {
            const isBuiltin = context.configGlobals.has(name);
            for (const comment of setting === 'off' ? [] : comments.slice(isBuiltin ? 0 : 1)) {
                const message = isBuiltin ? `'${name}' is already defined as a built-in global variable.` : `'${name}' is already defined.`;
                context.report(globalCommentName(comment, name), message);
            }
        }
    }
}));


rule('no-regex-spaces', 'Disallow multiple spaces in regular expressions', (context) => {
    const check = (node, pattern, rawPattern, flags) => {
        const parsed = rawPattern.includes('  ') ? parseRegExp(pattern, flags) : null;
        if (parsed === null) {
            return;
        }
        const classes = parsed.classes.filter((cls) => !cls.expression);
        for (const {index, 1: {length}} of pattern.matchAll(/( {2,})(?: [+*{?]|[^+*{?]|$)/gu)) {
            if (classes.every(({start, end}) => index < start || end <= index)) {
                context.report(node, `Spaces are hard to count. Use {${length}}.`);
                return;
            }
        }
    };
    const checkCall = (node) => {
        const args = getRegExpCallArgs(context, node);
        if (args !== null) {
            check(node, args.pattern, node.arguments[0].raw.slice(1, -1), args.flags);
        }
    };
    return {
        'Literal': (node) => {
            if (node.regex !== undefined) {
                check(node, node.regex.pattern, node.regex.pattern, node.regex.flags);
            }
        },
        'CallExpression': checkCall,
        'NewExpression': checkCall
    };
});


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


rule('no-script-url', 'Disallow `javascript:` URLs', (context) => {
    const check = (node, value) => {
        if (/^javascript:/i.test(value)) {
            context.report(node, 'Script URL is a form of eval.');
        }
    };
    return {
        'Literal': (node) => {
            if (typeof node.value === 'string') {
                check(node, node.value);
            }
        },
        'TemplateLiteral': (node) => {
            if (node.parent.type !== 'TaggedTemplateExpression' && node.expressions.length === 0) {
                check(node, node.quasis[0].value.cooked);
            }
        }
    };
});


rule('no-self-assign', 'Disallow assignments where both sides are exactly the same', (context) => {
    const check = (left, right) => {
        if (left.type === 'ArrayPattern' && right.type === 'ArrayExpression') {
            const count = Math.min(left.elements.length, right.elements.length);
            for (let ix = 0; ix < count; ix++) {
                const elemLeft = left.elements[ix];
                const elemRight = right.elements[ix];

                // A rest element gets more than a spread element that isn't the last element (e.g. "[...a] = [...a, 1]")
                if (elemLeft?.type === 'RestElement' && ix < right.elements.length - 1) {
                    break;
                }
                if (elemLeft !== null && elemRight !== null) {
                    check(elemLeft, elemRight);
                }

                // The elements after a spread element are unknown
                if (elemRight?.type === 'SpreadElement') {
                    break;
                }
            }
        } else if (left.type === 'RestElement' && right.type === 'SpreadElement') {
            check(left.argument, right.argument);
        } else if (left.type === 'ObjectPattern' && right.type === 'ObjectExpression') {
            // A spread property may overwrite the properties before it
            const afterSpread = right.properties.slice(right.properties.findLastIndex((prop) => prop.type === 'SpreadElement') + 1);
            for (const leftProp of left.properties) {
                const name = leftProp.type === 'Property' ? getStaticName(leftProp) : null;
                for (const rightProp of afterSpread) {
                    if (name !== null && rightProp.kind === 'init' && !rightProp.method && getStaticName(rightProp) === name) {
                        check(leftProp.value, rightProp.value);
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


rule('no-self-compare', 'Disallow comparisons where both sides are exactly the same', (context) => {
    // Get the token text of an expression - its source without whitespace and comments (outside of string, template,
    // and regular expression literals)
    const getTokenText = (node) => {
        const verbatim = [];
        const collect = (child) => {
            if (child.type === 'TemplateElement' || (child.type === 'Literal' && (typeof child.value === 'string' || child.regex))) {
                verbatim.push(child);
            } else {
                forEachChild(child, collect);
            }
        };
        collect(node);
        const comments = context.comments.filter((comment) => comment.start >= node.start && comment.end <= node.end);
        const ranges = [...verbatim, ...comments].sort((rangeA, rangeB) => rangeA.start - rangeB.start);

        // Whitespace and comments separate tokens that would otherwise join (e.g. "a in b", "a - -b")
        let text = '';
        let isSeparated = false;
        const addText = (part) => {
            if (isSeparated && part !== '' &&
                ((/[\w$]$/.test(text) && /^[\w$]/.test(part)) || (/[+-]$/.test(text) && /^[+-]/.test(part)))) {
                text += ' ';
            }
            text += part;
            isSeparated &&= part === '';
        };
        let pos = node.start;
        for (const range of [...ranges, {'start': node.end, 'end': node.end}]) {
            for (const part of context.source.slice(pos, range.start).split(/(\s+)/)) {
                if (/^\s/.test(part)) {
                    isSeparated = true;
                } else {
                    addText(part);
                }
            }
            if (comments.includes(range)) {
                isSeparated = true;
            } else {
                addText(context.source.slice(range.start, range.end));
            }
            pos = range.end;
        }
        return text;
    };
    return {
        'BinaryExpression': (node) => {
            if (!isComparison(node)) {
                return;
            }
            const left = context.getText(node.left);
            const right = context.getText(node.right);
            const rComment = /\/[/*]/;
            if (left === right || ((left.replace(/\s/g, '') === right.replace(/\s/g, '') || rComment.test(left) || rComment.test(right)) &&
                getTokenText(node.left) === getTokenText(node.right))) {
                context.report(node, 'Comparing to itself is potentially pointless.');
            }
        }
    };
});


rule('no-sequences', 'Disallow comma operators (unless parenthesized)', (context) => ({
    'SequenceExpression': (node) => {
        const {parent} = node;
        if (parent.type === 'ForStatement' && (parent.init === node || parent.update === node)) {
            return;
        }
        const required = parent.type === 'ArrowFunctionExpression' && parent.body === node ? 2 : 1;
        if ((node.parenthesized ?? 0) < required) {
            const start = findToken(context, ',', node.expressions[0].end);
            context.report({start, 'end': start + 1}, 'Unexpected use of comma operator.');
        }
    }
}));


rule('no-setter-return', 'Disallow returning values from setters', (context) => {
    // Is a node an argument of a global method call (e.g. "Object.defineProperty(o, 'x', node)")?
    const isGlobalMethodArgument = (node, objectName, methodName, index) => {
        const call = node.parent;
        return call.type === 'CallExpression' && call.arguments[index] === node &&
            isGlobalMember(context, skipChain(call.callee), [objectName], methodName);
    };

    // Is a function a setter - a "set" accessor, or the "set" function of a property descriptor?
    const isSetter = (fn) => {
        const {parent} = fn;
        if ((parent.type !== 'Property' && parent.type !== 'MethodDefinition') || parent.value !== fn) {
            return false;
        }
        if (parent.kind === 'set') {
            return true;
        }
        const object = parent.parent;
        return parent.type === 'Property' && getStaticName(parent) === 'set' && (
            isGlobalMethodArgument(object, 'Object', 'defineProperty', 2) ||
            isGlobalMethodArgument(object, 'Reflect', 'defineProperty', 2) ||
            (object.parent.type === 'Property' && object.parent.value === object && (
                isGlobalMethodArgument(object.parent.parent, 'Object', 'create', 1) ||
                isGlobalMethodArgument(object.parent.parent, 'Object', 'defineProperties', 1)
            ))
        );
    };

    const check = (fn) => {
        if (!isSetter(fn)) {
            return;
        }
        if (fn.body.type !== 'BlockStatement') {
            context.report(fn.body, 'Setter cannot return a value.');
            return;
        }
        for (const ret of getReturnStatements(fn)) {
            if (ret.argument !== null) {
                context.report(ret, 'Setter cannot return a value.');
            }
        }
    };
    return {'FunctionExpression': check, 'ArrowFunctionExpression': check};
});


rule('no-shadow', 'Disallow variable declarations from shadowing variables declared in an outer scope', (context) => ({
    'Program:exit': () => {
        for (const variable of context.scopeManager.variables) {
            const {scope} = variable;
            // The class name in the class scope does not shadow the class declaration
            if (scope.type === 'class' && scope.node.type === 'ClassDeclaration') {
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

            // A function or class expression name that shadows the variable it initializes (e.g. "const f = function f() {}",
            // "var f = a ? function f() {} : null")
            const [outerDef] = shadowed.defs;
            const [innerDef] = variable.defs;
            const outerParent = outerDef.name.parent;
            let init = null;
            if (outerParent.type === 'VariableDeclarator') {
                ({init} = outerParent);
            } else if (outerParent.type === 'AssignmentPattern') {
                init = outerParent.right;
            }
            if (init !== null && (innerDef.node.type === 'FunctionExpression' || innerDef.node.type === 'ClassExpression') &&
                (innerDef.type === 'FunctionName' || innerDef.type === 'ClassName')) {
                let expr = innerDef.node;
                while (expr.parent.type === 'LogicalExpression' ||
                    (expr.parent.type === 'ConditionalExpression' && expr.parent.test !== expr)) {
                    expr = expr.parent;
                }
                if (expr === init) {
                    continue;
                }
            }

            // Shadowing a variable not yet declared (not a function)?
            if (innerDef.name.end < outerDef.name.start && outerDef.node.type !== 'FunctionDeclaration') {
                continue;
            }

            const loc = context.getLocation(outerDef.name.start);
            context.report(
                innerDef.name,
                `'${variable.name}' is already declared in the upper scope on line ${loc.line} column ${loc.column + 1}.`
            );
        }
    }
}));


// The names that must not be shadowed
const restrictedNames = new Set(['undefined', 'NaN', 'Infinity', 'arguments', 'eval', 'globalThis']);


rule('no-shadow-restricted-names', 'Disallow identifiers from shadowing restricted names', (context) => ({
    'Program:exit': () => {
        for (const variable of context.scopeManager.variables) {
            // A class declaration's name is also a variable of its class scope
            if (!restrictedNames.has(variable.name) ||
                (variable.scope.type === 'class' && variable.scope.node.type === 'ClassDeclaration')) {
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
}));


rule('no-sparse-arrays', 'Disallow sparse arrays', (context) => ({
    'ArrayExpression': (node) => {
        // A hole's comma follows the comma of the element before it
        let pos = node.start + 1;
        node.elements.forEach((elem, ix) => {
            if (elem === null) {
                const prev = node.elements[ix - 1] ?? null;
                const commaPos = findToken(context, ',', prev === null ? pos : findToken(context, ',', prev.end) + 1);
                context.report({'start': commaPos, 'end': commaPos + 1}, 'Unexpected comma in middle of array.');
                pos = commaPos + 1;
            }
        });
    }
}));


rule('no-tdz', 'Disallow using a let, const, or class variable before its declaration (temporal dead zone)', (context) => {
    // Is a reference in a variable's destructuring pattern evaluated after the variable is initialized (e.g. "const [a, b = a] = c")?
    const isInitializedInPattern = (identifier, def) => {
        if (!isInside(identifier, def.node.id) || identifier.start < def.name.end) {
            return false;
        }

        // The variable isn't initialized in its own default value or its containing patterns' (e.g. "const [{a} = a] = c")
        for (let node = def.name.parent; node !== def.node; node = node.parent) {
            if (node.type === 'AssignmentPattern' && isInside(identifier, node.right)) {
                return false;
            }
        }
        return true;
    };

    // Is a reference in a computed key of a class's own members (e.g. "class A { [A.key]() {} }")?
    const isInComputedKey = (identifier, classNode) => {
        let element = identifier;
        while (element.parent !== classNode.body) {
            element = element.parent;
        }
        return element.type !== 'StaticBlock' && element.computed && isInside(identifier, element.key);
    };

    // Is a reference evaluated before its variable's declaration?
    const isBeforeDeclaration = (identifier, def) => {
        if (identifier.start < def.node.end) {
            // A class's name is initialized after its "extends" expression and its computed keys are evaluated
            return def.type === 'ClassName' ? identifier.start < def.node.body.start || isInComputedKey(identifier, def.node)
                : !isInitializedInPattern(identifier, def);
        }

        // A for-in/for-of loop's expression is evaluated before its variables are initialized (e.g. "for (const a of a)")
        const loop = def.node.parent.parent;
        return def.type === 'Variable' && (loop.type === 'ForInStatement' || loop.type === 'ForOfStatement') &&
            loop.left === def.node.parent && isInside(identifier, loop.right);
    };

    return {
        'Program:exit': () => {
            for (const variable of context.scopeManager.variables) {
                const [def] = variable.defs;
                if (!((def.type === 'Variable' && def.kind !== 'var') || def.type === 'ClassName')) {
                    continue;
                }
                for (const ref of variable.references) {
                    if (!ref.init && !ref.isExport && isBeforeDeclaration(ref.identifier, def) && !isDeferredReference(ref, variable)) {
                        context.report(ref.identifier, `'${variable.name}' is used before its declaration (temporal dead zone).`);
                    }
                }
            }
        }
    };
});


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


// Browser globals that are almost always a mistake when used without "window."
const confusingGlobals = new Set([
    'blur', 'close', 'closed', 'event', 'external', 'find', 'focus', 'frameElement', 'frames', 'length', 'name',
    'onblur', 'onerror', 'onfocus', 'onload', 'onresize', 'onunload', 'open', 'opener', 'origin', 'parent', 'print', 'status',
    'stop', 'top'
]);


rule('no-undef', 'Disallow the use of undeclared variables and confusing browser globals', (context) => {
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
                // A confusing global that is declared by the "globals" option or a "global" comment is intended
                if (variable.builtin && confusingGlobals.has(variable.name) && !context.userGlobals.has(variable.name)) {
                    for (const ref of variable.references) {
                        context.report(ref.identifier, `'${variable.name}' is a confusing browser global - use 'window.${variable.name}' ` +
                            'if that is intended, otherwise declare it.');
                    }
                }
            }
        }
    };
});


rule('no-undef-init', 'Disallow initializing variables to `undefined`', (context) => ({
    'VariableDeclarator': (node) => {
        if ((node.parent.kind === 'var' || node.parent.kind === 'let') && node.init !== null &&
            isGlobalRef(context, node.init, 'undefined')) {
            context.report(node, `It's not necessary to initialize '${context.getText(node.id)}' to undefined.`);
        }
    }
}));


rule('no-unexpected-multiline', 'Disallow confusing multiline expressions', (context) => {
    const {source} = context;
    // Find the first occurrence of a character after a position, skipping whitespace, comments, and closing parentheses -
    // returns [position, has newline between the previous token and the character]
    const rComment = /\/\/.*|\/\*[^]*?\*\//y;
    const findAfter = (pos, char) => {
        let ix = pos;
        let tokenEnd = pos;
        for (;;) {
            const current = source[ix];
            if (current === '/' && (source[ix + 1] === '/' || source[ix + 1] === '*')) {
                rComment.lastIndex = ix;
                rComment.test(source);
                ix = rComment.lastIndex;
            } else if (current === char) {
                return [ix, /[\n\r\u2028\u2029]/.test(source.slice(tokenEnd, ix))];
            } else {
                if (current === ')') {
                    tokenEnd = ix + 1;
                }
                ix++;
            }
        }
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
            if (node.operator !== '/' || left.type !== 'BinaryExpression' || left.operator !== '/' ||
                !/^\/[dgimsuvy]+(?![\w$])/.test(source.slice(findAfter(left.end, '/')[0]))) {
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
    const rSentinel = /(?:(?:Call|Class|Function|Member|New|Yield)Expression|Statement|Declaration)$/;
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

    // Is a reference in a loop (excluding a for-loop's initializer)?
    const isInLoop = (loop, ref) => isInside(ref.identifier, loop) &&
        !(loop.type === 'ForStatement' && loop.init !== null && isInside(ref.identifier, loop.init));

    // Is a variable modified in a loop - directly or by a function declaration called in the loop?
    const isModified = (loop, variable) => variable.references.some((ref) => {
        if (!ref.isWrite || (ref.init && variable.defs[0].kind !== 'var')) {
            return false;
        }
        if (isInLoop(loop, ref)) {
            return true;
        }
        let fn = ref.identifier.parent;
        while (fn !== null && fn.type !== 'FunctionDeclaration') {
            fn = fn.parent;
        }
        if (fn === null || fn.id === null) {
            return false;
        }
        let fnVariable;
        for (let scope = ref.from.parent; fnVariable === undefined && scope !== null; scope = scope.parent) {
            fnVariable = scope.variables.get(fn.id.name);
        }
        return fnVariable !== undefined && fnVariable.references.some((fnRef) => isInLoop(loop, fnRef));
    });

    const check = (loop) => {
        if (loop.test === null) {
            return;
        }

        // Collect the condition's variable references and their groups (the outermost non-dynamic binary or conditional
        // expression) - a group is reported only if none of its variables are modified
        const groups = new Map();
        const visit = (node, group) => {
            if (node.type === 'Identifier') {
                const ref = context.getReference(node);
                if (ref !== null && ref.resolved !== null) {
                    const groupRefs = groups.get(group) ?? [];
                    groupRefs.push(ref);
                    groups.set(group, groupRefs);
                }
                return;
            }
            let nodeGroup = group;
            if (group === null && (node.type === 'BinaryExpression' || node.type === 'ConditionalExpression')) {
                if (isDynamic(node)) {
                    return;
                }
                nodeGroup = node;
            }
            if (!rSentinel.test(node.type)) {
                forEachChild(node, (child) => visit(child, nodeGroup));
            }
        };
        visit(loop.test, null);
        for (const [group, refs] of groups) {
            const unmodified = refs.filter((ref) => !isModified(loop, ref.resolved));
            if (group === null || unmodified.length === refs.length) {
                for (const ref of unmodified) {
                    context.report(ref.identifier, `'${ref.identifier.name}' is not modified in this loop.`);
                }
            }
        }
    };
    return handleTypes(['WhileStatement', 'DoWhileStatement', 'ForStatement'], check);
});


rule('no-unneeded-ternary', 'Disallow ternary operators when simpler alternatives exist', (context) => {
    const isBoolean = (node) => node.type === 'Literal' && typeof node.value === 'boolean';
    return {
        'ConditionalExpression': (node) => {
            if (isBoolean(node.consequent) && isBoolean(node.alternate)) {
                context.report(node, 'Unnecessary use of boolean literals in conditional expression.');
            }
        }
    };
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
        if (!canComplete(node.body) && !hasLoopContinue(node)) {
            context.report(node, 'Invalid loop. Its body allows only one iteration.');
        }
    };
    return handleTypes(['WhileStatement', 'DoWhileStatement', 'ForStatement', 'ForInStatement', 'ForOfStatement'], check);
});


rule('no-unresolved-import', 'Disallow importing modules or names that do not exist', (context) => {
    const check = (node, names) => {
        const source = node.source?.value;
        // Only relative imports are checked - root-relative ("/lib/app.js") and bare imports depend on the environment
        if (typeof source !== 'string' || context.resolveImport === undefined || !/^\.{1,2}\//.test(source)) {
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
        if (node === null) {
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
                    (grandparent.type === 'Property' && grandparent.value === parent && grandparent.parent.type === 'ObjectPattern') ||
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
        'concat': [1, Infinity], 'padEnd': [1, 2], 'padStart': [1, 2], 'repeat': [1, 1], 'replace': [2, 2],
        'replaceAll': [2, 2], 'slice': [0, 2], 'substring': [1, 2], 'toLowerCase': [0, 0], 'toReversed': [0, 0], 'toSorted': [0, 1],
        'toSpliced': [1, Infinity], 'toUpperCase': [0, 0], 'trim': [0, 0], 'trimEnd': [0, 0], 'trimStart': [0, 0]
    };

    // Is a "replace" call used for its effect? A replacer function may be called for its side effects, and a DOM token
    // list's "replace" method (e.g. "element.classList.replace(a, b)") modifies the list.
    const isEffectfulReplace = (callee, args) => {
        const object = skipChain(callee.object);
        const objectName = object.type === 'MemberExpression' ? getStaticName(object) : object.name;
        return isFunction(args[1]) || objectName === 'classList';
    };
    const functions = ['parseInt', 'parseFloat', 'String', 'Number', 'Boolean', 'isNaN', 'isFinite', 'encodeURIComponent',
        'decodeURIComponent', 'encodeURI', 'decodeURI'];
    const validators = ['encodeURIComponent', 'decodeURIComponent', 'encodeURI', 'decodeURI', 'JSON.stringify'];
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
            if (functions.includes(callee.name) && isGlobalRef(context, callee)) {
                ({name} = callee);
            } else if (callee.type === 'MemberExpression') {
                const property = getStaticName(callee);
                const objectName = callee.object.type === 'Identifier' ? callee.object.name : null;
                if (objectName !== null && Object.hasOwn(staticMethods, objectName) && isGlobalRef(context, callee.object)) {
                    if (staticMethods[objectName] === null || staticMethods[objectName].includes(property)) {
                        name = `${objectName}.${property}`;
                    }
                } else if (Object.hasOwn(methods, property) && callee.object.type !== 'ThisExpression' && callee.object.type !== 'Super' &&
                    expr.arguments.length >= methods[property][0] && expr.arguments.length <= methods[property][1] &&
                    !((property === 'replace' || property === 'replaceAll') && isEffectfulReplace(callee, expr.arguments))) {
                    name = property;
                }
            }

            // A call of a function that throws for an invalid argument may be made in a try block to find out whether it throws
            const {parent} = node;
            const isTry = parent.type === 'BlockStatement' && parent.parent.type === 'TryStatement' && parent.parent.block === parent;
            if (name !== null && !(isTry && validators.includes(name))) {
                context.report(expr, `The result of '${name}' is unused - it does not modify its arguments or object.`);
            }
        }
    };
});


// Is a variable definition exported by its declaration (e.g. "export const a = 1", "export function b() {}")?
function isExported(def) {
    let {parent} = def.node;
    if (def.type === 'Variable') {
        ({parent} = parent);
    } else if (def.type !== 'FunctionName' && def.type !== 'ClassName') {
        return false;
    }
    return parent.type === 'ExportNamedDeclaration' || parent.type === 'ExportDefaultDeclaration';
}


rule('no-unused-vars', 'Disallow unused variables', (context) => {
    // Get the function or class nodes that a variable is defined as (for self-reference detection)
    const getOwnNodes = (variable) => {
        const ownNodes = [];
        for (const def of variable.defs) {
            if (def.type === 'FunctionName' || def.type === 'ClassName') {
                ownNodes.push(def.node);
            } else if (def.type === 'Variable' && def.node.init !== null &&
                (isFunction(def.node.init) || def.node.init.type === 'ClassExpression')) {
                ownNodes.push(def.node.init);
            }
        }
        return ownNodes;
    };

    // Is a read reference a "read for itself" (e.g. "a++", "a += 1", "a = a + 1" in statement position)?
    const isReadForItself = (ref, variable) => {
        const {parent} = ref.identifier;
        if (ref.isWrite) {
            return (parent.type === 'UpdateExpression' && isUnusedExpression(parent)) ||
                (parent.type === 'AssignmentExpression' && !['&&=', '||=', '??='].includes(parent.operator) && isUnusedExpression(parent));
        }
        for (let current = ref.identifier; current.parent !== null; current = current.parent) {
            const assign = current.parent;
            const isAssigned = assign.type === 'AssignmentExpression' && assign.right === current && assign.left.type === 'Identifier' &&
                context.getReference(assign.left).resolved === variable && isUnusedExpression(assign);

            // A function that is assigned to the variable can only be called by reading the variable (e.g. "a = () => a")
            if (isFunction(current)) {
                return isAssigned && assign.operator === '=';
            }

            // The assignment's value can't be used later if it isn't in a loop or a nested function
            if (isAssigned) {
                return context.getReference(assign.left).from.variableScope === variable.scope.variableScope && !isInLoop(assign);
            }
        }
        return false;
    };

    // Is a node in a loop (in the same function)?
    const isInLoop = (node) => {
        for (let current = node; current !== null && !isFunction(current); current = current.parent) {
            if (isJumpTarget(current, 'ContinueStatement')) {
                return true;
            }
        }
        return false;
    };

    // Is a reference a for-in/for-of loop variable whose loop body starts with a return (e.g. "for (x in obj) return true")?
    const isForInOfReturn = (ref) => {
        let loop = ref.identifier.parent;
        if (loop.type === 'VariableDeclarator') {
            loop = loop.parent.parent;
        }
        if (loop.type !== 'ForInStatement' && loop.type !== 'ForOfStatement') {
            return false;
        }
        const stmt = loop.body.type === 'BlockStatement' ? loop.body.body[0] : loop.body;
        return stmt !== undefined && stmt.type === 'ReturnStatement';
    };

    const isUsed = (variable) => {
        if (variable.defs.some(isExported)) {
            return true;
        }
        let ownNodes = null;
        for (const ref of variable.references) {
            if (ref.isExport || isForInOfReturn(ref)) {
                return true;
            }
            if (ref.isRead) {
                ownNodes ??= getOwnNodes(variable);
                if (!ownNodes.some((ownNode) => isInside(ref.identifier, ownNode)) && !isReadForItself(ref, variable)) {
                    return true;
                }
            }
        }
        return false;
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
                for (let node = def.name; (def.type === 'Parameter' || def.type === 'CatchClause') && node !== def.node;
                    node = node.parent) {
                    hasDefault ||= node.parent.type === 'AssignmentPattern' && node.parent.left === node;
                }
                const scopeWrites = writes.filter((ref) => ref.from.variableScope === scope.variableScope);
                context.report(
                    scopeWrites.length !== 0 ? scopeWrites.at(-1).identifier : def.name,
                    `'${variable.name}' is ${writes.length !== 0 || hasDefault ? 'assigned a value' : 'defined'} but never used.${suffix}`
                );
            }

            // Globals declared by "global" directive comments
            for (const [name, {setting, comments}] of context.commentGlobals) {
                const variable = context.scopeManager.globalScope.variables.get(name);
                if (setting !== 'off' && (variable === undefined || !isUsed(variable))) {
                    context.report(globalCommentName(comments[0], name), `'${name}' is defined but never used.`);
                }
            }
        }
    };
});


// Get the code path root of a scope - the function, class static block, class field initializer, or Program node
function getCodePathRoot(scope) {
    let current = scope;
    while (current.type !== 'function' && current.type !== 'class-static-block' && current.type !== 'class-field-initializer' &&
        current.parent !== null) {
        current = current.parent;
    }
    return current.node;
}


rule('no-useless-assignment', 'Disallow variable assignments when the value is not used', (context) => {
    // The liveness analysis state - live variable sets are bit sets of the analyzed variables
    let bits = null;
    let returnLive = 0;
    let throwLive = 0;
    let jumpLive = 0;
    let chainLive = 0;
    let inTry = false;
    const breaks = new Map();
    const continues = new Map();
    const deadAssignments = new Map();

    // Each "walk" function returns the live variables before a node given the live variables after it (reverse evaluation)
    const walkList = (statements, live) => {
        let result = live;
        for (let ix = statements.length - 1; ix >= 0; ix--) {
            result = walk(statements[ix], result);
        }
        return result;
    };

    // Walk a condition, given the live variables when it's true and when it's false
    const walkTest = (node, whenTrue, whenFalse) => {
        if (node.type === 'LogicalExpression' && node.operator === '&&') {
            return walkTest(node.left, walkTest(node.right, whenTrue, whenFalse), whenFalse);
        }
        if (node.type === 'LogicalExpression' && node.operator === '||') {
            return walkTest(node.left, whenTrue, walkTest(node.right, whenTrue, whenFalse));
        }
        return walk(node, whenTrue | whenFalse);
    };

    // Walk an assignment target - "isRecorded" is false for targets that don't assign (for-in/of and catch parameters)
    const walkTarget = (target, live, isRecorded) => {
        switch (target.type) {
        case 'Identifier': {
            const bit = isRecorded ? bits.get(context.getReference(target).resolved) : undefined;
            if (bit === undefined) {
                return live;
            }
            if (!inTry) {
                deadAssignments.set(target, (live & bit) === 0);
            }
            return live & ~bit;
        }
        case 'ObjectPattern':
            return target.properties.reduceRight((result, prop) => {
                if (prop.type === 'RestElement') {
                    return walkTarget(prop.argument, result, isRecorded);
                }
                const before = walkTarget(prop.value, result, isRecorded);
                return prop.computed ? walk(prop.key, before) : before;
            }, live);
        case 'ArrayPattern':
            return target.elements.reduceRight((result, elem) => (elem === null ? result : walkTarget(elem, result, isRecorded)), live);
        case 'RestElement':
            return walkTarget(target.argument, live, isRecorded);
        case 'AssignmentPattern': {
            const before = walkTarget(target.left, live, isRecorded);
            return before | walk(target.right, before);
        }
        default:
            return walk(target, live);
        }
    };

    // Walk a loop twice - the first pass computes the live variables at the back edge
    const walkLoop = (node, live) => {
        breaks.set(node, live);
        const exit = node.test !== undefined && isAlwaysTrue(node.test) ? 0 : live;
        const walkIteration = (head) => {
            switch (node.type) {
            case 'WhileStatement':
                continues.set(node, head);
                return walkTest(node.test, walk(node.body, head), exit);
            case 'DoWhileStatement': {
                const testLive = walkTest(node.test, head, exit);
                continues.set(node, testLive);
                return walk(node.body, testLive);
            }
            case 'ForStatement': {
                const updateLive = node.update === null ? head : walk(node.update, head);
                continues.set(node, updateLive);
                const bodyLive = walk(node.body, updateLive);
                return node.test === null ? bodyLive : walkTest(node.test, bodyLive, exit);
            }
            default: {
                continues.set(node, head);
                const {left} = node;
                const target = left.type === 'VariableDeclaration' ? left.declarations[0].id : left;
                return live | walkTarget(target, walk(node.body, head), false);
            }
            }
        };
        let head = walkIteration(0);
        if (head !== 0) {
            head = walkIteration(head);
        }
        if (node.type === 'ForStatement') {
            return node.init === null ? head : walk(node.init, head);
        }
        return node.type === 'ForInStatement' || node.type === 'ForOfStatement' ? walk(node.right, head) : head;
    };

    const walkSwitch = (node, live) => {
        breaks.set(node, live);
        const {cases} = node;
        const caseLive = [];
        let next = live;
        for (let ix = cases.length - 1; ix >= 0; ix--) {
            next = walkList(cases[ix].consequent, next);
            caseLive[ix] = next;
        }
        const defaultIndex = cases.findIndex((switchCase) => switchCase.test === null);
        let dispatch = defaultIndex === -1 ? live : caseLive[defaultIndex];
        for (let ix = cases.length - 1; ix >= 0; ix--) {
            if (cases[ix].test !== null) {
                dispatch = walk(cases[ix].test, caseLive[ix] | dispatch);
            }
        }
        return walk(node.discriminant, dispatch);
    };

    // Get the live variables at the targets of the break and continue statements within a node that leave a try statement
    const getJumpOutLive = (node, tryNode) => {
        if (node.type === 'BreakStatement' || node.type === 'ContinueStatement') {
            const target = getJumpTarget(node);
            return target.start < tryNode.start ? (node.type === 'BreakStatement' ? breaks : continues).get(target) | jumpLive : 0;
        }
        let result = 0;
        if (!isFunction(node)) {
            forEachChild(node, (child) => {
                result |= getJumpOutLive(child, tryNode);
            });
        }
        return result;
    };

    // Walk a try statement - the catch block is entered from the start and the end of the try block (and throw statements),
    // and the finally block is entered from everywhere, and exits to wherever the try and catch blocks were going
    const walkTry = (node, live) => {
        const saved = [returnLive, throwLive, jumpLive, inTry];
        let after = live;
        if (node.finalizer !== null) {
            const jumpOutLive = getJumpOutLive(node.block, node) | (node.handler === null ? 0 : getJumpOutLive(node.handler, node));
            after = walk(node.finalizer, live | returnLive | throwLive | jumpOutLive);
            returnLive = after;
            throwLive = after;
            jumpLive |= after;

            // An exception in the catch block enters the finally block
            inTry = true;
        }
        if (node.handler !== null) {
            const {param, body} = node.handler;
            const catchLive = walk(body, after) | (node.finalizer === null ? 0 : after);
            throwLive = param === null ? catchLive : walkTarget(param, catchLive, false);
        }
        inTry = true;
        const blockLive = walk(node.block, node.handler === null ? after : after | throwLive) | throwLive;
        [returnLive, throwLive, jumpLive, inTry] = saved;
        return blockLive;
    };

    const walk = (node, live) => {
        switch (node.type) {
        case 'Identifier': {
            const ref = context.getReference(node);
            const bit = ref?.isRead ? bits.get(ref.resolved) : undefined;
            return bit === undefined ? live : live | bit;
        }
        case 'Literal':
        case 'FunctionDeclaration':
        case 'FunctionExpression':
        case 'ArrowFunctionExpression':
        case 'StaticBlock':
            return live;
        case 'MemberExpression': {
            // A non-computed property is not a reference - an optional member skips the rest of its chain if its object
            // is nullish
            const result = node.computed ? walk(node.property, live) : live;
            return walk(node.object, node.optional ? result | chainLive : result);
        }
        case 'PropertyDefinition':
            return node.computed ? walk(node.key, live) : live;
        case 'BlockStatement':
            return walkList(node.body, live);
        case 'VariableDeclaration':
            return node.declarations.reduceRight(
                (result, decl) => (decl.init === null ? result : walk(decl.init, walkTarget(decl.id, result, true))), live
            );
        case 'AssignmentExpression': {
            // A member expression target is evaluated before the value
            const isMember = node.left.type === 'MemberExpression';
            const before = walk(node.right, isMember ? live : walkTarget(node.left, live, true));
            if (node.operator === '=') {
                return isMember ? walk(node.left, before) : before;
            }
            return walk(node.left, ['&&=', '||=', '??='].includes(node.operator) ? before | live : before);
        }
        case 'UpdateExpression':
            return walk(node.argument, node.argument.type === 'Identifier' ? walkTarget(node.argument, live, true) : live);
        case 'LogicalExpression':
            return walk(node.left, live | walk(node.right, live));
        case 'ConditionalExpression':
        case 'IfStatement':
            return walkTest(node.test, walk(node.consequent, live), node.alternate === null ? live : walk(node.alternate, live));
        case 'ReturnStatement':
            return node.argument === null ? returnLive : walk(node.argument, returnLive);
        case 'ThrowStatement':
            return walk(node.argument, throwLive);
        case 'BreakStatement':
            return breaks.get(getJumpTarget(node)) | jumpLive;
        case 'ContinueStatement':
            return continues.get(getJumpTarget(node)) | jumpLive;
        case 'YieldExpression': {
            const after = live | returnLive | throwLive;
            return node.argument === null ? after : walk(node.argument, after);
        }
        case 'LabeledStatement':
            breaks.set(node, live);
            return walk(node.body, live);
        case 'WhileStatement':
        case 'DoWhileStatement':
        case 'ForStatement':
        case 'ForInStatement':
        case 'ForOfStatement':
            return walkLoop(node, live);
        case 'SwitchStatement':
            return walkSwitch(node, live);
        case 'TryStatement':
            return walkTry(node, live);
        case 'ChainExpression': {
            const saved = chainLive;
            chainLive = live;
            const result = walk(node.expression, live);
            chainLive = saved;
            return result;
        }
        default: {
            // Walk the children in reverse - an optional member or call skips the rest of its chain if its object or callee
            // (the first child) is nullish
            let result = live;
            const keys = getChildKeys(node.type);
            for (let ixKey = keys.length - 1; ixKey >= 0; ixKey--) {
                const child = node[keys[ixKey]];
                if (Array.isArray(child)) {
                    for (let ix = child.length - 1; ix >= 0; ix--) {
                        if (child[ix] !== null) {
                            result = walk(child[ix], result);
                        }
                    }
                } else if (child !== null && child !== undefined) {
                    result = walk(child, ixKey === 0 && node.optional ? result | chainLive : result);
                }
            }
            return result;
        }
        }
    };

    return {
        'Program:exit': () => {
            // Group the variables that are assigned and read only in their own code path by code path root
            const roots = new Map();
            const getRoot = (scope) => {
                if (!roots.has(scope)) {
                    roots.set(scope, getCodePathRoot(scope));
                }
                return roots.get(scope);
            };
            const groups = new Map();
            for (const variable of context.scopeManager.variables) {
                const root = getRoot(variable.scope);
                let hasRead = false;
                let hasWrite = false;
                let isCandidate = true;
                for (const ref of variable.references) {
                    if (ref.isRead) {
                        hasRead = true;
                        isCandidate &&= getRoot(ref.from) === root;
                    }
                    hasWrite ||= ref.isWrite;
                    isCandidate &&= !ref.isExport;
                }
                if (hasRead && hasWrite && isCandidate && !variable.defs.some(isExported)) {
                    if (!groups.has(root)) {
                        groups.set(root, []);
                    }
                    groups.get(root).push(variable);
                }
            }

            // Compute the liveness of each code path's variables (up to 31 at a time)
            for (const [root, variables] of groups) {
                for (let ix = 0; ix < variables.length; ix += 31) {
                    bits = new Map(variables.slice(ix, ix + 31).map((variable, bitIndex) => [variable, 1 << bitIndex]));
                    if (root.type === 'Program' || root.type === 'StaticBlock') {
                        walkList(root.body, 0);
                    } else {
                        // A class field initializer's code path is its expression
                        walk(isFunction(root) ? root.body : root, 0);
                    }
                }
            }
            for (const [ident, isDead] of deadAssignments) {
                if (isDead && isReachable(ident)) {
                    context.report(ident, `The value assigned to '${ident.name}' is not used in subsequent statements.`);
                }
            }
        }
    };
});


rule('no-useless-backreference', 'Disallow useless backreferences in regular expressions', (context) => {
    const getPath = (node) => {
        const path = [];
        for (let current = node; current !== null; current = current.parent) {
            path.push(current);
        }
        return path;
    };
    const disjunctive = 'which is in another alternative';
    const getProblem = (backref, backrefPath, group) => {
        if (backrefPath.includes(group)) {
            return 'from within that group';
        }

        // Find the lowest common ancestor
        const groupPath = getPath(group);
        let ixBackref = backrefPath.length - 1;
        let ixGroup = groupPath.length - 1;
        do {
            ixBackref--;
            ixGroup--;
        } while (backrefPath[ixBackref] === groupPath[ixGroup]);
        const groupCut = groupPath.slice(0, ixGroup + 1);
        const isBackward = groupPath.slice(ixGroup + 1).find((node) => node.type === 'Assertion')?.lookbehind;
        if (groupCut.at(-1).type === 'Alternative') {
            return disjunctive;
        }
        if (!isBackward && backref.end <= group.start) {
            return 'which appears later in the pattern';
        }
        if (isBackward && group.end <= backref.start) {
            return 'which appears before in the same lookbehind';
        }
        if (groupCut.some((node) => node.type === 'Assertion' && node.negate)) {
            return 'which is in a negative lookaround';
        }
        return null;
    };
    const check = (node, pattern, flags) => {
        const parsed = parseRegExp(pattern, flags);
        for (const backref of parsed?.backrefs ?? []) {
            const {ref} = backref;
            const groups = typeof ref === 'number' ? [parsed.groups[ref - 1]] : parsed.groups.filter((group) => group.name === ref);
            const backrefPath = getPath(backref);
            const problems = groups.map((group) => [getProblem(backref, backrefPath, group), group]);
            if (problems.some(([problem]) => problem === null)) {
                continue;
            }
            const sameDisjunction = problems.filter(([problem]) => problem !== disjunctive);
            const [[problem, group], ...other] = sameDisjunction.length !== 0 ? sameDisjunction : problems;
            let otherGroups = '';
            if (other.length === 1) {
                otherGroups = ' and another group';
            } else if (other.length > 1) {
                otherGroups = ` and other ${other.length} groups`;
            }
            const backrefRaw = pattern.slice(backref.start, backref.end);
            const groupRaw = pattern.slice(group.start, group.end);
            context.report(
                node, `Backreference '${backrefRaw}' will be ignored. It references group '${groupRaw}'${otherGroups} ${problem}.`
            );
        }
    };
    const getString = (node) => {
        if (node?.type === 'Literal' && typeof node.value === 'string') {
            return node.value;
        }
        return node?.type === 'TemplateLiteral' && node.expressions.length === 0 ? node.quasis[0].value.cooked : null;
    };
    const checkCall = (node) => {
        const [patternArg, flagsArg] = node.arguments;
        const pattern = getString(patternArg);
        if (pattern !== null && isGlobalFunction(context, node.callee, ['RegExp'])) {
            check(node, pattern, getString(flagsArg) ?? '');
        }
    };
    return {
        'Literal': (node) => {
            if (node.regex !== undefined) {
                check(node, node.regex.pattern, node.regex.flags);
            }
        },
        'CallExpression': checkCall,
        'NewExpression': checkCall
    };
});


// Is a ".call()" or ".apply()" call's "this" argument the called function's object (or null/undefined for a non-member)?
function isSameThisArg(callee, thisArg) {
    const applied = skipChain(callee.object);
    if (applied.type !== 'MemberExpression') {
        return (thisArg.type === 'Literal' && thisArg.value === null) || (thisArg.type === 'Identifier' && thisArg.name === 'undefined') ||
            (thisArg.type === 'UnaryExpression' && thisArg.operator === 'void');
    }

    // Compare the expressions' tokens - their syntax, including inner (but not outer) parentheses
    const getTokensKey = (node) => JSON.stringify(
        Object.fromEntries(Object.entries(node).filter(([key]) => key !== 'parenthesized')),
        (key, value) => {
            if (key === 'start' || key === 'end' || key === 'parent') {
                return undefined;
            }
            return typeof value === 'bigint' ? `${value}n` : value;
        }
    );
    return getTokensKey(skipChain(applied.object)) === getTokensKey(skipChain(thisArg));
}


rule('no-useless-call', 'Disallow unnecessary calls to `.call()` and `.apply()`', (context) => ({
    'CallExpression': (node) => {
        const callee = skipChain(node.callee);
        if (callee.type !== 'MemberExpression' || callee.computed || callee.property.type !== 'Identifier') {
            return;
        }
        const {name} = callee.property;
        const args = node.arguments;
        if (((name === 'call' && args.length >= 1) || (name === 'apply' && args.length === 2 && args[1].type === 'ArrayExpression')) &&
            isSameThisArg(callee, args[0])) {
            context.report(node, `Unnecessary '.${name}()'.`);
        }
    }
}));


rule('no-useless-catch', 'Disallow unnecessary `catch` clauses', (context) => ({
    'CatchClause': (node) => {
        const [first] = node.body.body;
        if (node.param?.type === 'Identifier' && first?.type === 'ThrowStatement' && first.argument.type === 'Identifier' &&
            first.argument.name === node.param.name) {
            if (node.parent.finalizer === null) {
                context.report(node.parent, 'Unnecessary try/catch wrapper.');
            } else {
                context.report(node, 'Unnecessary catch clause.');
            }
        }
    }
}));


rule('no-useless-computed-key', 'Disallow unnecessary computed property keys in objects and classes', (context) => {
    const check = (node) => {
        const {key} = node;
        if (!node.computed || key.type !== 'Literal' || (typeof key.value !== 'number' && typeof key.value !== 'string')) {
            return;
        }

        // Computed "__proto__", "constructor", and "prototype" keys differ from their non-computed forms
        let isUseless;
        if (node.type === 'Property') {
            isUseless = node.parent.type !== 'ObjectExpression' || key.value !== '__proto__';
        } else if (node.static) {
            isUseless = key.value !== 'prototype' && (node.type === 'MethodDefinition' || key.value !== 'constructor');
        } else {
            isUseless = key.value !== 'constructor';
        }
        if (isUseless) {
            context.report(node, `Unnecessarily computed property [${context.getText(key)}] found.`);
        }
    };
    return handleTypes(['Property', 'MethodDefinition', 'PropertyDefinition'], check);
});


rule('no-useless-concat', 'Disallow unnecessary concatenation of literals or template literals', (context) => {
    const isConcatenation = (node) => node.type === 'BinaryExpression' && node.operator === '+';
    const isString = (node) => (node.type === 'Literal' && typeof node.value === 'string') || node.type === 'TemplateLiteral';
    return {
        'BinaryExpression': (node) => {
            let {left, right} = node;
            while (isConcatenation(left)) {
                ({right: left} = left);
            }
            while (isConcatenation(right)) {
                ({left: right} = right);
            }
            if (!isConcatenation(node) || !isString(left) || !isString(right) ||
                context.getLocation(left.end).line !== context.getLocation(right.start).line) {
                return;
            }

            const start = findToken(context, '+', left.end);
            context.report({start, 'end': start + 1}, 'Unexpected string concatenation of literals.');
        }
    };
});


rule('no-useless-constructor', 'Disallow unnecessary constructors', (context) => {
    // Does a constructor parameter pass through to the same super() argument?
    const isSameIdentifier = (param, arg) => param.type === 'Identifier' && arg.type === 'Identifier' && param.name === arg.name;
    const isPassThrough = (param, arg) => isSameIdentifier(param, arg) ||
        (param.type === 'RestElement' && arg.type === 'SpreadElement' && isSameIdentifier(param.argument, arg.argument));
    return {
        'MethodDefinition': (node) => {
            if (node.kind !== 'constructor') {
                return;
            }
            const {params, 'body': {body}} = node.value;
            let isUseless = body.length === 0;
            if (node.parent.parent.superClass !== null) {
                // Only a super() call with the same arguments (or "...arguments")
                const [stmt] = body;
                const args = body.length === 1 && stmt.type === 'ExpressionStatement' && stmt.expression.type === 'CallExpression' &&
                    stmt.expression.callee.type === 'Super' ? stmt.expression.arguments : null;
                isUseless = args !== null && params.every((param) => param.type === 'Identifier' || param.type === 'RestElement') && (
                    (args.length === 1 && args[0].type === 'SpreadElement' && args[0].argument.type === 'Identifier' &&
                        args[0].argument.name === 'arguments') ||
                    (params.length === args.length && params.every((param, ix) => isPassThrough(param, args[ix])))
                );
            }
            if (isUseless) {
                context.report({'start': node.start, 'end': node.key.end}, 'Useless constructor.');
            }
        }
    };
});


rule('no-useless-escape', 'Disallow unnecessary escape characters', (context) => {
    const stringEscapes = '\\nrvtbfux\n\r\u2028\u2029';
    const generalEscapes = '\\bcdDfnpPrsStvwWxu0123456789]';
    const nonClassEscapes = `${generalEscapes}^/.$*+?[{}|()Bk`;
    const classSetEscapes = `${generalEscapes}q/[{}|()-`;
    const doublePunctuators = '!#$%&*+,.:;<=>?@^`~';
    const report = (pos, escaped) => {
        context.report({'start': pos, 'end': pos + 1}, `Unnecessary escape character: \\${escaped}.`);
    };
    const checkString = (start, end, quote) => {
        const {source} = context;
        const text = source.slice(start, end);
        if (!text.includes('\\')) {
            return;
        }
        for (const {0: escape, index} of text.matchAll(/\\\D/gu)) {
            const pos = start + index;
            const [, char] = escape;
            let isUseless = !stringEscapes.includes(char);
            if (quote === '`' && char === '$') {
                isUseless = source[pos + 2] !== '{';
            } else if (quote === '`' && char === '{') {
                isUseless = source[pos - 1] !== '$';
            }
            if (isUseless && char !== quote) {
                report(pos, escape.slice(1));
            }
        }
    };
    const checkRegExp = (node) => {
        const {pattern, flags} = node.regex;
        const isSets = flags.includes('v');
        for (const {start, end, value, cls} of parseRegExp(pattern, flags).characters) {
            const escaped = pattern.slice(start + 1, end);
            if (pattern[start] !== '\\' || escaped !== String.fromCodePoint(value)) {
                continue;
            }
            let allowed = nonClassEscapes;
            if (cls !== null) {
                allowed = isSets ? classSetEscapes : generalEscapes;
            }
            if (allowed.includes(escaped) || (cls !== null && (
                (escaped === '^' && cls.start + 1 === start) ||
                (!isSets && escaped === '-' && cls.start + 1 !== start && end !== cls.end - 1) ||
                (isSets && doublePunctuators.includes(escaped) && (pattern[end] === escaped ||
                    (pattern[start - 1] === escaped && (escaped !== '^' || !cls.negate || cls.start + 1 < start - 1))))
            ))) {
                continue;
            }
            report(node.start + 1 + start, escaped);
        }
    };
    return {
        'Literal': (node) => {
            if (typeof node.value === 'string') {
                checkString(node.start, node.end, node.raw[0]);
            } else if (node.regex !== undefined) {
                checkRegExp(node);
            }
        },
        'TemplateLiteral': (node) => {
            if (node.parent.type !== 'TaggedTemplateExpression' || node.parent.quasi !== node) {
                for (const quasi of node.quasis) {
                    checkString(quasi.start, quasi.end, '`');
                }
            }
        }
    };
});


rule('no-useless-rename', 'Disallow renaming import, export, and destructured assignments to the same name', (context) => ({
    'ObjectPattern': (node) => {
        for (const prop of node.properties) {
            if (prop.type !== 'Property' || prop.shorthand || prop.computed) {
                continue;
            }
            const name = prop.key.name ?? prop.key.value;
            const value = prop.value.type === 'AssignmentPattern' ? prop.value.left : prop.value;
            if (value.type === 'Identifier' && value.name === name) {
                context.report(prop, `Destructuring assignment ${name} unnecessarily renamed.`);
            }
        }
    },
    'ImportSpecifier': (node) => {
        const name = node.imported.name ?? node.imported.value;
        if (node.imported.start !== node.local.start && name === node.local.name) {
            context.report(node, `Import ${name} unnecessarily renamed.`);
        }
    },
    'ExportSpecifier': (node) => {
        const name = node.local.name ?? node.local.value;
        if (node.local.start !== node.exported.start && name === (node.exported.name ?? node.exported.value)) {
            context.report(node, `Export ${name} unnecessarily renamed.`);
        }
    }
}));


rule('no-useless-return', 'Disallow redundant return statements', (context) => {
    // Is a node in a loop or a finally block (within its function)?
    const isInLoopOrFinally = (node) => {
        for (let current = node; !isFunction(current) && current.parent !== null; current = current.parent) {
            if (isJumpTarget(current, 'ContinueStatement') || current.parent.finalizer === current) {
                return true;
            }
        }
        return false;
    };

    // Scan the statements that would run if a "return;" were removed - returns true if one uses the return, a break's
    // target node if control jumps there, or false if control continues past the statements. In code that is only
    // reachable through the return ("dead"), breaks fall through to the next statement.
    const scan = (statements, state) => {
        for (const stmt of statements) {
            let result = false;
            if (stmt.type === 'BlockStatement') {
                result = scan(stmt.body, state);
            } else if (stmt.type === 'ReturnStatement' && stmt.argument === null) {
                state.dead = true;
            } else if (stmt.type === 'BreakStatement') {
                result = !state.dead && getJumpTarget(stmt);
            } else if (stmt.type !== 'FunctionDeclaration') {
                result = true;
            }
            if (result !== false) {
                return result;
            }
        }
        return false;
    };

    // Does any statement run after a "return;" (if it were removed) before the end of the function?
    const isUsed = (ret) => {
        const state = {'dead': true};
        for (let node = ret; node.parent !== null && !isFunction(node.parent);) {
            const {parent} = node;
            let result = false;
            if (parent.type === 'BlockStatement' || parent.type === 'Program') {
                result = scan(parent.body.slice(parent.body.indexOf(node) + 1), state);
            } else if (parent.type === 'SwitchCase') {
                // Fall through the following cases
                const {cases} = parent.parent;
                result = scan(parent.consequent.slice(parent.consequent.indexOf(node) + 1), state);
                for (let ix = cases.indexOf(parent) + 1; result === false && ix < cases.length; ix++) {
                    state.dead = false;
                    result = scan(cases[ix].consequent, state);
                }
                state.dead = false;
            } else if (parent.type === 'IfStatement') {
                const other = node === parent.consequent ? parent.alternate : parent.consequent;
                state.dead &&= other !== null && !canComplete(other);
            } else if (parent.type === 'LabeledStatement') {
                state.dead &&= !hasLabeledJump(parent.body, parent.label.name);
            } else if (parent.type === 'TryStatement') {
                // The finally block doesn't use a return in the try block
                if (node === parent.block) {
                    state.dead &&= parent.handler === null || !canComplete(parent.handler.body);
                } else {
                    result = parent.finalizer === null ? false : scan(parent.finalizer.body, state);
                    state.dead &&= !canComplete(parent.block);
                }
            }
            if (result === true) {
                return true;
            }
            node = result === false ? (parent.type === 'SwitchCase' ? parent.parent : parent) : result;
        }
        return false;
    };

    return {
        'ReturnStatement': (node) => {
            if (node.argument === null && !isInLoopOrFinally(node) && isReachable(node) && !isUsed(node)) {
                context.report(node, 'Unnecessary return statement.');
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


// Are two expressions the same reference, comparing computed keys exactly (e.g. "a[0]", but not "a.b" and "a['b']")?
function isSameExactReference(nodeA, nodeB) {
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
    case 'Literal':
        if (left.regex !== undefined || right.regex !== undefined) {
            return left.regex?.pattern === right.regex?.pattern && left.regex?.flags === right.regex?.flags;
        }
        return left.value === right.value;
    case 'MemberExpression':
        return left.computed === right.computed && isSameExactReference(left.object, right.object) &&
            isSameExactReference(left.property, right.property);
    default:
        return false;
    }
}


// The operators of operator assignment - the operands of commutative operators may be in either order
const commutativeOperators = new Set(['*', '&', '^', '|']);
const assignableOperators = new Set([...commutativeOperators, '+', '-', '/', '%', '<<', '>>', '>>>', '**']);


rule('operator-assignment', 'Require or disallow assignment operator shorthand where possible', (context) => ({
    'AssignmentExpression': (node) => {
        const {left, right} = node;
        if (node.operator === '=' && right.type === 'BinaryExpression' && assignableOperators.has(right.operator) &&
            (isSameExactReference(left, right.left) ||
                (commutativeOperators.has(right.operator) && isSameExactReference(left, right.right)))) {
            context.report(node, `Assignment (=) can be replaced with operator assignment (${right.operator}=).`);
        }
    }
}));


rule('prefer-arrow-callback', 'Require using arrow functions for callbacks', (context) => {
    // The stack of function "this", "super", and "new.target" usage
    const stack = [];
    const enter = () => {
        stack.push({'this': false, 'super': false, 'meta': false});
    };
    const markUsed = (key) => {
        if (stack.length !== 0) {
            stack.at(-1)[key] = true;
        }
    };

    // Is a function expression a callback argument (possibly bound), and is it bound to "this"?
    const getCallbackInfo = (node) => {
        const info = {'isCallback': false, 'isLexicalThis': false};
        let isBound = false;
        let current = node;
        let {parent} = node;
        while (parent.type === 'LogicalExpression' || parent.type === 'ChainExpression' ||
            (parent.type === 'ConditionalExpression' && parent.test !== current) ||
            (parent.type === 'MemberExpression' && parent.object === current && parent.property.type === 'Identifier' &&
                parent.property.name === 'bind')) {
            if (parent.type === 'MemberExpression') {
                const bind = parent.parent.type === 'ChainExpression' ? parent.parent : parent;
                if (bind.parent.type !== 'CallExpression' || bind.parent.callee !== bind) {
                    return info;
                }
                if (!isBound) {
                    isBound = true;
                    const {arguments: args} = bind.parent;
                    info.isLexicalThis = args.length === 1 && args[0].type === 'ThisExpression';
                }
                ({parent} = bind);
            }
            current = parent;
            ({parent} = parent);
        }
        info.isCallback = (parent.type === 'CallExpression' || parent.type === 'NewExpression') && parent.callee !== current;
        return info;
    };
    return {
        'FunctionDeclaration': enter,
        'FunctionDeclaration:exit': () => {
            stack.pop();
        },
        'FunctionExpression': enter,
        'FunctionExpression:exit': (node) => {
            const info = stack.pop();
            if (node.generator || info.super || info.meta) {
                return;
            }

            // Recursive functions and functions that use "arguments" are allowed
            const scope = context.scopeManager.nodeScopes.get(node);
            if (node.id !== null && scope.parent.variables.get(node.id.name).references.length !== 0) {
                return;
            }
            const argumentsVariable = scope.variables.get('arguments');
            if (argumentsVariable.references.length !== 0) {
                return;
            }
            const callback = getCallbackInfo(node);
            if (callback.isCallback && (!info.this || callback.isLexicalThis)) {
                context.report(node, 'Unexpected function expression.');
            }
        },
        'ThisExpression': () => markUsed('this'),
        'Super': () => markUsed('super'),
        'MetaProperty': (node) => {
            if (node.meta.name === 'new' && node.property.name === 'target') {
                markUsed('meta');
            }
        }
    };
});


rule('prefer-const', "Require 'const' declarations for variables that are never reassigned", (context) => {
    const rPattern = /^(?:.+?Pattern|RestElement|Property)$/;

    // Get the declarator or assignment expression of a write reference (through destructuring patterns)
    const getWriteHost = (ref) => {
        let node = ref.identifier.parent;
        while (rPattern.test(node.type)) {
            node = node.parent;
        }
        return node;
    };

    // Is an identifier in a destructuring assignment declared outside of a variable's scope (or a parameter)?
    const isOuterVariable = (ident, variable) => {
        const {resolved} = context.getReference(ident);
        let outer;
        for (let {scope} = variable; outer === undefined && scope !== null; scope = scope.parent) {
            if (scope !== variable.scope && resolved !== null && scope === resolved.scope) {
                return true;
            }
            outer = scope.variables.get(ident.name);
        }
        return outer !== undefined && outer.defs.some((def) => def.type === 'Parameter');
    };
    const hasMemberTarget = (node) => {
        switch (node.type) {
        case 'ObjectPattern':
            return node.properties.some((prop) => hasMemberTarget(prop.type === 'Property' ? prop.value : prop));
        case 'ArrayPattern':
            return node.elements.some((elem) => elem !== null && hasMemberTarget(elem));
        case 'AssignmentPattern':
            return hasMemberTarget(node.left);
        case 'RestElement':
            return hasMemberTarget(node.argument);
        default:
            return node.type === 'MemberExpression';
        }
    };

    // Get the identifier to report for a variable that should be const (or null)
    const getConstIdentifier = (variable) => {
        let writer = null;
        let isReadBeforeWrite = false;
        for (const ref of variable.references) {
            if (ref.isWrite) {
                if (writer !== null && writer.identifier !== ref.identifier) {
                    return null;
                }

                // Destructuring assignments that also assign outer variables or members can't be declarations
                const host = getWriteHost(ref);
                if (host.type === 'AssignmentExpression' &&
                    (getPatternIdentifiers(host.left).some((target) => isOuterVariable(target, variable)) || hasMemberTarget(host.left))) {
                    return null;
                }
                writer = ref;
            } else if (ref.isRead && writer === null) {
                isReadBeforeWrite = true;
            }
        }

        // The write must be in the variable's scope and able to become a declaration
        if (writer === null || writer.from !== variable.scope) {
            return null;
        }
        const host = getWriteHost(writer);
        if (host.type !== 'VariableDeclarator' && !(host.type === 'AssignmentExpression' && host.parent.type === 'ExpressionStatement' &&
            statementListTypes.includes(host.parent.parent.type))) {
            return null;
        }
        return isReadBeforeWrite ? variable.defs[0].name : writer.identifier;
    };

    return {
        'VariableDeclaration': (node) => {
            if (node.kind !== 'let' || (node.parent.type === 'ForStatement' && node.parent.init === node)) {
                return;
            }
            const scope = context.getScope(node.declarations[0].id);
            const variables = node.declarations.flatMap((decl) => getPatternIdentifiers(decl.id)).map(
                (ident) => scope.variables.get(ident.name)
            );
            for (const variable of variables) {
                const ident = getConstIdentifier(variable);
                if (ident !== null) {
                    context.report(ident, `'${variable.name}' is never reassigned. Use 'const' instead.`);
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
            // "using" declarations can't be destructured
            if (node.init !== null && node.parent.kind !== 'using' && node.parent.kind !== 'await using') {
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


// Is an expression a reference to a global path (e.g. ["Math", "pow"] for "Math.pow" or "window.Math.pow")? This follows
// aliases (e.g. "const {pow} = Math") like ESLint's ReferenceTracker. A global that is assigned anywhere is not tracked.
const globalObjectNames = new Set(['globalThis', 'self', 'window']);
// A variable's write references (cached, as a variable may have thousands of references)
const writeReferences = new WeakMap();

function getWriteReferences(variable) {
    let writes = writeReferences.get(variable);
    if (writes === undefined) {
        writes = variable.references.filter((ref) => ref.isWrite);
        writeReferences.set(variable, writes);
    }
    return writes;
}


function isTrackedGlobal(context, node, path, aliases = null) {
    switch (node.type) {
    case 'ChainExpression':
        return isTrackedGlobal(context, node.expression, path, aliases);
    case 'SequenceExpression':
        return isTrackedGlobal(context, node.expressions.at(-1), path, aliases);
    case 'LogicalExpression':
        return isTrackedGlobal(context, node.left, path, aliases) || isTrackedGlobal(context, node.right, path, aliases);
    case 'ConditionalExpression':
        return isTrackedGlobal(context, node.consequent, path, aliases) || isTrackedGlobal(context, node.alternate, path, aliases);
    case 'AssignmentExpression':
        return isTrackedGlobal(context, node.right, path, aliases);
    case 'MemberExpression':
        return path.length !== 0 && node.property.type !== 'PrivateIdentifier' && getStaticName(node) === path.at(-1) &&
            isTrackedGlobal(context, node.object, path.slice(0, -1), aliases);
    case 'Identifier': {
        const variable = context.getReference(node)?.resolved ?? null;
        if (variable === null || (aliases !== null && aliases.has(variable))) {
            return false;
        }
        if (variable.builtin) {
            return (path.length === 1 ? variable.name === path[0] : path.length === 0 && globalObjectNames.has(variable.name)) &&
                getWriteReferences(variable).length === 0;
        }

        // Is the variable an alias - is it assigned from the global path? (the variables being followed are skipped)
        const following = aliases ?? new Set();
        following.add(variable);
        const result = variable.defs.some((def) => isTrackedTarget(context, def.name, path, following)) ||
            getWriteReferences(variable).some((ref) => !variable.defs.some((def) => def.name === ref.identifier) &&
                isTrackedTarget(context, ref.identifier, path, following));
        following.delete(variable);
        return result;
    }
    default:
        return false;
    }
}


// Is a declaration or assignment target (identifier or pattern) assigned from a global path (see isTrackedGlobal)?
function isTrackedTarget(context, target, path, aliases) {
    const {parent} = target;
    switch (parent.type) {
    case 'VariableDeclarator':
        return parent.id === target && parent.init !== null && isTrackedGlobal(context, parent.init, path, aliases);
    case 'AssignmentExpression':
        return parent.left === target && isTrackedGlobal(context, parent.right, path, aliases);
    case 'AssignmentPattern':
        return parent.left === target &&
            (isTrackedGlobal(context, parent.right, path, aliases) || isTrackedTarget(context, parent, path, aliases));
    case 'Property':
        return parent.value === target && parent.parent.type === 'ObjectPattern' && path.length !== 0 &&
            getStaticName(parent) === path.at(-1) && isTrackedTarget(context, parent.parent, path.slice(0, -1), aliases);
    default:
        return false;
    }
}


rule('prefer-exponentiation-operator', 'Disallow the use of `Math.pow` in favor of the `**` operator', (context) => ({
    'CallExpression': (node) => {
        if (isTrackedGlobal(context, node.callee, ['Math', 'pow'])) {
            context.report(node, "Use the '**' operator instead of 'Math.pow'.");
        }
    }
}));


// The names of the numeric literal radixes
const radixNames = new Map([[2, 'binary'], [8, 'octal'], [16, 'hexadecimal']]);


rule(
    'prefer-numeric-literals',
    'Disallow `parseInt()` and `Number.parseInt()` in favor of binary, octal, and hexadecimal literals',
    (context) => {
        const isParseInt = (callee) => isGlobalRef(context, callee, 'parseInt') ||
            isGlobalMember(context, skipChain(callee), ['Number'], 'parseInt');
        return {
            'CallExpression': (node) => {
                if (node.arguments.length !== 2) {
                    return;
                }
                const [str, radix] = node.arguments;
                const isString = (str.type === 'Literal' && typeof str.value === 'string') ||
                    (str.type === 'TemplateLiteral' && str.expressions.length === 0);
                if (isString && radix.type === 'Literal' && radixNames.has(radix.value) && isParseInt(node.callee)) {
                    context.report(node, `Use ${radixNames.get(radix.value)} literals instead of ${context.getText(node.callee)}().`);
                }
            }
        };
    }
);


rule(
    'prefer-object-has-own',
    'Disallow use of `Object.prototype.hasOwnProperty.call()` and prefer use of `Object.hasOwn()`',
    (context) => ({
        'CallExpression': (node) => {
            const {callee} = node;
            if (callee.type !== 'MemberExpression' || callee.object.type !== 'MemberExpression' || getStaticName(callee) !== 'call' ||
                getStaticName(callee.object) !== 'hasOwnProperty') {
                return;
            }

            // The method must be from "{}", "Object", or "Object.prototype"
            const {object} = callee.object;
            const target = object.type === 'MemberExpression' && getStaticName(object) === 'prototype' ? object.object : object;
            if ((object.type !== 'ObjectExpression' || object.properties.length !== 0) &&
                (target.type !== 'Identifier' || target.name !== 'Object')) {
                return;
            }

            // The global "Object" must not be shadowed
            for (let scope = context.getScope(node); scope !== null; scope = scope.parent) {
                const variable = scope.variables.get('Object');
                if (variable !== undefined && !variable.builtin) {
                    return;
                }
            }
            context.report(node, "Use 'Object.hasOwn()' instead of 'Object.prototype.hasOwnProperty.call()'.");
        }
    })
);


rule(
    'prefer-object-spread',
    'Disallow using `Object.assign` with an object literal as the first argument and prefer the use of object spread instead',
    (context) => ({
        'CallExpression': (node) => {
            const args = node.arguments;
            if (args.length === 0 || args[0].type !== 'ObjectExpression' || args.some((arg) => arg.type === 'SpreadElement') ||
                !isTrackedGlobal(context, node.callee, ['Object', 'assign'])) {
                return;
            }

            // Accessors and "__proto__" properties don't spread the same as Object.assign
            if (args.length !== 1 && args.some((arg, ix) => arg.type === 'ObjectExpression' && arg.properties.some(
                (prop) => prop.type === 'Property' && (prop.kind !== 'init' || (ix !== 0 && getStaticName(prop) === '__proto__'))
            ))) {
                return;
            }
            if (args.length === 1) {
                context.report(node, 'Use an object literal instead of `Object.assign`. eg: `{ foo: bar }`.');
            } else {
                context.report(node, 'Use an object spread instead of `Object.assign` eg: `{ ...foo }`.');
            }
        }
    })
);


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


rule('prefer-regex-literals', 'Disallow use of the `RegExp` constructor in favor of regular expression literals', (context) => {
    const isStaticString = (node) => {
        if (node.type === 'TaggedTemplateExpression') {
            const tag = skipChain(node.tag);
            return node.quasi.expressions.length === 0 && tag.type === 'MemberExpression' && getStaticName(tag) === 'raw' &&
                isGlobalRef(context, tag.object, 'String');
        }
        return (node.type === 'Literal' && typeof node.value === 'string') ||
            (node.type === 'TemplateLiteral' && node.expressions.length === 0);
    };
    const check = (node) => {
        const args = node.arguments;
        if ((args.length === 1 || args.length === 2) && args.every(isStaticString) && isTrackedGlobal(context, node.callee, ['RegExp'])) {
            context.report(node, "Use a regular expression literal instead of the 'RegExp' constructor.");
        }
    };
    return {'CallExpression': check, 'NewExpression': check};
});


rule('prefer-rest-params', 'Require rest parameters instead of `arguments`', (context) => {
    const check = (node) => {
        // "arguments" can't be declared in modules (strict mode)
        const variable = context.scopeManager.nodeScopes.get(node).variables.get('arguments');
        for (const ref of variable.references) {
            const {identifier} = ref;
            const {parent} = identifier;
            if (parent.type !== 'MemberExpression' || parent.object !== identifier || parent.computed) {
                context.report(identifier, "Use the rest parameters instead of 'arguments'.");
            }
        }
    };
    return {'FunctionDeclaration:exit': check, 'FunctionExpression:exit': check};
});


rule('prefer-spread', 'Require spread operators instead of `.apply()`', (context) => ({
    'CallExpression': (node) => {
        const callee = skipChain(node.callee);
        const args = node.arguments;
        if (callee.type === 'MemberExpression' && getStaticName(callee) === 'apply' && args.length === 2 &&
            args[1].type !== 'ArrayExpression' && args[1].type !== 'SpreadElement' && isSameThisArg(callee, args[0])) {
            context.report(node, "Use the spread operator instead of '.apply()'.");
        }
    }
}));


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


// The built-in error types
const errorTypes = new Set([
    'Error', 'EvalError', 'RangeError', 'ReferenceError', 'SyntaxError', 'TypeError', 'URIError', 'AggregateError'
]);


rule('preserve-caught-error', 'Disallow losing originally caught error when re-throwing custom errors', (context) => {
    // Get the catch clause that contains a node (not crossing a function or static block)
    const getCatch = (node) => {
        let current = node;
        while (current !== null && current.type !== 'CatchClause' && !isFunction(current) && current.type !== 'StaticBlock') {
            current = current.parent;
        }
        return current?.type === 'CatchClause' ? current : null;
    };
    return {
        'ThrowStatement': (node) => {
            const catchNode = getCatch(node);
            const {argument} = node;
            if (catchNode === null || catchNode.param === null ||
                (argument.type !== 'NewExpression' && argument.type !== 'CallExpression') ||
                !(errorTypes.has(argument.callee.name) && isGlobalRef(context, argument.callee))) {
                return;
            }
            const {param} = catchNode;
            if (param.type !== 'Identifier') {
                context.report(catchNode, 'Re-throws cannot preserve the caught error as a part of it is being lost due to destructuring.');
                return;
            }

            // Get the "cause" option - unknown if spread or not an object
            const optionsIndex = argument.callee.name === 'AggregateError' ? 2 : 1;
            const spreadIndex = argument.arguments.findIndex((arg) => arg.type === 'SpreadElement');
            const options = argument.arguments[optionsIndex];
            if ((spreadIndex !== -1 && spreadIndex <= optionsIndex) || (options !== undefined &&
                (options.type !== 'ObjectExpression' || options.properties.some((prop) => prop.type === 'SpreadElement')))) {
                return;
            }
            const cause = options?.properties.findLast((prop) => getStaticName(prop) === 'cause');
            if (cause === undefined) {
                context.report(node, 'There is no `cause` attached to the symptom error being thrown.');
            } else if (cause.value.type !== 'Identifier' || cause.value.name !== param.name) {
                context.report(cause.value, 'The symptom error is being thrown with an incorrect `cause`.');
            } else {
                let scope = context.getScope(node);
                while (!scope.variables.has(param.name)) {
                    scope = scope.parent;
                }
                if (scope.node !== catchNode) {
                    context.report(
                        node, 'The caught error is being attached as `cause`, but is shadowed by a closer scoped redeclaration.'
                    );
                }
            }
        }
    };
});


rule('quotes', 'Enforce single quotes (double quotes allowed to avoid escaping)', (context) => ({
    'Literal': (node) => {
        if (typeof node.value !== 'string' || node.raw[0] !== '"' || node.raw.includes("'")) {
            return;
        }
        context.report(node, 'Strings must use singlequote.');
    }
}));


rule('radix', 'Enforce the use of the radix argument when using `parseInt()`', (context) => {
    const isValidRadix = (radix) => {
        let value;
        if (radix.type === 'Literal') {
            ({value} = radix);
        } else if (radix.type === 'UnaryExpression' && (radix.operator === '-' || radix.operator === '+') &&
            radix.argument.type === 'Literal' && typeof radix.argument.value === 'number') {
            value = radix.operator === '-' ? -radix.argument.value : radix.argument.value;
        } else {
            return !isGlobalRef(context, radix, 'undefined');
        }
        return Number.isInteger(value) && value >= 2 && value <= 36;
    };
    return {
        'CallExpression': (node) => {
            const callee = skipChain(node.callee);
            if (!isGlobalRef(context, callee, 'parseInt') && !isGlobalMember(context, callee, ['Number'], 'parseInt')) {
                return;
            }
            const args = node.arguments;
            const spreadIndex = args.findIndex((arg) => arg.type === 'SpreadElement');
            if (spreadIndex === 0 || spreadIndex === 1) {
                return;
            }
            if (args.length === 0) {
                context.report(node, 'Missing parameters.');
            } else if (args.length === 1) {
                context.report(node, 'Missing radix parameter.');
            } else if (!isValidRadix(args[1])) {
                context.report(node, 'Invalid radix parameter, must be an integer between 2 and 36.');
            }
        }
    };
});


rule('require-await', 'Disallow async functions which have no `await` expression', (context) => {
    // The stack of "has await" flags of functions
    const hasAwait = [];
    const enter = () => {
        hasAwait.push(false);
    };
    const exit = (fn) => {
        if (!hasAwait.pop() && fn.async && !fn.generator && (fn.body.type !== 'BlockStatement' || fn.body.body.length !== 0)) {
            const name = functionName(fn);
            context.report(functionHead(context, fn), `${name[0].toUpperCase()}${name.slice(1)} has no 'await' expression.`);
        }
    };
    const markAwait = () => {
        if (hasAwait.length !== 0) {
            hasAwait[hasAwait.length - 1] = true;
        }
    };
    return {
        ...handleTypes(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'], enter),
        ...handleTypes(['FunctionDeclaration:exit', 'FunctionExpression:exit', 'ArrowFunctionExpression:exit'], exit),
        'AwaitExpression': markAwait,
        'ForOfStatement': (node) => {
            if (node.await) {
                markAwait();
            }
        },
        'VariableDeclaration': (node) => {
            if (node.kind === 'await using') {
                markAwait();
            }
        }
    };
});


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


rule('strict', 'Require or disallow strict mode directives', (context) => {
    // Get the leading "use strict" statements of a statement list
    const getDirectives = (statements) => {
        const end = statements.findIndex((stmt) => stmt.type !== 'ExpressionStatement' || stmt.expression.type !== 'Literal' ||
            stmt.expression.value !== 'use strict');
        return end === -1 ? statements : statements.slice(0, end);
    };

    // Modules are strict mode code, so every "use strict" statement is unnecessary
    const message = "'use strict' is unnecessary inside of modules.";
    return {
        'Program': (node) => {
            for (const directive of getDirectives(node.body)) {
                context.report(directive, message);
            }
        },
        ...handleTypes(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'], (node) => {
            const directives = node.body.type === 'BlockStatement' ? getDirectives(node.body.body) : [];
            if (node.params.every((param) => param.type === 'Identifier')) {
                for (const directive of directives) {
                    context.report(directive, message);
                }
            } else if (directives.length !== 0) {
                // A parenthesized "use strict" (a real directive here is a syntax error)
                context.report(directives[0], "'use strict' directive inside a function with non-simple parameter list " +
                    'throws a syntax error since ES2016.');
                for (const directive of directives.slice(1)) {
                    context.report(directive, "Multiple 'use strict' directives.");
                }
            }
        })
    };
});


rule('symbol-description', 'Require symbol descriptions', (context) => ({
    'CallExpression': (node) => {
        if (node.arguments.length === 0 && isGlobalRef(context, node.callee, 'Symbol')) {
            context.report(node, 'Expected Symbol to have a description.');
        }
    }
}));


rule('use-isnan', 'Require calls to isNaN() when checking for NaN', (context) => {
    const isNaNNode = (node) => (node.type === 'SequenceExpression' ? isNaNNode(node.expressions[node.expressions.length - 1])
        : isGlobalRef(context, node, 'NaN') || isGlobalMember(context, skipChain(node), ['Number'], 'NaN'));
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


// The valid "typeof" results
const validTypes = new Set(['bigint', 'boolean', 'function', 'number', 'object', 'string', 'symbol', 'undefined']);


rule('valid-typeof', 'Enforce comparing typeof expressions against valid strings', (context) => {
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


rule('yoda', 'Require or disallow "Yoda" conditions', (context) => {
    // Is a node a literal, a negative number literal, or a template literal without expressions?
    const isLiteral = (node) => node.type === 'Literal' || (node.type === 'TemplateLiteral' && node.expressions.length === 0) ||
        (node.type === 'UnaryExpression' && node.operator === '-' && node.argument.type === 'Literal' &&
            ['number', 'bigint'].includes(typeof node.argument.value));
    return {
        'BinaryExpression': (node) => {
            if (comparisonOperators.has(node.operator) && isLiteral(node.left) && !isLiteral(node.right)) {
                context.report(node, `Expected literal to be on the right side of ${node.operator}.`);
            }
        }
    };
});


// Sort the rules by name
rules.sort((ruleA, ruleB) => ruleA.name.localeCompare(ruleB.name));
