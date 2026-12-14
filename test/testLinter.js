// Licensed under the MIT License
// https://github.com/craigahobbs/fslint/blob/main/LICENSE

import {ParseError, lint, parse, ruleNames, rules} from '../lib/fslint.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


// Lint source - returns an array of "line:column ruleId message" strings
function lintMessages(source, options) {
    return lint(source, options).map((message) => `${message.line}:${message.column} ${message.ruleId} ${message.message}`);
}


test('fslint exports', () => {
    assert.equal(typeof parse, 'function');
    assert.equal(ParseError.name, 'ParseError');
    assert.equal(ruleNames.size, rules.length);
});


test('lint', () => {
    assert.deepEqual(lint('let x = 1;\nfoo(x);\n'), [
        {
            'ruleId': 'prefer-const',
            'message': "'x' is never reassigned. Use 'const' instead.",
            'line': 1,
            'column': 5,
            'endLine': 1,
            'endColumn': 6,
            'start': 4
        },
        {
            'ruleId': 'no-undef',
            'message': "'foo' is not defined.",
            'line': 2,
            'column': 1,
            'endLine': 2,
            'endColumn': 4,
            'start': 11
        }
    ]);
});


test('lint, options', () => {
    // globals
    assert.deepEqual(lintMessages('foo();'), ["1:1 no-undef 'foo' is not defined."]);
    assert.deepEqual(lintMessages('foo();', {'globals': ['foo']}), []);
    assert.deepEqual(lintMessages('foo = 1;', {'globals': ['foo']}), []);

    // sourceType
    assert.deepEqual(lintMessages('with (a) {}', {'sourceType': 'script', 'globals': ['a']}), ['1:10 no-empty Empty block statement.']);

    // rules
    assert.deepEqual(
        lintMessages('debugger; foo();', {'rules': new Set(['no-debugger'])}),
        ["1:1 no-debugger Unexpected 'debugger' statement."]
    );
});


test('lint, parse error', () => {
    assert.deepEqual(lintMessages('let a = ;'), ["1:9 null Parsing error: Unexpected token ';'"]);
    assert.deepEqual(lintMessages('let a; let a;'), ["1:12 null Parsing error: Identifier 'a' has already been declared"]);
});


test('lint, directives', () => {
    // Disable line directives
    assert.deepEqual(lintMessages('debugger; // eslint-disable-line no-debugger'), []);
    assert.deepEqual(lintMessages('debugger; // eslint-disable-line'), []);
    assert.deepEqual(lintMessages('debugger; // eslint-disable-line no-eval'), [
        "1:1 no-debugger Unexpected 'debugger' statement.",
        "1:11 null Unused eslint-disable directive (no problems were reported from 'no-eval')"
    ]);

    // Disable next line directives
    assert.deepEqual(lintMessages('// eslint-disable-next-line no-debugger\ndebugger;'), []);
    assert.deepEqual(lintMessages('/* eslint-disable-next-line no-debugger\n */\ndebugger;'), []);
    assert.deepEqual(lintMessages('// eslint-disable-next-line no-debugger\n\ndebugger;'), [
        "1:1 null Unused eslint-disable directive (no problems were reported from 'no-debugger')",
        "3:1 no-debugger Unexpected 'debugger' statement."
    ]);

    // Disable and enable directives
    assert.deepEqual(lintMessages('/* eslint-disable no-debugger */\ndebugger;\n/* eslint-enable no-debugger */\ndebugger;'), [
        "4:1 no-debugger Unexpected 'debugger' statement."
    ]);
    assert.deepEqual(lintMessages('/* eslint-disable */\ndebugger;\n/* eslint-enable */\ndebugger;'), [
        "4:1 no-debugger Unexpected 'debugger' statement."
    ]);
    assert.deepEqual(lintMessages('debugger;\n/* eslint-disable no-debugger */'), [
        "1:1 no-debugger Unexpected 'debugger' statement.",
        "2:1 null Unused eslint-disable directive (no problems were reported from 'no-debugger')"
    ]);

    // fslint- prefix, multiple rules, and description
    assert.deepEqual(lintMessages('/* fslint-disable no-debugger, no-eval -- reason */\ndebugger;'), [
        "1:1 null Unused eslint-disable directive (no problems were reported from 'no-eval')"
    ]);

    // Unused directives
    assert.deepEqual(lintMessages('/* eslint-disable */'), ['1:1 null Unused eslint-disable directive (no problems were reported)']);
    assert.deepEqual(lintMessages('// eslint-disable-line'), ['1:1 null Unused eslint-disable directive (no problems were reported)']);

    // Unknown rules are ignored
    assert.deepEqual(lintMessages('// eslint-disable-line no-console'), []);

    // Parse errors are not suppressed
    assert.deepEqual(lintMessages('let a = ; // eslint-disable-line'), ["1:9 null Parsing error: Unexpected token ';'"]);

    // Non-directive comments
    assert.deepEqual(lintMessages('// eslint is great\n/* eslint-disabled */\n'), []);
});


