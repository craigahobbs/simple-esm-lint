// Licensed under the MIT License
// https://github.com/craigahobbs/fslint/blob/main/LICENSE

/** @module lib/scope */

import {forEachChild} from './ast.js';


// Scope types that hold "var" declarations
const variableScopeTypes = new Set(['global', 'module', 'function', 'class-field-initializer', 'class-static-block']);


/**
 * A lexical scope
 *
 * @property {string} type - The scope type - "global", "module", "function", "function-expression-name", "class",
 *     "class-field-initializer", "class-static-block", "block", "switch", "for", "catch", or "with"
 * @property {Object} node - The AST node that creates the scope
 * @property {?Scope} parent - The parent scope
 * @property {Scope[]} children - The child scopes
 * @property {Map<string, Variable>} variables - The variables declared in this scope
 * @property {Reference[]} references - The references made directly in this scope
 * @property {Set<string>} hoistedVars - The names of "var" declarations hoisted through this scope
 * @property {Scope} variableScope - The nearest scope that holds "var" declarations
 */
export class Scope {
    constructor(type, node, parent) {
        this.type = type;
        this.node = node;
        this.parent = parent;
        this.children = [];
        this.variables = new Map();
        this.references = [];
        this.hoistedVars = new Set();
        this.variableScope = variableScopeTypes.has(type) ? this : parent.variableScope;
        if (parent !== null) {
            parent.children.push(this);
        }
    }
}


/**
 * A variable
 *
 * @property {string} name - The variable name
 * @property {Scope} scope - The scope that declares the variable
 * @property {Object[]} defs - The variable definitions - objects with "type", "name" (Identifier), "node", and "kind"
 * @property {Reference[]} references - The resolved references to the variable
 * @property {boolean} builtin - If true, the variable is a built-in global
 * @property {boolean} writable - If true, the built-in global is writable
 */
export class Variable {
    constructor(name, scope) {
        this.name = name;
        this.scope = scope;
        this.defs = [];
        this.references = [];
        this.builtin = false;
        this.writable = true;
    }
}


/**
 * An identifier reference
 *
 * @property {Object} identifier - The Identifier node
 * @property {Scope} from - The scope in which the reference occurs
 * @property {?Variable} resolved - The resolved variable, or null if unresolved
 * @property {boolean} isRead - If true, the reference reads the variable
 * @property {boolean} isWrite - If true, the reference writes the variable
 * @property {boolean} init - If true, the reference is a declaration initialization
 * @property {?Object} writeExpr - The expression written, if any
 */
export class Reference {
    constructor(identifier, from, isRead, isWrite, init, writeExpr) {
        this.identifier = identifier;
        this.from = from;
        this.resolved = null;
        this.isRead = isRead;
        this.isWrite = isWrite;
        this.init = init;
        this.writeExpr = writeExpr;
    }
}


/**
 * Analyze the scopes of an AST
 *
 * @param {Object} ast - The Program node (with parent pointers set)
 * @param {Map<string, boolean>} globals - The map of global name to writable
 * @returns {Object} The scope manager object with "globalScope", "scopes", "variables" (the declared variables),
 *     "through" (unresolved references), "nodeScopes" (Map of node to Scope), and "errors" (array of {node, message} errors)
 */
