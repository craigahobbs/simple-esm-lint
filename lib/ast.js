// Licensed under the MIT License
// https://github.com/craigahobbs/simple-esm-lint/blob/main/LICENSE

/** @module lib/ast */


// The child keys of each ESTree node type, in source order (a map is faster than an object for lookup by type)
const visitorKeys = new Map(Object.entries({
    'ArrayExpression': ['elements'],
    'ArrayPattern': ['elements'],
    'ArrowFunctionExpression': ['params', 'body'],
    'AssignmentExpression': ['left', 'right'],
    'AssignmentPattern': ['left', 'right'],
    'AwaitExpression': ['argument'],
    'BinaryExpression': ['left', 'right'],
    'BlockStatement': ['body'],
    'BreakStatement': ['label'],
    'CallExpression': ['callee', 'arguments'],
    'CatchClause': ['param', 'body'],
    'ChainExpression': ['expression'],
    'ClassBody': ['body'],
    'ClassDeclaration': ['id', 'superClass', 'body'],
    'ClassExpression': ['id', 'superClass', 'body'],
    'ConditionalExpression': ['test', 'consequent', 'alternate'],
    'ContinueStatement': ['label'],
    'DebuggerStatement': [],
    'DoWhileStatement': ['body', 'test'],
    'EmptyStatement': [],
    'ExportAllDeclaration': ['exported', 'source', 'attributes'],
    'ExportDefaultDeclaration': ['declaration'],
    'ExportNamedDeclaration': ['declaration', 'specifiers', 'source', 'attributes'],
    'ExportSpecifier': ['local', 'exported'],
    'ExpressionStatement': ['expression'],
    'ForInStatement': ['left', 'right', 'body'],
    'ForOfStatement': ['left', 'right', 'body'],
    'ForStatement': ['init', 'test', 'update', 'body'],
    'FunctionDeclaration': ['id', 'params', 'body'],
    'FunctionExpression': ['id', 'params', 'body'],
    'Identifier': [],
    'IfStatement': ['test', 'consequent', 'alternate'],
    'ImportAttribute': ['key', 'value'],
    'ImportDeclaration': ['specifiers', 'source', 'attributes'],
    'ImportDefaultSpecifier': ['local'],
    'ImportExpression': ['source', 'options'],
    'ImportNamespaceSpecifier': ['local'],
    'ImportSpecifier': ['imported', 'local'],
    'LabeledStatement': ['label', 'body'],
    'Literal': [],
    'LogicalExpression': ['left', 'right'],
    'MemberExpression': ['object', 'property'],
    'MetaProperty': ['meta', 'property'],
    'MethodDefinition': ['key', 'value'],
    'NewExpression': ['callee', 'arguments'],
    'ObjectExpression': ['properties'],
    'ObjectPattern': ['properties'],
    'PrivateIdentifier': [],
    'Program': ['body'],
    'Property': ['key', 'value'],
    'PropertyDefinition': ['key', 'value'],
    'RestElement': ['argument'],
    'ReturnStatement': ['argument'],
    'SequenceExpression': ['expressions'],
    'SpreadElement': ['argument'],
    'StaticBlock': ['body'],
    'Super': [],
    'SwitchCase': ['test', 'consequent'],
    'SwitchStatement': ['discriminant', 'cases'],
    'TaggedTemplateExpression': ['tag', 'quasi'],
    'TemplateElement': [],
    'TemplateLiteral': ['quasis', 'expressions'],
    'ThisExpression': [],
    'ThrowStatement': ['argument'],
    'TryStatement': ['block', 'handler', 'finalizer'],
    'UnaryExpression': ['argument'],
    'UpdateExpression': ['argument'],
    'VariableDeclaration': ['declarations'],
    'VariableDeclarator': ['id', 'init'],
    'WhileStatement': ['test', 'body'],
    'YieldExpression': ['argument']
}));


/**
 * Get the child keys of a node type, in source order
 *
 * @param {string} type - The node type
 * @returns {string[]}
 */
export function getChildKeys(type) {
    return visitorKeys.get(type);
}


/**
 * Call a function for each child node of a node
 *
 * @param {Object} node - The AST node
 * @param {function} callback - The callback function, called with the child node
 */
export function forEachChild(node, callback) {
    for (const key of visitorKeys.get(node.type)) {
        const child = node[key];
        if (Array.isArray(child)) {
            for (const item of child) {
                if (item !== null) {
                    callback(item);
                }
            }
        } else if (child !== null && child !== undefined) {
            callback(child);
        }
    }
}


/**
 * Set the "parent" property of every node in an AST
 *
 * @param {Object} ast - The AST root node
 */
export function setParents(ast) {
    ast.parent = null;
    const stack = [ast];
    while (stack.length !== 0) {
        const node = stack.pop();
        forEachChild(node, (child) => {
            child.parent = node;
            stack.push(child);
        });
    }
}


/**
 * Is a node a function?
 *
 * @param {Object} node - The AST node
 * @returns {boolean}
 */
export function isFunction(node) {
    return node.type === 'FunctionDeclaration' || node.type === 'FunctionExpression' || node.type === 'ArrowFunctionExpression';
}


/**
 * Remove ChainExpression wrappers from an expression
 *
 * @param {Object} node - The AST node
 * @returns {Object}
 */
export function skipChain(node) {
    return node.type === 'ChainExpression' ? node.expression : node;
}


/**
 * Get the static name of a property key or member expression property (or null)
 *
 * @param {Object} node - The Property, MethodDefinition, PropertyDefinition, or MemberExpression node
 * @returns {?string}
 */
export function getStaticName(node) {
    const key = node.type === 'MemberExpression' ? node.property : node.key;
    if (!node.computed) {
        if (key.type === 'Identifier') {
            return key.name;
        }
        if (key.type === 'PrivateIdentifier') {
            return `#${key.name}`;
        }
    }
    if (key.type === 'Literal') {
        return String(key.value);
    }
    if (key.type === 'TemplateLiteral' && key.expressions.length === 0) {
        return key.quasis[0].value.cooked;
    }
    return null;
}
