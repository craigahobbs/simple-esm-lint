// Licensed under the MIT License
// https://github.com/craigahobbs/simple-esm-lint/blob/main/LICENSE

import {ParseError, lint, parse, ruleNames, rules} from '../lib/simpleEsmLint.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


// Lint source - returns an array of "line:column ruleId message" strings
function lintMessages(source, options) {
    return lint(source, options).map((message) => `${message.line}:${message.column} ${message.ruleId} ${message.message}`);
}


test('simple-esm-lint exports', () => {
    assert.equal(typeof parse, 'function');
    assert.equal(ParseError.name, 'ParseError');
    assert.equal(ruleNames.size, rules.length);
});


test('lint', () => {
    assert.deepEqual(lint('let xy = 1;\nfoo(xy);\n'), [
        {
            'ruleId': 'prefer-const',
            'message': "'xy' is never reassigned. Use 'const' instead.",
            'line': 1,
            'column': 5,
            'endLine': 1,
            'endColumn': 7,
            'start': 4
        },
        {
            'ruleId': 'no-undef',
            'message': "'foo' is not defined.",
            'line': 2,
            'column': 1,
            'endLine': 2,
            'endColumn': 4,
            'start': 12
        }
    ]);
});


test('lint, options', () => {
    // globals
    assert.deepEqual(lintMessages('foo();'), ["1:1 no-undef 'foo' is not defined."]);
    assert.deepEqual(lintMessages('foo();', {'globals': ['foo']}), []);
    assert.deepEqual(lintMessages('foo = 1;', {'globals': ['foo']}), []);

    // A confusing browser global is reported unless it is declared
    assert.deepEqual(lintMessages('foo(name);', {'globals': ['foo']}), [
        "1:5 no-undef 'name' is a confusing browser global - use 'window.name' if that is intended, otherwise declare it."
    ]);
    assert.deepEqual(lintMessages('foo(name);', {'globals': ['foo', 'name']}), []);

    // rules
    assert.deepEqual(
        lintMessages('debugger; foo();', {'rules': new Set(['no-debugger'])}),
        ["1:1 no-debugger Unexpected 'debugger' statement."]
    );

    // maxLen
    const longLine = `export const value = '${'a'.repeat(80)}';`;
    assert.deepEqual(lintMessages(longLine), []);
    assert.deepEqual(lintMessages(longLine, {'maxLen': 104}), []);
    assert.deepEqual(lintMessages(longLine, {'maxLen': 100}), ['1:1 max-len This line has a length of 104. Maximum allowed is 100.']);
    const tabLine = `\t\t${longLine}`;
    assert.deepEqual(lintMessages(tabLine, {'maxLen': 111}), ['1:1 max-len This line has a length of 112. Maximum allowed is 111.']);
    assert.deepEqual(lintMessages(tabLine, {'maxLen': 112}), []);
});


test('lint, byte order mark', () => {
    // The byte order mark is ignored (not irregular whitespace, and not counted in columns)
    assert.deepEqual(lintMessages('\uFEFFfoo();\n'), ["1:1 no-undef 'foo' is not defined."]);
    assert.deepEqual(lintMessages('\uFEFFexport const a = 1;\n', {'rules': new Set(['no-irregular-whitespace'])}), []);
    assert.deepEqual(lintMessages('\uFEFFlet a = ;'), ["1:9 null Parsing error: Unexpected token ';'"]);
});