export function analyzeScopes(ast, globals) {
    const analyzer = new ScopeAnalyzer();
    const globalScope = analyzer.pushScope('global', ast);
    if (ast.sourceType === 'module') {
        analyzer.pushScope('module', ast);
    }
    for (const stmt of ast.body) {
        analyzer.visit(stmt);
    }

    // Resolve references
    const through = [];
    for (const ref of analyzer.references) {
        const {name} = ref.identifier;
        for (let scope = ref.from; scope !== null; scope = scope.parent) {
            const variable = scope.variables.get(name);
            if (variable !== undefined) {
                ref.resolved = variable;
                break;
            }
        }

        // Built-in global variables are created on first reference
        if (ref.resolved === null && globals.has(name)) {
            ref.resolved = new Variable(name, globalScope);
            ref.resolved.builtin = true;
            ref.resolved.writable = globals.get(name);
            globalScope.variables.set(name, ref.resolved);
        }
        if (ref.resolved === null) {
            through.push(ref);
        } else {
            ref.resolved.references.push(ref);
        }
        if (ref.isExport && (ref.resolved === null || ref.resolved.builtin)) {
            analyzer.errors.push({'node': ref.identifier, 'message': `Export '${name}' is not defined`});
        }
    }

    return {
        globalScope, 'scopes': analyzer.scopes, 'variables': analyzer.variables, through, 'nodeScopes': analyzer.nodeScopes,
        'errors': analyzer.errors
    };
}


// Is a definition a lexical (non-var) declaration?
function isLexicalDef(def) {
    return def.type === 'ImportBinding' || def.type === 'ClassName' ||
        (def.type === 'Variable' && def.kind !== 'var') ||
        (def.type === 'FunctionName' && def.lexical);
}


class ScopeAnalyzer {
    constructor() {
        this.scope = null;
        this.scopes = [];
        this.nodeScopes = new Map();
        this.variables = [];
        this.references = [];
        this.errors = [];
    }

    pushScope(type, node) {
        this.scope = new Scope(type, node, this.scope);
        this.scopes.push(this.scope);
        this.nodeScopes.set(node, this.scope);
        return this.scope;
    }

    popScope() {
        this.scope = this.scope.parent;
    }

    declare(scope, ident, type, node, kind = null) {
        let variable = scope.variables.get(ident.name);
        const def = {type, 'name': ident, node, kind, 'lexical': false};
        if (type === 'FunctionName') {
            def.lexical = scope.type !== 'function' && scope.type !== 'global';
        }
        if (variable === undefined) {
            variable = new Variable(ident.name, scope);
            scope.variables.set(ident.name, variable);
        } else if (variable.defs.length !== 0 && (isLexicalDef(def) || variable.defs.some(isLexicalDef))) {
            this.errors.push({'node': ident, 'message': `Identifier '${ident.name}' has already been declared`});
        }

        // A lexical declaration may not redeclare a "var" hoisted through its scope
        if (isLexicalDef(def) && scope.hoistedVars.has(ident.name)) {
            this.errors.push({'node': ident, 'message': `Identifier '${ident.name}' has already been declared`});
        }
        if (variable.defs.length === 0) {
            this.variables.push(variable);
        }
        variable.defs.push(def);
        return variable;
    }

    // Declare a "var" - check for conflicts with lexical declarations in intervening block scopes
    declareVar(ident, node) {
        for (let {scope} = this; scope !== this.scope.variableScope; scope = scope.parent) {
            const variable = scope.variables.get(ident.name);
            const isCatchPattern = scope.type === 'catch' && scope.node.param.type !== 'Identifier';
            if (variable !== undefined && (isCatchPattern || variable.defs.some(isLexicalDef))) {
                this.errors.push({'node': ident, 'message': `Identifier '${ident.name}' has already been declared`});
            }
            scope.hoistedVars.add(ident.name);
        }
        this.declare(this.scope.variableScope, ident, 'Variable', node, 'var');
    }

    addReference(ident, isRead, isWrite, init = false, writeExpr = null) {
        const ref = new Reference(ident, this.scope, isRead, isWrite, init, writeExpr);
        this.scope.references.push(ref);
        this.references.push(ref);
        return ref;
    }