test('lint, scope errors', () => {
    const moduleErrors = [
        ['export {a};', "1:9 null Parsing error: Export 'a' is not defined"],
        ['export {undefined};', "1:9 null Parsing error: Export 'undefined' is not defined"],
        ['import {a} from "x"; let a;', "1:26 null Parsing error: Identifier 'a' has already been declared"],
        ['import {a, a} from "x";', "1:12 null Parsing error: Identifier 'a' has already been declared"],
        ['try {} catch (e) { let e; }', "1:24 null Parsing error: Identifier 'e' has already been declared"],
        ['try {} catch ([e]) { var e; }', "1:26 null Parsing error: Identifier 'e' has already been declared"],
        ['switch (a) { case 1: let b; break; case 2: let b; }', "1:48 null Parsing error: Identifier 'b' has already been declared"]
    ];
    for (const [source, expected] of moduleErrors) {
        assert.deepEqual(lintMessages(source), [expected], source);
    }
    const scriptErrors = [
        ['let a; { var a; }', "1:14 null Parsing error: Identifier 'a' has already been declared"],
        ['{ var a; let a; }', "1:14 null Parsing error: Identifier 'a' has already been declared"],
        ['function f(a) { let a; }', "1:21 null Parsing error: Identifier 'a' has already been declared"],
        ['function a() {} let a;', "1:21 null Parsing error: Identifier 'a' has already been declared"],
        ['class a {} var a;', "1:16 null Parsing error: Identifier 'a' has already been declared"]
    ];
    for (const [source, expected] of scriptErrors) {
        assert.deepEqual(lintMessages(source, {'sourceType': 'script'}), [expected], source);
    }

    // Allowed redeclarations
    assert.deepEqual(
        lintMessages('var Object = 1; try { Object(); } catch (e) { var e; }', {'sourceType': 'script', 'rules': new Set()}),
        []
    );
    assert.deepEqual(lintMessages('function f(a, a) { return a; } f();', {'sourceType': 'script', 'rules': new Set()}), []);
    assert.deepEqual(lintMessages('export default class {}\nexport const f = () => 1;', {'rules': new Set()}), []);
});


test('lint, resolveImport', () => {
    const resolveImport = (specifier) => {
        if (specifier === './unknown.js') {
            return null;
        }
        return {'exists': specifier !== './missing.js', 'exports': specifier === './any.js' ? null : new Set(['a'])};
    };
    const source = `\
import {a, b} from './x.js?query';
import c from './x.js';
import {'d e' as d} from './x.js';
import {f} from './unknown.js';
import {g} from './any.js';
import {h} from './missing.js';
export {a, b, c, d, f, g, h};
`;
    assert.deepEqual(lintMessages(source, {resolveImport, 'rules': new Set(['no-unresolved-import'])}), [
        "1:12 no-unresolved-import 'b' is not exported by './x.js?query'.",
        "2:8 no-unresolved-import No default export found in './x.js'.",
        "3:9 no-unresolved-import 'd e' is not exported by './x.js'.",
        "6:17 no-unresolved-import Unable to resolve path to module './missing.js'."
    ]);

    // No resolveImport option
    assert.deepEqual(lintMessages("import {a} from './x.js';\nexport {a};"), []);
});


test('lint, script', () => {
    assert.deepEqual(lintMessages('this.x = 1;', {'sourceType': 'script'}), []);
});