test('lint, global directive comments', () => {
    assert.deepEqual(lintMessages('/* global foo, bar:writable -- description */\nfoo(bar);\nbar = 1;\n'), []);
    assert.deepEqual(lintMessages('/* global foo */\nfoo = 1;\n'), [
        "1:11 no-unused-vars 'foo' is defined but never used.",
        "2:1 no-global-assign Read-only global 'foo' should not be modified."
    ]);
    assert.deepEqual(lintMessages('/* global Promise:off */\nPromise.resolve();\n'), ["2:1 no-undef 'Promise' is not defined."]);
    assert.deepEqual(lintMessages('/* global foo:bad */\nfoo();\n'), [
        "1:1 null 'bad' is not a valid configuration for a global (use 'readonly', 'writable', or 'off')",
        "2:1 no-undef 'foo' is not defined."
    ]);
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

    // A disable or enable directive applies to a problem reported at the directive's position
    assert.deepEqual(lintMessages('/* simple-esm-lint-disable max-len */ export const value = 1;', {'maxLen': 40}), []);
    assert.deepEqual(
        lintMessages(
            '/* simple-esm-lint-disable max-len */ export const value = 1;\n/* simple-esm-lint-enable max-len */ export const other = 2;',
            {'maxLen': 40}
        ),
        ['2:1 max-len This line has a length of 60. Maximum allowed is 40.']
    );
    assert.deepEqual(lintMessages('debugger;\n/* eslint-disable no-debugger */'), [
        "1:1 no-debugger Unexpected 'debugger' statement.",
        "2:1 null Unused eslint-disable directive (no problems were reported from 'no-debugger')"
    ]);

    // simple-esm-lint- prefix, multiple rules, and description
    assert.deepEqual(lintMessages('/* simple-esm-lint-disable no-debugger, no-eval -- reason */\ndebugger;'), [
        "1:1 null Unused simple-esm-lint-disable directive (no problems were reported from 'no-eval')"
    ]);

    // The simple-lint- prefix of the former name
    assert.deepEqual(lintMessages('debugger; // simple-lint-disable-line no-debugger'), []);
    assert.deepEqual(lintMessages('debugger; // simple-lint-disable-line no-eval'), [
        "1:1 no-debugger Unexpected 'debugger' statement.",
        "1:11 null Unused simple-lint-disable directive (no problems were reported from 'no-eval')"
    ]);

    // Unused directives
    assert.deepEqual(lintMessages('/* eslint-disable */'), ['1:1 null Unused eslint-disable directive (no problems were reported)']);
    assert.deepEqual(lintMessages('// eslint-disable-line'), ['1:1 null Unused eslint-disable directive (no problems were reported)']);

    // Unknown rules are reported
    assert.deepEqual(lintMessages('// eslint-disable-line no-console'), [
        "1:1 null Unknown rule 'no-console' in eslint-disable-line directive"
    ]);
    assert.deepEqual(lintMessages('// simple-esm-lint-disable-next-line no-debuger, no-debugger -- reason\ndebugger;'), [
        "1:1 null Unknown rule 'no-debuger' in simple-esm-lint-disable-next-line directive"
    ]);
    assert.deepEqual(lintMessages('/* simple-esm-lint-disable no-consol, no-eval */\ndebugger;\n/* simple-esm-lint-enable no-consol */'), [
        "1:1 null Unknown rule 'no-consol' in simple-esm-lint-disable directive",
        "1:1 null Unused simple-esm-lint-disable directive (no problems were reported from 'no-eval')",
        "2:1 no-debugger Unexpected 'debugger' statement.",
        "3:1 null Unknown rule 'no-consol' in simple-esm-lint-enable directive"
    ]);

    // A known rule that is not enabled is neither unknown nor unused
    assert.deepEqual(lint('// simple-esm-lint-disable-line no-eval', {'rules': new Set(['no-debugger'])}), []);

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
        ['try {} catch ([e, e]) {}', "1:19 null Parsing error: Identifier 'e' has already been declared"],
        ['switch (a) { case 1: let b; break; case 2: let b; }', "1:48 null Parsing error: Identifier 'b' has already been declared"]
    ];
    for (const [source, expected] of moduleErrors) {
        assert.deepEqual(lintMessages(source), [expected], source);
    }
    const redeclarationErrors = [
        ['let a; { var a; }', "1:14 null Parsing error: Identifier 'a' has already been declared"],
        ['{ var a; let a; }', "1:14 null Parsing error: Identifier 'a' has already been declared"],
        ['function f(a) { let a; }', "1:21 null Parsing error: Identifier 'a' has already been declared"],
        ['function a() {} let a;', "1:21 null Parsing error: Identifier 'a' has already been declared"],
        ['class a {} var a;', "1:16 null Parsing error: Identifier 'a' has already been declared"],
        ['class A { static { let a; function a() {} } }', "1:36 null Parsing error: Identifier 'a' has already been declared"],
        ['class A { static { { function a() {} function a() {} } } }', "1:47 null Parsing error: Identifier 'a' has already been declared"]
    ];
    for (const [source, expected] of redeclarationErrors) {
        assert.deepEqual(lintMessages(source), [expected], source);
    }

    // Allowed redeclarations
    assert.deepEqual(lintMessages('var Object = 1; try { Object(); } catch (e) { var e; }', {'rules': new Set()}), []);
    assert.deepEqual(lintMessages('try {} catch { var e; }', {'rules': new Set()}), []);
    assert.deepEqual(lintMessages('export default class {}\nexport const f = () => 1;', {'rules': new Set()}), []);
    assert.deepEqual(lintMessages('class A { static { function a() {} function a() {} var a; } }', {'rules': new Set()}), []);
});


test('lint, deeply nested code', () => {
    const source = `export const total = ${Array(100000).fill('1').join(' + ')};\n`;
    assert.deepEqual(lintMessages(source), ['1:1 null Parsing error: Code is nested too deeply']);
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
import {i} from '/root/x.js';
import {j} from 'package';
export {a, b, c, d, f, g, h, i, j};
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