    // Visit a pattern - call onIdentifier for each bound identifier, visit default values and computed keys as expressions
    visitPattern(pattern, onIdentifier) {
        switch (pattern.type) {
        case 'Identifier':
            onIdentifier(pattern);
            break;
        case 'ObjectPattern':
            for (const prop of pattern.properties) {
                if (prop.type === 'RestElement') {
                    this.visitPattern(prop.argument, onIdentifier);
                } else {
                    if (prop.computed) {
                        this.visit(prop.key);
                    }
                    this.visitPattern(prop.value, onIdentifier);
                }
            }
            break;
        case 'ArrayPattern':
            for (const elem of pattern.elements) {
                if (elem !== null) {
                    this.visitPattern(elem, onIdentifier);
                }
            }
            break;
        case 'AssignmentPattern':
            this.visitPattern(pattern.left, onIdentifier);
            this.visit(pattern.right);
            break;
        case 'RestElement':
            this.visitPattern(pattern.argument, onIdentifier);
            break;
        default:
            // Member expression assignment target
            this.visit(pattern);
        }
    }

    visitChildren(node) {
        forEachChild(node, (child) => this.visit(child));
    }

    visitStatements(statements) {
        for (const stmt of statements) {
            this.visit(stmt);
        }
    }

    visitFunction(node) {
        if (node.type === 'FunctionExpression' && node.id !== null) {
            this.pushScope('function-expression-name', node);
            this.declare(this.scope, node.id, 'FunctionName', node);
        }
        this.pushScope('function', node);
        if (node.type !== 'ArrowFunctionExpression') {
            const args = new Variable('arguments', this.scope);
            this.scope.variables.set('arguments', args);
        }
        for (const param of node.params) {
            this.visitPattern(param, (ident) => {
                this.declare(this.scope, ident, 'Parameter', node);
            });
        }
        if (node.body.type === 'BlockStatement') {
            this.visitStatements(node.body.body);
        } else {
            this.visit(node.body);
        }
        this.popScope();
        if (node.type === 'FunctionExpression' && node.id !== null) {
            this.popScope();
        }
    }

    visitClass(node) {
        this.pushScope('class', node);
        if (node.id !== null) {
            this.declare(this.scope, node.id, 'ClassName', node);
        }
        if (node.superClass !== null) {
            this.visit(node.superClass);
        }
        for (const element of node.body.body) {
            if (element.type === 'StaticBlock') {
                this.pushScope('class-static-block', element);
                this.visitStatements(element.body);
                this.popScope();
                continue;
            }
            if (element.computed) {
                this.visit(element.key);
            }
            if (element.type === 'MethodDefinition') {
                this.visitFunction(element.value);
            } else if (element.value !== null) {
                this.pushScope('class-field-initializer', element.value);
                this.visit(element.value);
                this.popScope();
            }
        }
        this.popScope();
    }

    visitVariableDeclaration(node) {
        const isForInOf = node.parent.type === 'ForInStatement' || node.parent.type === 'ForOfStatement';
        for (const decl of node.declarations) {
            const hasInit = decl.init !== null || isForInOf;
            this.visitPattern(decl.id, (ident) => {
                if (node.kind === 'var') {
                    this.declareVar(ident, decl);
                } else {
                    this.declare(this.scope, ident, 'Variable', decl, node.kind);
                }
                if (hasInit) {
                    this.addReference(ident, false, true, true, decl.init);
                }
            });
            if (decl.init !== null) {
                this.visit(decl.init);
            }
        }
    }

