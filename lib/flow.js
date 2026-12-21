// Licensed under the MIT License
// https://github.com/craigahobbs/simple-esm-lint/blob/main/LICENSE

/** @module lib/flow */

import {forEachChild, isFunction} from './ast.js';


/**
 * Determine if a statement can complete normally (i.e. execution can continue to the next statement)
 *
 * This is a structural analysis. Loops with a constant-true condition (or no condition) complete only via "break".
 * Break statements are assumed reachable.
 *
 * @param {Object} node - The statement node
 * @returns {boolean}
 */
export function canComplete(node) {
    switch (node.type) {
    case 'ReturnStatement':
    case 'ThrowStatement':
    case 'BreakStatement':
    case 'ContinueStatement':
        return false;
    case 'BlockStatement':
    case 'StaticBlock':
        return canCompleteList(node.body);
    case 'IfStatement':
        return node.alternate === null || canComplete(node.consequent) || canComplete(node.alternate);
    case 'LabeledStatement':
        return canComplete(node.body) || hasBreak(node.body, node.label.name, false);
    case 'WhileStatement':
    case 'ForStatement':
        return !isAlwaysTrue(node.test) || hasBreak(node.body, null, true);
    case 'DoWhileStatement':
        return ((canComplete(node.body) || hasLoopContinue(node)) && !isAlwaysTrue(node.test)) ||
            hasBreak(node.body, null, true);
    case 'SwitchStatement': {
        if (!node.cases.some((switchCase) => switchCase.test === null)) {
            return true;
        }
        const lastCase = node.cases[node.cases.length - 1];
        return canCompleteList(lastCase.consequent) || node.cases.some((switchCase) => switchCase.consequent.some(
            (stmt) => hasBreak(stmt, null, true)
        ));
    }
    case 'TryStatement':
        if (node.finalizer !== null && !canComplete(node.finalizer)) {
            return false;
        }
        return canComplete(node.block) || (node.handler !== null && canComplete(node.handler.body));
    default:
        return true;
    }
}


/**
 * Determine if a statement list can complete normally
 *
 * @param {Object[]} statements - The statement nodes
 * @returns {boolean}
 */
export function canCompleteList(statements) {
    return statements.every(canComplete);
}


/**
 * Is a loop test always true (missing or a truthy literal)?
 *
 * @param {?Object} test - The loop test expression
 * @returns {boolean}
 */
export function isAlwaysTrue(test) {
    return test === null || (test.type === 'Literal' && Boolean(test.value));
}


// Does a statement contain a break that exits a target statement (the label name, or unlabeled breaks if "unlabeled")?
function hasBreak(node, label, unlabeled) {
    return hasJump(node, 'BreakStatement', label, unlabeled);
}


/**
 * Does a loop's body contain a continue that targets the loop (unlabeled, or with any of the loop's labels)?
 *
 * @param {Object} loop - The loop statement
 * @returns {boolean}
 */
export function hasLoopContinue(loop) {
    let found = hasJump(loop.body, 'ContinueStatement', null, true);
    for (let labeled = loop.parent; !found && labeled.type === 'LabeledStatement'; labeled = labeled.parent) {
        found = hasJump(loop.body, 'ContinueStatement', labeled.label.name, false);
    }
    return found;
}


/**
 * Does a statement contain a break or continue with the given label?
 *
 * @param {Object} node - The statement to search
 * @param {string} label - The label name
 * @returns {boolean}
 */
export function hasLabeledJump(node, label) {
    return hasJump(node, 'BreakStatement', label, false) || hasJump(node, 'ContinueStatement', label, false);
}


function hasJump(node, type, label, unlabeled) {
    if (node.type === type) {
        return node.label === null ? unlabeled : node.label.name === label;
    }
    if (isFunction(node) || node.type === 'ClassDeclaration' || node.type === 'ClassExpression') {
        return false;
    }
    let found = false;
    const isTarget = isJumpTarget(node, type);
    forEachChild(node, (child) => {
        if (!found && child.type !== 'Identifier' && child.type !== 'Literal') {
            found = hasJump(child, type, label, unlabeled && !isTarget);
        }
    });
    return found;
}


/**
 * Is a node the target of an unlabeled break or continue (a loop, or a switch for break)?
 *
 * @param {Object} node - The AST node
 * @param {string} jumpType - The jump statement type - "BreakStatement" or "ContinueStatement"
 * @returns {boolean}
 */
export function isJumpTarget(node, jumpType) {
    const {type} = node;
    return type === 'ForStatement' || type === 'ForInStatement' || type === 'ForOfStatement' || type === 'WhileStatement' ||
        type === 'DoWhileStatement' || (jumpType === 'BreakStatement' && type === 'SwitchStatement');
}


/**
 * Collect the return statements of a function (excluding nested functions)
 *
 * @param {Object} fn - The function node
 * @returns {Object[]} The ReturnStatement nodes
 */
export function getReturnStatements(fn) {
    const returns = [];
    collectReturns(fn.body, returns);
    return returns;
}


function collectReturns(node, returns) {
    if (node.type === 'ReturnStatement') {
        returns.push(node);
    } else if (!isFunction(node) && node.type !== 'ClassDeclaration' && node.type !== 'ClassExpression') {
        forEachChild(node, (child) => collectReturns(child, returns));
    }
}


/**
 * Can execution reach the end of a function body (an implicit "return undefined")?
 *
 * @param {Object} fn - The function node
 * @returns {boolean}
 */
export function canReachEnd(fn) {
    return fn.body.type === 'BlockStatement' && canCompleteList(fn.body.body);
}


/**
 * Is a node structurally reachable within its function (no preceding statement in an enclosing statement list
 * can't complete)?
 *
 * @param {Object} node - The AST node
 * @returns {boolean}
 */
export function isReachable(node) {
    for (let child = node; !isFunction(child) && child.type !== 'StaticBlock' && child.parent !== null; child = child.parent) {
        const {parent} = child;
        const list = parent.type === 'SwitchCase' ? parent.consequent : parent.body;
        if (Array.isArray(list) && list.includes(child) && !canCompleteList(list.slice(0, list.indexOf(child)))) {
            return false;
        }
    }
    return true;
}


/**
 * Get the target statement of a break or continue (the labeled statement of a labeled break)
 *
 * @param {Object} node - The BreakStatement or ContinueStatement node
 * @returns {Object} The loop, switch, or labeled statement node
 */
export function getJumpTarget(node) {
    let target = node.parent;
    if (node.label === null) {
        while (!isJumpTarget(target, node.type)) {
            target = target.parent;
        }
        return target;
    }
    while (target.type !== 'LabeledStatement' || target.label.name !== node.label.name) {
        target = target.parent;
    }
    while (node.type === 'ContinueStatement' && target.type === 'LabeledStatement') {
        target = target.body;
    }
    return target;
}