    visit(node) {
        switch (node.type) {
        case 'Identifier':
            this.addReference(node, true, false);
            break;
        case 'FunctionDeclaration':
            this.declare(this.scope.type === 'block' || this.scope.type === 'switch' ? this.scope : this.scope.variableScope,
                node.id, 'FunctionName', node);
            this.visitFunction(node);
            break;
        case 'FunctionExpression':
        case 'ArrowFunctionExpression':
            this.visitFunction(node);
            break;
        case 'ClassDeclaration':
            this.declare(this.scope, node.id, 'ClassName', node);
            this.visitClass(node);
            break;
        case 'ClassExpression':
            this.visitClass(node);
            break;
        case 'BlockStatement':
            this.pushScope('block', node);
            this.visitStatements(node.body);
            this.popScope();
            break;
        case 'SwitchStatement':
            this.visit(node.discriminant);
            this.pushScope('switch', node);
            for (const switchCase of node.cases) {
                if (switchCase.test !== null) {
                    this.visit(switchCase.test);
                }
                this.visitStatements(switchCase.consequent);
            }
            this.popScope();
            break;
        case 'ForStatement':
        case 'ForInStatement':
        case 'ForOfStatement': {
            const decl = node.type === 'ForStatement' ? node.init : node.left;
            const hasScope = decl !== null && decl.type === 'VariableDeclaration' && decl.kind !== 'var';
            if (hasScope) {
                this.pushScope('for', node);
            }
            if (node.type === 'ForStatement') {
                this.visitChildren(node);
            } else {
                if (decl.type === 'VariableDeclaration') {
                    this.visit(decl);
                } else {
                    this.visitAssignTarget(decl, false, null);
                }
                this.visit(node.right);
                this.visit(node.body);
            }
            if (hasScope) {
                this.popScope();
            }
            break;
        }
        case 'CatchClause':
            this.pushScope('catch', node);
            if (node.param !== null) {
                this.visitPattern(node.param, (ident) => {
                    this.declare(this.scope, ident, 'CatchClause', node);
                });
            }
            this.visit(node.body);

            // Lexical declarations in the catch body may not redeclare a catch parameter
            for (const child of this.scope.children) {
                if (child.node === node.body) {
                    for (const variable of child.variables.values()) {
                        if (this.scope.variables.has(variable.name) && variable.defs.some(isLexicalDef)) {
                            const message = `Identifier '${variable.name}' has already been declared`;
                            this.errors.push({'node': variable.defs[0].name, message});
                        }
                    }
                }
            }
            this.popScope();
            break;
        case 'VariableDeclaration':
            this.visitVariableDeclaration(node);
            break;
        case 'AssignmentExpression':
            this.visitAssignTarget(node.left, node.operator !== '=', node.right);
            this.visit(node.right);
            break;
        case 'UpdateExpression':
            if (node.argument.type === 'Identifier') {
                this.addReference(node.argument, true, true);
            } else {
                this.visit(node.argument);
            }
            break;
        case 'MemberExpression':
            this.visit(node.object);
            if (node.computed) {
                this.visit(node.property);
            }
            break;
        case 'Property':
        case 'MethodDefinition':
        case 'PropertyDefinition':
            if (node.computed) {
                this.visit(node.key);
            }
            if (node.value !== null) {
                this.visit(node.value);
            }
            break;
        case 'LabeledStatement':
            this.visit(node.body);
            break;
        case 'ImportDeclaration':
            for (const spec of node.specifiers) {
                this.declare(this.scope, spec.local, 'ImportBinding', spec);
            }
            break;
        case 'ExportNamedDeclaration':
            if (node.declaration !== null) {
                this.visit(node.declaration);
            } else if (node.source === null) {
                for (const spec of node.specifiers) {
                    this.addReference(spec.local, true, false).isExport = true;
                }
            }
            break;
        case 'ExportDefaultDeclaration': {
            const decl = node.declaration;
            if (decl.type === 'FunctionDeclaration' && decl.id === null) {
                this.visitFunction(decl);
            } else if (decl.type === 'ClassDeclaration' && decl.id === null) {
                this.visitClass(decl);
            } else {
                this.visit(decl);
            }
            break;
        }
        case 'BreakStatement':
        case 'ContinueStatement':
        case 'ExportAllDeclaration':
        case 'MetaProperty':
        case 'PrivateIdentifier':
            break;
        default:
            this.visitChildren(node);
        }
    }

    // Visit an assignment target
    visitAssignTarget(target, isCompound, writeExpr) {
        if (target.type === 'Identifier') {
            this.addReference(target, isCompound, true, false, writeExpr);
        } else {
            this.visitPattern(target, (ident) => {
                this.addReference(ident, false, true, false, null);
            });
        }
    }
}
