// Licensed under the MIT License
// https://github.com/craigahobbs/simple-esm-lint/blob/main/LICENSE

import {strict as assert} from 'node:assert';
import {lint} from '../lib/linter.js';
import {rules} from '../lib/rules.js';
import test from 'node:test';


// The modules of the import resolver, with their export names (null if unknown)
const importModules = new Map([
    ['./lib.js', new Set(['alpha', 'beta'])],
    ['../lib.js', new Set(['alpha', 'beta'])],
    ['./main.js', new Set(['default', 'alpha'])],
    ['./data.json', null]
]);


// The import resolver for the no-unresolved-import rule - "./unknown.js" can't be resolved and modules that aren't in
// the modules map don't exist
function resolveImport(specifier) {
    if (specifier === './unknown.js') {
        return null;
    }
    return {'exists': importModules.has(specifier), 'exports': importModules.get(specifier) ?? null};
}


// Lint source with a single rule - returns the array of messages
function lintRule(ruleName, source) {
    return lint(source, {'rules': new Set([ruleName]), resolveImport});
}


test('rules', () => {
    const names = rules.map((rule) => rule.name);
    assert.deepEqual(names, [...names].sort());
    assert.equal(new Set(names).size, names.length);
    for (const rule of rules) {
        assert.equal(typeof rule.description, 'string');
        assert.equal(typeof rule.create, 'function');
    }
});


// Each rule test case is the rule name, the source, and the expected "line:column message" strings
test('rules, cases', () => {
    const ruleNames = new Set(rules.map((rule) => rule.name));
    for (const [ruleName, source, expected] of ruleTests) {
        assert.ok(ruleNames.has(ruleName), ruleName);
        const actual = lintRule(ruleName, source).map(
            (message) => `${message.line}:${message.column}${message.ruleId === null ? ' (parse)' : ''} ${message.message}`
        );
        assert.deepEqual(actual, expected, `${ruleName}: ${source}`);
    }

    // Every rule has cases with problems and cases without problems
    for (const {name} of rules) {
        assert.ok(ruleTests.some(([ruleName, , expected]) => ruleName === name && expected.length !== 0), `${name}: no problem cases`);
        assert.ok(ruleTests.some(([ruleName, , expected]) => ruleName === name && expected.length === 0), `${name}: no valid cases`);
    }
});


// Each rule range test case is the rule name, the source, and the expected "line:column-endLine:endColumn" strings
test('rules, ranges', () => {
    for (const [ruleName, source, expected] of ruleRangeTests) {
        const actual = lintRule(ruleName, source).map(
            (message) => `${message.line}:${message.column}-${message.endLine}:${message.endColumn}`
        );
        assert.deepEqual(actual, expected, `${ruleName}: ${source}`);
    }

    // Every rule has a range case
    for (const {name} of rules) {
        assert.ok(ruleRangeTests.some(([ruleName]) => ruleName === name), `${name}: no range cases`);
    }
});


const ruleTests = [
    [
        'accessor-pairs',
        'const obj = {set a(value) {}};',
        [
            "1:14 Getter is not present for setter 'a'."
        ]
    ],
    [
        'accessor-pairs',
        'const obj = {get a() { return 1; }};',
        []
    ],
    [
        'accessor-pairs',
        'const obj = {get a() { return 1; }, set a(value) {}};',
        []
    ],
    [
        'accessor-pairs',
        'const obj = {set a(value) {}, get a() { return 1; }};',
        []
    ],
    [
        'accessor-pairs',
        'const obj = {set a(value) {}, set a(value2) {}};',
        [
            "1:14 Getter is not present for setter 'a'.",
            "1:31 Getter is not present for setter 'a'."
        ]
    ],
    [
        'accessor-pairs',
        "const obj = {set a(value) {}, get 'a'() { return 1; }};",
        []
    ],
    [
        'accessor-pairs',
        'const obj = {set [a](value) {}, get [a]() { return 1; }};',
        []
    ],
    [
        'accessor-pairs',
        'const obj = {set [a](value) {}, get [b]() { return 1; }};',
        [
            '1:14 Getter is not present for setter.'
        ]
    ],
    [
        'accessor-pairs',
        'const obj = {set [a.b](value) {}, get [a.b]() { return 1; }};',
        []
    ],
    [
        'accessor-pairs',
        'const obj = {set 1(value) {}, get [1]() { return 1; }};',
        []
    ],
    [
        'accessor-pairs',
        'const obj = {a: 1, ...other, set b(value) {}};',
        [
            "1:30 Getter is not present for setter 'b'."
        ]
    ],
    [
        'accessor-pairs',
        'class A { set a(value) {} }',
        [
            "1:11 Getter is not present for class setter 'a'."
        ]
    ],
    [
        'accessor-pairs',
        'class A { static set a(value) {} get a() { return 1; } }',
        [
            "1:11 Getter is not present for class static setter 'a'."
        ]
    ],
    [
        'accessor-pairs',
        'class A { static set a(value) {} static get a() { return 1; } }',
        []
    ],
    [
        'accessor-pairs',
        'class A { set #a(value) {} }',
        [
            '1:11 Getter is not present for class private setter #a.'
        ]
    ],
    [
        'accessor-pairs',
        'class A { set #a(value) {} get #a() { return 1; } }',
        []
    ],
    [
        'accessor-pairs',
        "class A { set #a(value) {} get ['#a']() { return 1; } }",
        [
            '1:11 Getter is not present for class private setter #a.'
        ]
    ],
    [
        'accessor-pairs',
        'class A { static set [Symbol.iterator](value) {} static {} x = 1; }',
        [
            '1:11 Getter is not present for class static setter.'
        ]
    ],
    [
        'accessor-pairs',
        'const B = class { set a(value) {} };',
        [
            "1:19 Getter is not present for class setter 'a'."
        ]
    ],
    [
        'accessor-pairs',
        "Object.defineProperty(obj, 'a', {set(value) {}});",
        [
            '1:33 Getter is not present in property descriptor.'
        ]
    ],
    [
        'accessor-pairs',
        "Object.defineProperty(obj, 'a', {set: (value) => {}});",
        [
            '1:33 Getter is not present in property descriptor.'
        ]
    ],
    [
        'accessor-pairs',
        "Object.defineProperty(obj, 'a', {set(value) {}, get() {}});",
        []
    ],
    [
        'accessor-pairs',
        "Object.defineProperty(obj, 'a', {set(value) {}, 'get': getter});",
        [
            '1:33 Getter is not present in property descriptor.'
        ]
    ],
    [
        'accessor-pairs',
        "Object.defineProperty(obj, 'a', {set(value) {}, [get]: getter});",
        [
            '1:33 Getter is not present in property descriptor.'
        ]
    ],
    [
        'accessor-pairs',
        "Reflect.defineProperty(obj, 'a', {set: setter});",
        [
            '1:34 Getter is not present in property descriptor.'
        ]
    ],
    [
        'accessor-pairs',
        "Object?.defineProperty(obj, 'a', {set: setter});",
        [
            '1:34 Getter is not present in property descriptor.'
        ]
    ],
    [
        'accessor-pairs',
        "Object.defineProperty(obj, {set: setter}, 'a');",
        []
    ],
    [
        'accessor-pairs',
        "Foo.defineProperty(obj, 'a', {set: setter});",
        []
    ],
    [
        'accessor-pairs',
        "function f(Object) { Object.defineProperty(obj, 'a', {set: setter}); }",
        []
    ],
    [
        'accessor-pairs',
        'Object.create(null, {a: {set: setter}});',
        [
            '1:25 Getter is not present in property descriptor.'
        ]
    ],
    [
        'accessor-pairs',
        'Object.defineProperties(obj, {a: {set: setter}, b: {get: getter, set: setter}});',
        [
            '1:34 Getter is not present in property descriptor.'
        ]
    ],
    [
        'accessor-pairs',
        'Object.create({a: {set: setter}});',
        []
    ],
    [
        'accessor-pairs',
        'Object.defineProperties(obj, {[a]: {set: setter}, ...b});',
        [
            '1:36 Getter is not present in property descriptor.'
        ]
    ],
    [
        'accessor-pairs',
        'foo({a: {set: setter}});',
        []
    ],
    [
        'accessor-pairs',
        'const desc = {set: setter};',
        []
    ],
    [
        'accessor-pairs',
        "Object.defineProperty(obj, 'a', {value: 1});",
        []
    ],
    [
        'accessor-pairs',
        "Object.defineProperty(obj, 'a', {...desc});",
        []
    ],
    [
        'accessor-pairs',
        'Object.defineProperties(obj, {[{set: setter}]: 1});',
        []
    ],
    [
        'array-callback-return',
        'export const a = [1].map((x) => { if (x) { return 1; } });',
        [
            '1:30 Array.prototype.map() expects a value to be returned at the end of arrow function.'
        ]
    ],
    [
        'array-callback-return',
        'export const a = [1].filter(function (x) { x; });',
        [
            '1:29 Array.prototype.filter() expects a return value from function.'
        ]
    ],
    [
        'array-callback-return',
        'export const a = [1].map((x) => { return; });',
        [
            '1:35 Array.prototype.map() expects a return value from arrow function.'
        ]
    ],
    [
        'array-callback-return',
        'export const a = Array.from([1], (x) => { x; });',
        [
            '1:38 Array.from() expects a return value from arrow function.'
        ]
    ],
    [
        'array-callback-return',
        'export const a = [1].map((x) => x);',
        []
    ],
    [
        'array-callback-return',
        'export const a = [1].forEach((x) => { x; });',
        []
    ],
    [
        'array-callback-return',
        'export const a = [1].reduce((acc, x) => { if (x) { return acc; } throw new Error(); });',
        []
    ],
    [
        'array-callback-return',
        'export const a = [1]?.map((x) => { x; });',
        [
            '1:31 Array.prototype.map() expects a return value from arrow function.'
        ]
    ],
    [
        'array-callback-return',
        'export const a = [1].map(async (x) => { x; });',
        []
    ],
    [
        'array-callback-return',
        'export const a = {get b() { return [1].map(function () { }); }};',
        [
            '1:44 Array.prototype.map() expects a return value from function.'
        ]
    ],
    [
        'array-callback-return',
        'export const a = [1].map(function f() {});',
        [
            "1:26 Array.prototype.map() expects a return value from function 'f'."
        ]
    ],
    [
        'array-callback-return',
        'export const a = {m() {}, get b() { return [1].filter(() => {}); }};',
        [
            '1:58 Array.prototype.filter() expects a return value from arrow function.'
        ]
    ],
    [
        'array-callback-return',
        'export const a = [1].every(function () { return; });',
        [
            '1:42 Array.prototype.every() expects a return value from function.'
        ]
    ],
    [
        'array-callback-return',
        'export const a = Array.from(x, function () {});',
        [
            '1:32 Array.from() expects a return value from function.'
        ]
    ],
    [
        'array-callback-return',
        'export const a = [1].find((x) => { switch (x) { default: return 1; } });',
        []
    ],
    [
        'array-callback-return',
        'export const o = {m: [1].map(() => {})};',
        [
            '1:33 Array.prototype.map() expects a return value from arrow function.'
        ]
    ],
    [
        'array-callback-return',
        'export class A { m() { return [1].map(async function () {}); } }',
        []
    ],
    [
        'array-callback-return',
        'export const a = [1].map(function () { return; });',
        [
            '1:40 Array.prototype.map() expects a return value from function.'
        ]
    ],
    [
        'array-callback-return',
        'export const a = [1].map(async function* () { });',
        []
    ],
    [
        'array-callback-return',
        'export const a = Array.from(x, (v) => { v(); });',
        [
            '1:36 Array.from() expects a return value from arrow function.'
        ]
    ],
    [
        'array-callback-return',
        'export const a = x[y]((v) => { v(); });',
        []
    ],
    [
        'array-callback-return',
        'export const a = f()((v) => { v(); });',
        []
    ],
    [
        'array-callback-return',
        'export const a = Array.from(x, async (v) => { v(); }, y);',
        []
    ],
    [
        'array-callback-return',
        'export const a = Array.fromAsync(x, async (v) => { if (v) { return v; } });',
        [
            '1:47 Array.fromAsync() expects a value to be returned at the end of async arrow function.'
        ]
    ],
    [
        'array-callback-return',
        'export const a = Array.fromAsync(x, async function (v) { v(); });',
        [
            '1:37 Array.fromAsync() expects a return value from async function.'
        ]
    ],
    [
        'array-callback-return',
        'export const a = Array.fromAsync(x, async (v) => v);',
        []
    ],
    [
        'array-callback-return',
        'export const a = Array.fromAsync(x, function* (v) { v(); });',
        []
    ],
    [
        'array-callback-return',
        'export const a = Array.from(x, async (v) => { v(); });',
        []
    ],
    [
        'array-callback-return',
        'export const a = Uint8Array.from(x, (v) => { v(); });',
        [
            '1:41 Array.from() expects a return value from arrow function.'
        ]
    ],
    [
        'array-callback-return',
        'export const a = x.map(y || function (v) { v(); });',
        [
            '1:29 Array.prototype.map() expects a return value from function.'
        ]
    ],
    [
        'array-callback-return',
        'export const a = x.map(y ? (v) => { v(); } : null);',
        [
            '1:32 Array.prototype.map() expects a return value from arrow function.'
        ]
    ],
    [
        'array-callback-return',
        'export const a = x?.map((v) => { v(); });',
        [
            '1:29 Array.prototype.map() expects a return value from arrow function.'
        ]
    ],
    [
        'array-callback-return',
        'export const a = x.map((function () { return function (v) { v(); }; })());',
        [
            '1:46 Array.prototype.map() expects a return value from function.'
        ]
    ],
    [
        'array-callback-return',
        'export const a = x.map((() => { return function (v) { v(); }; })());',
        [
            '1:40 Array.prototype.map() expects a return value from function.'
        ]
    ],
    [
        'array-callback-return',
        'export const a = x.map(f(function () { return function (v) { v(); }; }));',
        []
    ],
    [
        'array-callback-return',
        'export const a = x.map(function () { return; });',
        [
            '1:38 Array.prototype.map() expects a return value from function.'
        ]
    ],
    [
        'array-callback-return',
        'export const a = x.forEach(function (v) { v(); });',
        []
    ],
    [
        'array-callback-return',
        'export const a = x["filter"]((v) => { v(); });',
        [
            '1:34 Array.prototype.filter() expects a return value from arrow function.'
        ]
    ],
    [
        'array-callback-return',
        'export const a = Array.fromAsync((v) => { v(); });',
        []
    ],
    [
        'array-callback-return',
        'export const a = f((v) => { v(); });',
        []
    ],
    [
        'array-callback-return',
        'a.b.from(x, (y) => { y; });',
        []
    ],
    [
        'array-callback-return',
        'Array.from(() => { x; }, f);',
        []
    ],
    [
        'array-callback-return',
        'x.reduce(f, () => { y; });',
        []
    ],
    [
        'array-callback-return',
        'Array.fromAsync(x, (y) => { y; });',
        [
            '1:24 Array.fromAsync() expects a return value from arrow function.'
        ]
    ],
    [
        'array-callback-return',
        'Foo.fromAsync(x, async (y) => { await y; });',
        []
    ],
    [
        'array-callback-return',
        'x.map(new function () { return (y) => { y; }; }());',
        []
    ],
    [
        'array-callback-return',
        'x.map((a) => // =>\n{ foo(a); });',
        [
            '1:11 Array.prototype.map() expects a return value from arrow function.'
        ]
    ],
    [
        'arrow-body-style',
        'const f = () => { return 1; };',
        [
            '1:17 Unexpected block statement surrounding arrow body; move the returned value immediately after the `=>`.'
        ]
    ],
    [
        'arrow-body-style',
        'const f = () => { return; };',
        [
            '1:17 Unexpected block statement surrounding arrow body; move the returned value immediately after the `=>`.'
        ]
    ],
    [
        'arrow-body-style',
        'const f = () => { return {a: 1}; };',
        [
            '1:17 Unexpected block statement surrounding arrow body; parenthesize the returned value and move it immediat' +
                'ely after the `=>`.'
        ]
    ],
    [
        'arrow-body-style',
        'const f = () => { return ({a: 1}); };',
        [
            '1:17 Unexpected block statement surrounding arrow body; move the returned value immediately after the `=>`.'
        ]
    ],
    [
        'arrow-body-style',
        'const f = () => { return /* c */ {a: 1}; };',
        [
            '1:17 Unexpected block statement surrounding arrow body; parenthesize the returned value and move it immediat' +
                'ely after the `=>`.'
        ]
    ],
    [
        'arrow-body-style',
        'const f = () => { return // c\n {a: 1}; };',
        []
    ],
    [
        'arrow-body-style',
        'const f = () => { return {}.toString(); };',
        [
            '1:17 Unexpected block statement surrounding arrow body; parenthesize the returned value and move it immediat' +
                'ely after the `=>`.'
        ]
    ],
    [
        'arrow-body-style',
        'const f = () => {\n    return a in b;\n};',
        [
            '1:17 Unexpected block statement surrounding arrow body; move the returned value immediately after the `=>`.'
        ]
    ],
    [
        'arrow-body-style',
        'const f = () => 1;',
        []
    ],
    [
        'arrow-body-style',
        'const f = () => ({a: 1});',
        []
    ],
    [
        'arrow-body-style',
        'const f = () => {};',
        []
    ],
    [
        'arrow-body-style',
        'const f = () => { foo(); };',
        []
    ],
    [
        'arrow-body-style',
        'const f = () => { foo(); return 1; };',
        []
    ],
    [
        'arrow-body-style',
        'const f = () => { if (a) { return 1; } };',
        []
    ],
    [
        'arrow-body-style',
        'const f = async (x) => { return await x; };',
        [
            '1:24 Unexpected block statement surrounding arrow body; move the returned value immediately after the `=>`.'
        ]
    ],
    [
        'arrow-body-style',
        'const f = () => { return () => { return 2; }; };',
        [
            '1:17 Unexpected block statement surrounding arrow body; move the returned value immediately after the `=>`.',
            '1:32 Unexpected block statement surrounding arrow body; move the returned value immediately after the `=>`.'
        ]
    ],
    [
        'arrow-body-style',
        'function g() { return 1; }',
        []
    ],
    [
        'arrow-body-style',
        'const f = () => { return `x`; };',
        [
            '1:17 Unexpected block statement surrounding arrow body; move the returned value immediately after the `=>`.'
        ]
    ],
    [
        'arrow-body-style',
        'const f = () => { return(1); };',
        [
            '1:17 Unexpected block statement surrounding arrow body; move the returned value immediately after the `=>`.'
        ]
    ],
    [
        'arrow-body-style',
        'const f = () => { return [1]; };',
        [
            '1:17 Unexpected block statement surrounding arrow body; move the returned value immediately after the `=>`.'
        ]
    ],
    [
        'camelcase',
        'const foo_bar = 1;',
        [
            "1:7 Identifier 'foo_bar' is not in camel case."
        ]
    ],
    [
        'camelcase',
        'const fooBar = 1; const FOO_BAR = 2; const _foo = 3; const foo_ = 4; const __foo__ = 5;',
        []
    ],
    [
        'camelcase',
        'let foo_bar; foo_bar = 2; foo_bar++; console.log(foo_bar);',
        [
            "1:5 Identifier 'foo_bar' is not in camel case.",
            "1:14 Identifier 'foo_bar' is not in camel case.",
            "1:27 Identifier 'foo_bar' is not in camel case."
        ]
    ],
    [
        'camelcase',
        'var foo_bar = 1; var foo_bar = 2;',
        [
            "1:5 Identifier 'foo_bar' is not in camel case."
        ]
    ],
    [
        'camelcase',
        'function foo_bar(a_b, {c_d}, [e_f], ...g_h) { return a_b + c_d + e_f + g_h; }',
        [
            "1:10 Identifier 'foo_bar' is not in camel case.",
            "1:18 Identifier 'a_b' is not in camel case.",
            "1:24 Identifier 'c_d' is not in camel case.",
            "1:31 Identifier 'e_f' is not in camel case.",
            "1:40 Identifier 'g_h' is not in camel case.",
            "1:54 Identifier 'a_b' is not in camel case.",
            "1:60 Identifier 'c_d' is not in camel case.",
            "1:66 Identifier 'e_f' is not in camel case.",
            "1:72 Identifier 'g_h' is not in camel case."
        ]
    ],
    [
        'camelcase',
        'const fn = function foo_bar() { return foo_bar; };',
        [
            "1:21 Identifier 'foo_bar' is not in camel case.",
            "1:40 Identifier 'foo_bar' is not in camel case."
        ]
    ],
    [
        'camelcase',
        'const fn = (a_b = 1) => a_b;',
        [
            "1:13 Identifier 'a_b' is not in camel case.",
            "1:25 Identifier 'a_b' is not in camel case."
        ]
    ],
    [
        'camelcase',
        'class Foo_bar { method() { return Foo_bar; } }',
        [
            "1:7 Identifier 'Foo_bar' is not in camel case.",
            "1:35 Identifier 'Foo_bar' is not in camel case."
        ]
    ],
    [
        'camelcase',
        'const X = class Foo_bar {};',
        [
            "1:17 Identifier 'Foo_bar' is not in camel case."
        ]
    ],
    [
        'camelcase',
        'try { x(); } catch (err_x) { log(err_x); }',
        [
            "1:21 Identifier 'err_x' is not in camel case."
        ]
    ],
    [
        'camelcase',
        "import foo_bar from 'x'; import {a_b} from 'y'; import {c_d as e_f} from 'z'; import * as g_h from 'w'; log(foo_" +
            'bar, a_b, e_f, g_h);',
        [
            "1:8 Identifier 'foo_bar' is not in camel case.",
            "1:34 Identifier 'a_b' is not in camel case.",
            "1:64 Identifier 'e_f' is not in camel case.",
            "1:91 Identifier 'g_h' is not in camel case."
        ]
    ],
    [
        'camelcase',
        "import {c_d as e} from 'z'; log(e);",
        []
    ],
    [
        'camelcase',
        'foo_bar(); new Foo_bar(); log(foo_bar); call(x, foo_bar); x = foo_bar; foo_bar.y = 1;',
        [
            "1:63 Identifier 'foo_bar' is not in camel case.",
            "1:72 Identifier 'foo_bar' is not in camel case."
        ]
    ],
    [
        'camelcase',
        'foo_bar = 1; ({a: foo_bar} = x); [foo_bar] = y;',
        [
            "1:1 Identifier 'foo_bar' is not in camel case.",
            "1:19 Identifier 'foo_bar' is not in camel case.",
            "1:35 Identifier 'foo_bar' is not in camel case."
        ]
    ],
    [
        'camelcase',
        'function f(a = foo_bar, {b = foo_bar} = {}) {}',
        []
    ],
    [
        'camelcase',
        'const a_b = 1; f(a_b); new F(a_b); function g(c = a_b) {}',
        [
            "1:7 Identifier 'a_b' is not in camel case."
        ]
    ],
    [
        'camelcase',
        'const obj = {foo_bar: 1, [foo_baz]: 2, "foo_qux": 3, foo_m() {}, get foo_g() { return 1; }};',
        [
            "1:14 Identifier 'foo_bar' is not in camel case.",
            "1:27 Identifier 'foo_baz' is not in camel case.",
            "1:54 Identifier 'foo_m' is not in camel case.",
            "1:70 Identifier 'foo_g' is not in camel case."
        ]
    ],
    [
        'camelcase',
        'const {foo_bar} = obj; const {a_b: aB} = obj; const {cD: c_d} = obj; const {e_f = 1} = obj;',
        [
            "1:8 Identifier 'foo_bar' is not in camel case.",
            "1:58 Identifier 'c_d' is not in camel case.",
            "1:77 Identifier 'e_f' is not in camel case."
        ]
    ],
    [
        'camelcase',
        'const obj = {foo_bar}; const obj2 = {a_b: a_b};',
        [
            "1:14 Identifier 'foo_bar' is not in camel case.",
            "1:38 Identifier 'a_b' is not in camel case.",
            "1:43 Identifier 'a_b' is not in camel case."
        ]
    ],
    [
        'camelcase',
        'class A { foo_bar = 1; #priv_x = 2; foo_m() {} static foo_s() {} get #priv_g() { return this.#priv_x; } [foo_c]() {} }',
        [
            "1:11 Identifier 'foo_bar' is not in camel case.",
            '1:24 #priv_x is not in camel case.',
            "1:37 Identifier 'foo_m' is not in camel case.",
            "1:55 Identifier 'foo_s' is not in camel case.",
            '1:70 #priv_g is not in camel case.',
            "1:106 Identifier 'foo_c' is not in camel case."
        ]
    ],
    [
        'camelcase',
        'obj.foo_bar = 1; obj.foo_baz; obj.foo_qux(); obj["foo_x"] = 1; ({a: obj.foo_y} = x); [obj.foo_z] = y; [...obj.fo' +
            'o_w] = y;',
        [
            "1:5 Identifier 'foo_bar' is not in camel case.",
            "1:73 Identifier 'foo_y' is not in camel case.",
            "1:91 Identifier 'foo_z' is not in camel case.",
            "1:111 Identifier 'foo_w' is not in camel case."
        ]
    ],
    [
        'camelcase',
        'obj.foo_bar += 1; obj.foo_bar++; for (obj.foo_x of y) {} function f(a = obj.foo_bar) {} ({[obj.foo_k]: v} = x);',
        [
            "1:5 Identifier 'foo_bar' is not in camel case."
        ]
    ],
    [
        'camelcase',
        '[x = obj.foo_def] = y; ({a: obj.foo_bar} = {});',
        [
            "1:33 Identifier 'foo_bar' is not in camel case."
        ]
    ],
    [
        'camelcase',
        "export {a_b} from 'x'; export {c as d_e} from 'y'; export * as f_g from 'z'; export * from 'w';",
        [
            "1:9 Identifier 'a_b' is not in camel case.",
            "1:37 Identifier 'd_e' is not in camel case.",
            "1:64 Identifier 'f_g' is not in camel case."
        ]
    ],
    [
        'camelcase',
        "const a_b = 1; export {a_b}; export {a_b as c_d}; export {a_b as 'e_f'};",
        [
            "1:7 Identifier 'a_b' is not in camel case.",
            "1:24 Identifier 'a_b' is not in camel case.",
            "1:38 Identifier 'a_b' is not in camel case.",
            "1:45 Identifier 'c_d' is not in camel case.",
            "1:59 Identifier 'a_b' is not in camel case."
        ]
    ],
    [
        'camelcase',
        'foo_bar: for (;;) { break foo_bar; } outer_x: while (x) { continue outer_x; } for (;;) { break; }',
        [
            "1:1 Identifier 'foo_bar' is not in camel case.",
            "1:27 Identifier 'foo_bar' is not in camel case.",
            "1:38 Identifier 'outer_x' is not in camel case.",
            "1:68 Identifier 'outer_x' is not in camel case."
        ]
    ],
    [
        'camelcase',
        'console.log(foo_bar_baz); window.foo_bar = 1; ALL_CAPS = 1;',
        [
            "1:34 Identifier 'foo_bar' is not in camel case."
        ]
    ],
    [
        'camelcase',
        'const _ = 1; const __ = 2; const a__b = 3; const $_$ = 4;',
        [
            "1:34 Identifier 'a__b' is not in camel case."
        ]
    ],
    [
        'camelcase',
        'function f() { const loc_var = 1; return () => loc_var; }',
        [
            "1:22 Identifier 'loc_var' is not in camel case.",
            "1:48 Identifier 'loc_var' is not in camel case."
        ]
    ],
    [
        'camelcase',
        'for (const k_v of x) {} for (let a_b in y) {} for (var c_d = 0; c_d < 1; c_d++) {}',
        [
            "1:12 Identifier 'k_v' is not in camel case.",
            "1:34 Identifier 'a_b' is not in camel case.",
            "1:56 Identifier 'c_d' is not in camel case.",
            "1:65 Identifier 'c_d' is not in camel case.",
            "1:74 Identifier 'c_d' is not in camel case."
        ]
    ],
    [
        'camelcase',
        "import {x} from 'y' with {type_x: 'json'};",
        []
    ],
    [
        'camelcase',
        'const {a: {b_c}} = obj; const [{d_e}] = arr;',
        [
            "1:12 Identifier 'b_c' is not in camel case.",
            "1:33 Identifier 'd_e' is not in camel case."
        ]
    ],
    [
        'camelcase',
        'label: { break label; }',
        []
    ],
    [
        'camelcase',
        'let my_var;\n[my_var = 1] = x;',
        [
            "1:5 Identifier 'my_var' is not in camel case.",
            "2:2 Identifier 'my_var' is not in camel case."
        ]
    ],
    [
        'camelcase',
        'const obj = {a: b.my_prop};',
        []
    ],
    [
        'camelcase',
        "class A { 'my_method'() {} 'my_field' = 1; }",
        []
    ],
    [
        'camelcase',
        'class A { #my_field; m() { this.#my_field = 1; } }',
        [
            '1:11 #my_field is not in camel case.'
        ]
    ],
    [
        'class-methods-use-this',
        'export class A { m() {} }',
        [
            "1:18 Expected 'this' to be used by class method 'm'."
        ]
    ],
    [
        'class-methods-use-this',
        'export class A { m() { return this; } }',
        []
    ],
    [
        'class-methods-use-this',
        'export class A { static m() {} }',
        []
    ],
    [
        'class-methods-use-this',
        'export class A { constructor() {} }',
        []
    ],
    [
        'class-methods-use-this',
        'export class A { get a() { return 1; } }',
        [
            "1:18 Expected 'this' to be used by class getter 'a'."
        ]
    ],
    [
        'class-methods-use-this',
        'export class A { set a(v) { x = v; } }',
        [
            "1:18 Expected 'this' to be used by class setter 'a'."
        ]
    ],
    [
        'class-methods-use-this',
        'export class A { #m() {} n() { this.#m(); } }',
        [
            "1:18 Expected 'this' to be used by class private method #m."
        ]
    ],
    [
        'class-methods-use-this',
        'export class A { m() { return () => this; } }',
        []
    ],
    [
        'class-methods-use-this',
        'export class A { m() { return function () { return this; }; } }',
        [
            "1:18 Expected 'this' to be used by class method 'm'."
        ]
    ],
    [
        'class-methods-use-this',
        'export class A { a = () => 1; }',
        [
            "1:18 Expected 'this' to be used by class method 'a'."
        ]
    ],
    [
        'class-methods-use-this',
        'export class A { a = () => this; }',
        []
    ],
    [
        'class-methods-use-this',
        'export class A { a = function () {}; }',
        [
            "1:18 Expected 'this' to be used by class method 'a'."
        ]
    ],
    [
        'class-methods-use-this',
        'export class A { static a = () => 1; }',
        []
    ],
    [
        'class-methods-use-this',
        'export class A { a = 1; }',
        []
    ],
    [
        'class-methods-use-this',
        'export class A extends B { m() { return super.m(); } } class B { m() { return this; } }',
        []
    ],
    [
        'class-methods-use-this',
        'export class A { async m() {} }',
        [
            "1:18 Expected 'this' to be used by class async method 'm'."
        ]
    ],
    [
        'class-methods-use-this',
        'export class A { *m() {} }',
        [
            "1:18 Expected 'this' to be used by class generator method 'm'."
        ]
    ],
    [
        'class-methods-use-this',
        "export class A { 'm'() {} }",
        [
            "1:18 Expected 'this' to be used by class method 'm'."
        ]
    ],
    [
        'class-methods-use-this',
        'export class A { [x]() {} }',
        [
            "1:18 Expected 'this' to be used by class method."
        ]
    ],
    [
        'class-methods-use-this',
        'export class A { m() { class B { [this.x] = 1; } return B; } }',
        []
    ],
    [
        'class-methods-use-this',
        'export class A { m() { class B { n() { return this; } } return B; } }',
        [
            "1:18 Expected 'this' to be used by class method 'm'."
        ]
    ],
    [
        'class-methods-use-this',
        'export class A { m() { return { n() { return this; } }; } }',
        [
            "1:18 Expected 'this' to be used by class method 'm'."
        ]
    ],
    [
        'class-methods-use-this',
        'export class A { static { this.x = 1; } m() {} }',
        [
            "1:41 Expected 'this' to be used by class method 'm'."
        ]
    ],
    [
        'class-methods-use-this',
        'export class A { a = this.b; m() {} }',
        [
            "1:30 Expected 'this' to be used by class method 'm'."
        ]
    ],
    [
        'class-methods-use-this',
        'export class A { #a = () => 1; }',
        [
            "1:18 Expected 'this' to be used by class private method #a."
        ]
    ],
    [
        'class-methods-use-this',
        'export const o = { m() {} };',
        []
    ],
    [
        'class-methods-use-this',
        'export class A { [this.x] = () => 1; }',
        [
            "1:18 Expected 'this' to be used by class method."
        ]
    ],
    [
        'class-methods-use-this',
        'export class A { async *m() {} }',
        [
            "1:18 Expected 'this' to be used by class async generator method 'm'."
        ]
    ],
    [
        'class-methods-use-this',
        'export class A { static #m() {} static n() { A.#m(); } }',
        []
    ],
    [
        'class-methods-use-this',
        'class A { m() { return class { [x] = 1; }; } }',
        [
            "1:11 Expected 'this' to be used by class method 'm'."
        ]
    ],
    [
        'class-methods-use-this',
        'class A { m() { return class { x = this; }; } }',
        [
            "1:11 Expected 'this' to be used by class method 'm'."
        ]
    ],
    [
        'class-methods-use-this',
        'class A extends B { m() { return class { [super.x] = 1; }; } }',
        []
    ],
    [
        'class-methods-use-this',
        'class A { m() { this.x = 1; return () => 1; } }',
        []
    ],
    [
        'class-methods-use-this',
        'class A { m() { return class { [f(function () { return this; })] = 1; }; } }',
        [
            "1:11 Expected 'this' to be used by class method 'm'."
        ]
    ],
    [
        'class-methods-use-this',
        'class A { [() => 1] = 1; [function () {}] = 2; }',
        []
    ],
    [
        'class-methods-use-this',
        'class A { m() { return class { [class { x = this; }] = 1; }; } }',
        [
            "1:11 Expected 'this' to be used by class method 'm'."
        ]
    ],
    [
        'class-methods-use-this',
        'class A { m() { return class { [class extends this.B {}] = 1; }; } }',
        []
    ],
    [
        'class-methods-use-this',
        'class A { m() { return class { [class { [this.k] = 1; }] = 1; }; } }',
        []
    ],
    [
        'class-methods-use-this',
        'class A { m() { return class { [class { static { this.x = 1; } }] = 1; }; } }',
        [
            "1:11 Expected 'this' to be used by class method 'm'."
        ]
    ],
    [
        'class-methods-use-this',
        'class A { m() { return class { [class { n() { return this; } }] = 1; }; } }',
        [
            "1:11 Expected 'this' to be used by class method 'm'."
        ]
    ],
    [
        'class-methods-use-this',
        'class A { m() { return class { [class extends B { [k] = () => this; }] = 1; }; } }',
        [
            "1:11 Expected 'this' to be used by class method 'm'."
        ]
    ],
    [
        'class-methods-use-this',
        'class A { m() { return class { [class { [() => this] = 1; }]() {} }; } }',
        [
            "1:32 Expected 'this' to be used by class method."
        ]
    ],
    [
        'consistent-return',
        'export function f(x) { if (x) { return 1; } }',
        [
            "1:17 Expected to return a value at the end of function 'f'."
        ]
    ],
    [
        'consistent-return',
        'export function f(x) { if (x) { return 1; } return; }',
        [
            "1:45 Function 'f' expected a return value."
        ]
    ],
    [
        'consistent-return',
        'export function f(x) { if (x) { return; } return 1; }',
        [
            "1:43 Function 'f' expected no return value."
        ]
    ],
    [
        'consistent-return',
        'export function f(x) { if (x) { return 1; } else { return 2; } }',
        []
    ],
    [
        'consistent-return',
        'export function f(x) { switch (x) { case 1: return 1; default: throw new Error(); } }',
        []
    ],
    [
        'consistent-return',
        'export function f(x) { while (true) { if (x) { return 1; } } }',
        []
    ],
    [
        'consistent-return',
        'export function f(x) { try { return x(); } catch { return null; } }',
        []
    ],
    [
        'consistent-return',
        'export function f(x) { try { return x(); } finally { x(); } }',
        []
    ],
    [
        'consistent-return',
        'export const f = (x) => { if (x) { return 1; } };',
        [
            '1:22 Expected to return a value at the end of arrow function.'
        ]
    ],
    [
        'consistent-return',
        'export function f(x) { for (;;) { if (x) { break; } return 1; } }',
        [
            "1:17 Expected to return a value at the end of function 'f'."
        ]
    ],
    [
        'consistent-return',
        'export function f(x) { a: { if (x) { break a; } return 1; } }',
        [
            "1:17 Expected to return a value at the end of function 'f'."
        ]
    ],
    [
        'consistent-return',
        'export function f(x) { do { return 1; } while (x); }',
        []
    ],
    [
        'consistent-return',
        'export function f(x) { do { if (x) { continue; } return 1; } while (x); }',
        [
            "1:17 Expected to return a value at the end of function 'f'."
        ]
    ],
    [
        'consistent-return',
        'export function f(x) { switch (x) { case 1: return 1; default: break; } }',
        [
            "1:17 Expected to return a value at the end of function 'f'."
        ]
    ],
    [
        'consistent-return',
        'export function f(x) { switch (x) { case 1: return 1; case 2: return 2; } }',
        [
            "1:17 Expected to return a value at the end of function 'f'."
        ]
    ],
    [
        'consistent-return',
        'export class A { m(x) { if (x) { return 1; } } }',
        [
            "1:18 Expected to return a value at the end of method 'm'."
        ]
    ],
    [
        'consistent-return',
        'export function f(x) { if (x) { return 1; } else if (x > 1) { return 2; } }',
        [
            "1:17 Expected to return a value at the end of function 'f'."
        ]
    ],
    [
        'consistent-return',
        'export const o = {m(x) { if (x) { return 1; } }};',
        [
            "1:19 Expected to return a value at the end of method 'm'."
        ]
    ],
    [
        'consistent-return',
        'export const o = {get m() { if (this) { return 1; } return; }};',
        [
            "1:53 Getter 'm' expected a return value."
        ]
    ],
    [
        'consistent-return',
        'export class A { static m(x) { if (x) { return 1; } } }',
        [
            "1:25 Expected to return a value at the end of static method 'm'."
        ]
    ],
    [
        'consistent-return',
        'export const f = function (x) { if (x) { return 1; } };',
        [
            '1:18 Expected to return a value at the end of function.'
        ]
    ],
    [
        'consistent-return',
        'export function f(x) { if (x) { return; } }',
        []
    ],
    [
        'consistent-return',
        'export function f(x) { const g = () => { return 1; }; if (x) { return; } return g; }',
        [
            "1:74 Function 'f' expected no return value."
        ]
    ],
    [
        'consistent-return',
        'export const o = {get a() { if (x) { return 1; } }};',
        [
            "1:24 Expected to return a value at the end of getter 'a'."
        ]
    ],
    [
        'consistent-return',
        'export const o = {set a(v) { if (v) { return 1; } }};',
        [
            "1:24 Expected to return a value at the end of setter 'a'."
        ]
    ],
    [
        'consistent-return',
        'export const o = {[a]() { if (x) { return 1; } }};',
        [
            '1:20 Expected to return a value at the end of method.'
        ]
    ],
    [
        'consistent-return',
        'export class A { get a() { if (x) { return 1; } } }',
        [
            "1:22 Expected to return a value at the end of getter 'a'."
        ]
    ],
    [
        'consistent-return',
        'export class A { #m(x) { if (x) { return 1; } } }',
        [
            '1:18 Expected to return a value at the end of private method #m.'
        ]
    ],
    [
        'consistent-return',
        'export const f = async function* g(x) { if (x) { return 1; } };',
        [
            "1:34 Expected to return a value at the end of async generator function 'g'."
        ]
    ],
    [
        'consistent-return',
        'export class A { static async m(x) { if (x) { return 1; } } }',
        [
            "1:31 Expected to return a value at the end of static async method 'm'."
        ]
    ],
    [
        'consistent-return',
        'export class A { #m(x) { if (x) { return 1; } } n() { return this.#m(); } }',
        [
            '1:18 Expected to return a value at the end of private method #m.'
        ]
    ],
    [
        'consistent-return',
        'export function MurmurHash(x) { if (x) { return x; } }',
        []
    ],
    [
        'consistent-return',
        'export function f(x) { if (!x) { return; } if (x) { return x; } }',
        [
            "1:53 Function 'f' expected no return value."
        ]
    ],
    [
        'consistent-return',
        'export function f(x) { if (x) { return x; } }',
        [
            "1:17 Expected to return a value at the end of function 'f'."
        ]
    ],
    [
        'consistent-return',
        'export const A = function Foo(x) { if (x) { return x; } };',
        []
    ],
    [
        'consistent-return',
        'export class A extends B { constructor(x) { super(); if (x) { return x; } } }',
        []
    ],
    [
        'consistent-return',
        'export class A { m(x) { if (x) { return x; } } }',
        [
            "1:18 Expected to return a value at the end of method 'm'."
        ]
    ],
    [
        'consistent-return',
        'export const a = (x) => { if (x) { return x; } };',
        [
            '1:22 Expected to return a value at the end of arrow function.'
        ]
    ],
    [
        'consistent-return',
        'export function \u00c9t(x) { if (x) { return x; } }',
        []
    ],
    [
        'consistent-return',
        'export const a = {[function () { if (x) { return 1; } }]: 1};',
        [
            '1:20 Expected to return a value at the end of function.'
        ]
    ],
    [
        'consistent-return',
        'function f() { g(); }',
        []
    ],
    [
        'consistent-return',
        'export const f = (a) => /* a => b */ { if (a) { return 1; } };',
        [
            '1:22 Expected to return a value at the end of arrow function.'
        ]
    ],
    [
        'consistent-return',
        'export const f = (/* => */) => { if (g()) { return 1; } };',
        [
            '1:29 Expected to return a value at the end of arrow function.'
        ]
    ],
    [
        'consistent-return',
        'export const f = (a, b = () => a) => { if (b) { return 1; } };',
        [
            '1:35 Expected to return a value at the end of arrow function.'
        ]
    ],
    [
        'consistent-return',
        'export class A { constructor() { if (a) { return 1; } return; } }',
        [
            '1:55 Constructor expected a return value.'
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { } } class B {}',
        [
            "1:28 Expected to call 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { if (x) { super(); } } } class B {}',
        [
            "1:28 Lacked a call of 'super()' in some code paths."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { if (x) { super(); } else { super(); } } } class B {}',
        []
    ],
    [
        'constructor-super',
        'export class A extends null { constructor() { super(); } }',
        [
            "1:47 Unexpected 'super()' because 'super' is not a constructor."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { if (x) { return; } super(); } } class B {}',
        [
            "1:28 Lacked a call of 'super()' in some code paths."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { if (x) { throw new Error(); } super(); } } class B {}',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { x && super(); } } class B {}',
        [
            "1:28 Lacked a call of 'super()' in some code paths."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { x ? super() : super(); } } class B {}',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { try { super(); } catch { super(); } } } class B {}',
        [
            "1:70 Unexpected duplicate 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { for (const y of x) { super(y); } } } class B {}',
        [
            "1:28 Lacked a call of 'super()' in some code paths.",
            "1:66 Unexpected duplicate 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { x || super(); } } class B {}',
        [
            "1:28 Lacked a call of 'super()' in some code paths."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { x ?? super(); } } class B {}',
        [
            "1:28 Lacked a call of 'super()' in some code paths."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { const f = function () { super(); }; f(); } }',
        [
            "1:68 (parse) Parsing error: 'super' keyword outside a method"
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { class C extends B { constructor() { super(); } } super(C); } } class B {}',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { const C = class extends B {}; super(C); } } class B {}',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { if (x) { super(); return; } super(); } } class B {}',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { do { super(); } while (x); } } class B {}',
        [
            "1:50 Unexpected duplicate 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { for (;;) { super(); break; } } } class B {}',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { for (const y in x) { super(y); } } } class B {}',
        [
            "1:28 Lacked a call of 'super()' in some code paths.",
            "1:66 Unexpected duplicate 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { try { super(); } finally { x(); } } } class B {}',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { try { x(); } catch { return; } super(); } } class B {}',
        [
            "1:28 Lacked a call of 'super()' in some code paths."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { switch (x) { case 1: super(); break; default: super(); } } } class B {}',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { a: { super(); } } } class B {}',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { function f() {} super(f); } } class B {}',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { class C extends x {} super(C); } } class B {}',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { if (x) { throw new Error(); } else { return; } } } class B {}',
        [
            "1:28 Expected to call 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { for (let i = 0; i < x; i++) { x(); } super(); } } class B {}',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { return x; } } class B {}',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { m() {} } class B {}',
        []
    ],
    [
        'constructor-super',
        'export class A { constructor() {} }',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { x(() => super()); } } class B {}',
        [
            "1:28 Expected to call 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { try { x(); } catch { super(); } } } class B {}',
        [
            "1:28 Lacked a call of 'super()' in some code paths."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { return; super(); } } class B {}',
        [
            "1:28 Expected to call 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends (undefined ||= B) { constructor() { super(); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends (undefined ??= 1) { constructor() { super(); } }',
        [
            "1:60 Unexpected 'super()' because 'super' is not a constructor."
        ]
    ],
    [
        'constructor-super',
        'export class A extends (a || b) { constructor() { super(); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends (a && 1) { constructor() { super(); } }',
        [
            "1:51 Unexpected 'super()' because 'super' is not a constructor."
        ]
    ],
    [
        'constructor-super',
        'export class A extends (a ?? 1) { constructor() { super(); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends (1 || b) { constructor() { super(); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends (a ? b : 1) { constructor() { super(); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends (a ??= 1) { constructor() { super(); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends (a &&= B) { constructor() { super(); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends (a, B) { constructor() { super(); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends 5 { constructor() { super(); } }',
        [
            "1:44 Unexpected 'super()' because 'super' is not a constructor."
        ]
    ],
    [
        'constructor-super',
        'export class A extends null { constructor() {} }',
        [
            "1:31 Expected to call 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends (a, null) { constructor() { super(); } }',
        [
            "1:52 Unexpected 'super()' because 'super' is not a constructor."
        ]
    ],
    [
        'constructor-super',
        'export class A extends (a && B) { constructor() { super(); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends (a || null) { constructor() { super(); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends (a ? null : 1) { constructor() { super(); } }',
        [
            "1:57 Unexpected 'super()' because 'super' is not a constructor."
        ]
    ],
    [
        'constructor-super',
        'export class A extends (a = 1) { constructor() { super(); } }',
        [
            "1:50 Unexpected 'super()' because 'super' is not a constructor."
        ]
    ],
    [
        'constructor-super',
        'export class A extends (a ||= 1) { constructor() { super(); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends (a += 1) { constructor() { super(); } }',
        [
            "1:51 Unexpected 'super()' because 'super' is not a constructor."
        ]
    ],
    [
        'constructor-super',
        'export class A extends undefined { constructor() { super(); super(); } }',
        [
            "1:52 Unexpected 'super()' because 'super' is not a constructor.",
            "1:61 Unexpected duplicate 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends `x` { constructor() { super(); } }',
        [
            "1:46 Unexpected 'super()' because 'super' is not a constructor."
        ]
    ],
    [
        'constructor-super',
        'export function f() { return class extends new.target { constructor() { super(); } }; }',
        []
    ],
    [
        'constructor-super',
        'export class A extends null { constructor() { return {}; } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends B.c { constructor() { super(); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends f() { constructor() { super(); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends class {} { constructor() { super(); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends function () {} { constructor() { super(); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends this { constructor() { super(); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends new B() { constructor() { super(); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends a?.b { constructor() { super(); } }',
        []
    ],
    [
        'constructor-super',
        'export function* g() { yield class extends (yield) { constructor() { super(); } }; }',
        []
    ],
    [
        'constructor-super',
        'export class A extends tag`x` { constructor() { super(); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { super(); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { super(super()); } } class B {}',
        [
            "1:45 Unexpected duplicate 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { super(class {}); } } class B {}',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { x ? x() : super(); } } class B {}',
        [
            "1:28 Lacked a call of 'super()' in some code paths."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { x ? super() : x(); } } class B {}',
        [
            "1:28 Lacked a call of 'super()' in some code paths."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { x ? super() : x(); super(); } } class B {}',
        [
            "1:64 Unexpected duplicate 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { x ? x() : super(); super(); } } class B {}',
        [
            "1:64 Unexpected duplicate 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { if (x) { return; } else { return; } super(); } } class B {}',
        [
            "1:28 Expected to call 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { if (x) { throw new Error(); } else { super(); } } } class B {}',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { if (x) { super(); } else { throw new Error(); } } } class B {}',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { if (x) { super(); } super(); } } class B {}',
        [
            "1:65 Unexpected duplicate 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { if (x) { x(); } else { super(); } super(); } } class B {}',
        [
            "1:79 Unexpected duplicate 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { if (x) { x(); } else { super(); return; } super(); } } class B {}',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { for (const y of x) { if (y) { super(); continue; } break; } } } class B {}',
        [
            "1:28 Lacked a call of 'super()' in some code paths.",
            "1:75 Unexpected duplicate 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { do { x(); } while (x.a); super(); } } class B {}',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { for (const y of x) { while (y) { super(); break; } } } } class B {}',
        [
            "1:28 Lacked a call of 'super()' in some code paths.",
            "1:78 Unexpected duplicate 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { while (x) { super(); break; } super(); } } class B {}',
        [
            "1:75 Unexpected duplicate 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { while (x) { super(); break; } } } class B {}',
        [
            "1:28 Lacked a call of 'super()' in some code paths."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { super(); try { if (x) { return; } else { throw new Error(); } } catc' +
            'h { super(); } } } class B {}',
        [
            "1:117 Unexpected duplicate 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { try { x(); } finally { super(); } } } class B {}',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { switch (x) { case 1: super(); break; } } } class B {}',
        [
            "1:28 Lacked a call of 'super()' in some code paths."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { switch (x) { case 1: x(); default: super(); } } } class B {}',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { switch (x) { case 1: throw new Error(); default: super(); } } } class B {}',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { switch (x) { case 1: super(); break; default: x(); } } } class B {}',
        [
            "1:28 Lacked a call of 'super()' in some code paths."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { switch (x) { case 1: super(); break; } super(); } } class B {}',
        [
            "1:84 Unexpected duplicate 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { switch (x) { case 1: x(); break; } super(); } } class B {}',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { switch (x) { case 1: super(); return; } super(); } } class B {}',
        []
    ],
    [
        'constructor-super',
        'export class A extends (a = B) { constructor() { super(); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends (null || 1) { constructor() { super(); } }',
        [
            "1:54 Unexpected 'super()' because 'super' is not a constructor."
        ]
    ],
    [
        'constructor-super',
        'export class A extends (a ? 1 : b) { constructor() { super(); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { switch (x) { case 1: super(); default: x(); } } }',
        [
            "1:28 Lacked a call of 'super()' in some code paths."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { switch (x) { case 1: super(); break; default: super(); } } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { switch (x) { case 1: case 2: super(); break; default: super(); } } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { switch (x) { default: super(); case 1: x(); } } }',
        [
            "1:28 Lacked a call of 'super()' in some code paths."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { switch (x) { case 1: x(); default: super(); } } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { switch (x) { case 1: super(); default: super(); } } }',
        [
            "1:84 Unexpected duplicate 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { for (let i = 0; i < x; i++) { x(i); } super(); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { for (let i = super(); i < x; i++) { x(i); } } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { for (let i = 0; super(); i++) { break; } } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { for (const item of super()) { x(item); } } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(x) { for (const key in x) { x(key); } super(); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { for (const item of items) { if (item.ok) { super(item); return; } } super(null); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { for (;;) { if (a) { continue; } super(); break; } } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { while (a) { if (b) { super(); return; } } super(); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { while (true) { if (x) { super(); break; } } this.x = 1; } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { foo: { if (a) { break foo; } super(); } } }',
        [
            "1:28 Lacked a call of 'super()' in some code paths."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { foo: { if (a) { super(); break foo; } super(); } } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { switch (a) { case 1: if (b) { break; } super(); break; default: super(); } } }',
        [
            "1:28 Lacked a call of 'super()' in some code paths."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { switch (a) { case 1: super(); break; case 2: default: super(); } } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { switch (a) { case 1: super(); case 2: super(); break; default: super(); } } }',
        [
            "1:82 Unexpected duplicate 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { switch (a) { } super(); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { for (const a of b) { if (a) { super(); continue; } foo(); } } }',
        [
            "1:28 Lacked a call of 'super()' in some code paths.",
            "1:74 Unexpected duplicate 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { for (const a of b) { if (a) { super(1); return; } super(2); } } }',
        [
            "1:28 Lacked a call of 'super()' in some code paths.",
            "1:74 Unexpected duplicate 'super()'.",
            "1:94 Unexpected duplicate 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { do { if (a) { continue; } super(); break; } while (b); } }',
        [
            "1:28 Lacked a call of 'super()' in some code paths."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { do { if (a) { break; } super(); } while (b); } }',
        [
            "1:28 Lacked a call of 'super()' in some code paths.",
            "1:67 Unexpected duplicate 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { do { if (a) { super(); break; } } while (true); } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { for (;;) { foo(); } } }',
        [
            "1:28 Expected to call 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { outer: for (const a of b) { for (const c of d) { if (c) { super(); continue ' +
            'outer; } } } } }',
        [
            "1:28 Lacked a call of 'super()' in some code paths.",
            "1:102 Unexpected duplicate 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { outer: for (const a of b) { for (const c of d) { if (c) { super(); break outer; } ' +
            '} } } }',
        [
            "1:28 Lacked a call of 'super()' in some code paths."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor(a = super()) { this.a = a; } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { try { super(); } finally { super(); } } }',
        [
            "1:71 Unexpected duplicate 'super()'."
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { try { foo(); } finally { super(); } } }',
        []
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { try { if (a) { super(); return; } } finally { foo(); } super(); } }',
        []
    ],
    [
        'constructor-super',
        'class B {}\nexport class A extends B {\n    constructor() {\n        class C { static [super()] = 1; }\n' +
            '        this.c = C;\n    }\n}',
        []
    ],
    [
        'constructor-super',
        'class B {}\nexport class A extends B {\n    constructor() {\n        function init() {}\n' +
            '        class C { static [init()] = 1; }\n    }\n}',
        [
            "3:5 Expected to call 'super()'."
        ]
    ],
    [
        'curly',
        'if (a) b();',
        [
            "1:8 Expected { after 'if' condition."
        ]
    ],
    [
        'curly',
        'if (a) { b(); }',
        []
    ],
    [
        'curly',
        'if (a) b(); else c();',
        [
            "1:8 Expected { after 'if' condition.",
            "1:18 Expected { after 'else'."
        ]
    ],
    [
        'curly',
        'if (a) { b(); } else c();',
        [
            "1:22 Expected { after 'else'."
        ]
    ],
    [
        'curly',
        'if (a) b(); else { c(); }',
        [
            "1:8 Expected { after 'if' condition."
        ]
    ],
    [
        'curly',
        'if (a) b(); else if (c) d(); else e();',
        [
            "1:8 Expected { after 'if' condition.",
            "1:25 Expected { after 'if' condition.",
            "1:35 Expected { after 'else'."
        ]
    ],
    [
        'curly',
        'if (a) { b(); } else if (c) { d(); } else { e(); }',
        []
    ],
    [
        'curly',
        'if (a) {} else if (b) c();',
        [
            "1:23 Expected { after 'if' condition."
        ]
    ],
    [
        'curly',
        'if (a);',
        [
            "1:7 Expected { after 'if' condition."
        ]
    ],
    [
        'curly',
        'if (a)\n    b();\nelse\n    c();',
        [
            "2:5 Expected { after 'if' condition.",
            "4:5 Expected { after 'else'."
        ]
    ],
    [
        'curly',
        'while (a) b();',
        [
            "1:11 Expected { after 'while' condition."
        ]
    ],
    [
        'curly',
        'while (a) { b(); }',
        []
    ],
    [
        'curly',
        'while (a);',
        [
            "1:10 Expected { after 'while' condition."
        ]
    ],
    [
        'curly',
        'do b(); while (a);',
        [
            "1:4 Expected { after 'do'."
        ]
    ],
    [
        'curly',
        'do { b(); } while (a);',
        []
    ],
    [
        'curly',
        'for (;;) b();',
        [
            "1:10 Expected { after 'for' condition."
        ]
    ],
    [
        'curly',
        'for (let i = 0; i < n; i++) { b(); }',
        []
    ],
    [
        'curly',
        'for (const k in o) b(k);',
        [
            "1:20 Expected { after 'for-in'."
        ]
    ],
    [
        'curly',
        'for (const k in o) { b(k); }',
        []
    ],
    [
        'curly',
        'for (const v of o) b(v);',
        [
            "1:20 Expected { after 'for-of'."
        ]
    ],
    [
        'curly',
        'for (const v of o) { b(v); }',
        []
    ],
    [
        'curly',
        'for await (const v of o) b(v);',
        [
            "1:26 Expected { after 'for-of'."
        ]
    ],
    [
        'curly',
        'if (a) if (b) c(); else d();',
        [
            "1:8 Expected { after 'if' condition.",
            "1:15 Expected { after 'if' condition.",
            "1:25 Expected { after 'else'."
        ]
    ],
    [
        'curly',
        'if (a) { if (b) c(); }',
        [
            "1:17 Expected { after 'if' condition."
        ]
    ],
    [
        'curly',
        'function f() { if (a) return; while (b) x++; }',
        [
            "1:23 Expected { after 'if' condition.",
            "1:41 Expected { after 'while' condition."
        ]
    ],
    [
        'curly',
        'label: for (;;) continue label;',
        [
            "1:17 Expected { after 'for' condition."
        ]
    ],
    [
        'curly',
        'if (a) b() /* c */;',
        [
            "1:8 Expected { after 'if' condition."
        ]
    ],
    [
        'default-case-last',
        'switch (a) { case 1: break; default: break; }',
        []
    ],
    [
        'default-case-last',
        'switch (a) { default: break; case 1: break; }',
        [
            '1:14 Default clause should be the last clause.'
        ]
    ],
    [
        'default-case-last',
        'switch (a) { case 1: default: case 2: }',
        [
            '1:22 Default clause should be the last clause.'
        ]
    ],
    [
        'default-case-last',
        'switch (a) { case 1: break; }',
        []
    ],
    [
        'default-case-last',
        'switch (a) {}',
        []
    ],
    [
        'default-case-last',
        'switch (a) { default: }',
        []
    ],
    [
        'default-case-last',
        'switch (a) {\n    default:\n        b();\n    case 1:\n        c();\n}',
        [
            '2:5 Default clause should be the last clause.'
        ]
    ],
    [
        'default-case-last',
        'switch (a) { case 1: switch (b) { default: case 2: } default: }',
        [
            '1:35 Default clause should be the last clause.'
        ]
    ],
    [
        'default-case-last',
        'switch (a) { default: switch (b) { case 2: default: } case 1: }',
        [
            '1:14 Default clause should be the last clause.'
        ]
    ],
    [
        'default-param-last',
        'function f(a = 1, b) {}',
        [
            '1:12 Default parameters should be last.'
        ]
    ],
    [
        'default-param-last',
        'function f(a, b = 1) {}',
        []
    ],
    [
        'default-param-last',
        'function f(a = 1, b = 2) {}',
        []
    ],
    [
        'default-param-last',
        'function f(a = 1, b = 2, c) {}',
        [
            '1:12 Default parameters should be last.',
            '1:19 Default parameters should be last.'
        ]
    ],
    [
        'default-param-last',
        'function f(a = 1, b, c = 2) {}',
        [
            '1:12 Default parameters should be last.'
        ]
    ],
    [
        'default-param-last',
        'function f(a = 1, ...rest) {}',
        []
    ],
    [
        'default-param-last',
        'function f(a, b = 1, ...rest) {}',
        []
    ],
    [
        'default-param-last',
        'function f() {}',
        []
    ],
    [
        'default-param-last',
        'function f(a) {}',
        []
    ],
    [
        'default-param-last',
        'const f = function (a = 1, b) {};',
        [
            '1:21 Default parameters should be last.'
        ]
    ],
    [
        'default-param-last',
        'const f = (a = 1, b) => a + b;',
        [
            '1:12 Default parameters should be last.'
        ]
    ],
    [
        'default-param-last',
        'const f = ([a] = [], {b}) => a + b;',
        [
            '1:12 Default parameters should be last.'
        ]
    ],
    [
        'default-param-last',
        'const f = ([a] = [], {b} = {}) => a + b;',
        []
    ],
    [
        'default-param-last',
        'class A { m(a = 1, b) {} }',
        [
            '1:13 Default parameters should be last.'
        ]
    ],
    [
        'default-param-last',
        'const o = {m(a = 1, b) {}, n(a, b = 2) {}};',
        [
            '1:14 Default parameters should be last.'
        ]
    ],
    [
        'default-param-last',
        'function f(a = 1, [b]) {}',
        [
            '1:12 Default parameters should be last.'
        ]
    ],
    [
        'default-param-last',
        'function f(a = 1, b = 2, ...c) { return (d = 1, e) => d + e; }',
        [
            '1:42 Default parameters should be last.'
        ]
    ],
    [
        'dot-notation',
        'a["b"];',
        [
            '1:3 ["b"] is better written in dot notation.'
        ]
    ],
    [
        'dot-notation',
        'a.b;',
        []
    ],
    [
        'dot-notation',
        'a[b];',
        []
    ],
    [
        'dot-notation',
        'a["b c"];',
        []
    ],
    [
        'dot-notation',
        'a["0b"];',
        []
    ],
    [
        'dot-notation',
        'a[0];',
        []
    ],
    [
        'dot-notation',
        'a[true];',
        [
            '1:3 [true] is better written in dot notation.'
        ]
    ],
    [
        'dot-notation',
        'a[null];',
        [
            '1:3 [null] is better written in dot notation.'
        ]
    ],
    [
        'dot-notation',
        'a[`b`];',
        [
            '1:3 [`b`] is better written in dot notation.'
        ]
    ],
    [
        'dot-notation',
        `a[\`b\${c}\`];`,
        []
    ],
    [
        'dot-notation',
        'a["class"];',
        [
            '1:3 ["class"] is better written in dot notation.'
        ]
    ],
    [
        'dot-notation',
        'a?.["b"];',
        [
            '1:5 ["b"] is better written in dot notation.'
        ]
    ],
    [
        'dot-notation',
        'a["$_b1"];',
        [
            '1:3 ["$_b1"] is better written in dot notation.'
        ]
    ],
    [
        'dot-notation',
        'a[1n];',
        []
    ],
    [
        'dot-notation',
        'a[/b/];',
        []
    ],
    [
        'dot-notation',
        'a["\\u0062"];',
        [
            '1:3 ["b"] is better written in dot notation.'
        ]
    ],
    [
        'dot-notation',
        'a[`b c`];',
        []
    ],
    [
        'dot-notation',
        'a["b"]["c"];',
        [
            '1:3 ["b"] is better written in dot notation.',
            '1:8 ["c"] is better written in dot notation.'
        ]
    ],
    [
        'dot-notation',
        'a["\u00e9"];',
        []
    ],
    [
        'dot-notation',
        'a[""];',
        []
    ],
    [
        'eqeqeq',
        'export const a = (x) => x == 1;',
        [
            "1:27 Expected '===' and instead saw '=='."
        ]
    ],
    [
        'eqeqeq',
        'export const a = (x) => x != null;',
        [
            "1:27 Expected '!==' and instead saw '!='."
        ]
    ],
    [
        'eqeqeq',
        'export const a = (x) => x === 1;',
        []
    ],
    [
        'eqeqeq',
        'export const a = (x) => x === null;',
        []
    ],
    [
        'eqeqeq',
        'export const a = (x) => typeof x == "string";',
        [
            "1:34 Expected '===' and instead saw '=='."
        ]
    ],
    [
        'eqeqeq',
        'export const a = (x) => null == x;',
        [
            "1:30 Expected '===' and instead saw '=='."
        ]
    ],
    [
        'eqeqeq',
        'export const a = (x) => "a" == "b";',
        [
            "1:29 Expected '===' and instead saw '=='."
        ]
    ],
    [
        'eqeqeq',
        'a /* == */ == b;',
        [
            "1:12 Expected '===' and instead saw '=='."
        ]
    ],
    [
        'eqeqeq',
        'a\n/* != */\n!=\nb;',
        [
            "3:1 Expected '!==' and instead saw '!='."
        ]
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; i--) { i; }',
        [
            '1:1 The update clause in this loop moves the variable in the wrong direction.'
        ]
    ],
    [
        'for-direction',
        'for (let i = 10; i > 0; i++) { i; }',
        [
            '1:1 The update clause in this loop moves the variable in the wrong direction.'
        ]
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; i += -1) { i; }',
        [
            '1:1 The update clause in this loop moves the variable in the wrong direction.'
        ]
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; i -= 1) { i; }',
        [
            '1:1 The update clause in this loop moves the variable in the wrong direction.'
        ]
    ],
    [
        'for-direction',
        'for (let i = 0; 10 > i; i--) { i; }',
        [
            '1:1 The update clause in this loop moves the variable in the wrong direction.'
        ]
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; i++) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 10; i >= 0; i -= 1) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; i += 1) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; i += x) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; i -= -1) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; i = i + 1) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; i == 10; i++) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; j++) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; x.y < 10; i++) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10;) { i++; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; ; i++) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; i *= 2) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 10; i > 0; i += 1) { i; }',
        [
            '1:1 The update clause in this loop moves the variable in the wrong direction.'
        ]
    ],
    [
        'for-direction',
        'for (let i = 10; i > 0; i--) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; i <= 10; i--) { i; }',
        [
            '1:1 The update clause in this loop moves the variable in the wrong direction.'
        ]
    ],
    [
        'for-direction',
        'for (let i = 10; i >= 0; i++) { i; }',
        [
            '1:1 The update clause in this loop moves the variable in the wrong direction.'
        ]
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; j--) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; j -= 1) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; i -= x) { i; }',
        []
    ],
    [
        'for-direction',
        "for (let i = 0; i < 10; i -= '1') { i; }",
        []
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; i += x - y) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; i += +1) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 10n; i > 0n; i += -1n) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 10; i > 0; i = i - 1) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; x.y > 10; i++) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; i < n; n++) { i; }',
        [
            '1:1 The update clause in this loop moves the variable in the wrong direction.'
        ]
    ],
    [
        'for-direction',
        'for (let i = 0; i < n; n--) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; n > i; n++) { i; }',
        [
            '1:1 The update clause in this loop moves the variable in the wrong direction.'
        ]
    ],
    [
        'for-direction',
        'for (let i = 10; i > n; n--) { i; }',
        [
            '1:1 The update clause in this loop moves the variable in the wrong direction.'
        ]
    ],
    [
        'for-direction',
        'for (let i = 0n; i < 10n; i -= 1n) { i; }',
        [
            '1:1 The update clause in this loop moves the variable in the wrong direction.'
        ]
    ],
    [
        'for-direction',
        'for (let i = 0n; i < 10n; i += 1n) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; i -= +1) { i; }',
        [
            '1:1 The update clause in this loop moves the variable in the wrong direction.'
        ]
    ],
    [
        'for-direction',
        'const step = 1; for (let i = 0; i < 10; i -= step) { i; }',
        [
            '1:17 The update clause in this loop moves the variable in the wrong direction.'
        ]
    ],
    [
        'for-direction',
        'const step = 1; for (let i = 0; i < 10; i += step) { i; }',
        []
    ],
    [
        'for-direction',
        'let step = 1; step = 2; for (let i = 0; i < 10; i -= step) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; i -= step) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; i -= true) { i; }',
        [
            '1:1 The update clause in this loop moves the variable in the wrong direction.'
        ]
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; i -= 0) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; i -= NaN) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; i += -(1 + 1)) { i; }',
        [
            '1:1 The update clause in this loop moves the variable in the wrong direction.'
        ]
    ],
    [
        'for-direction',
        'for (let i = 0; i < j; i--, j++) { i; }',
        [
            '1:1 The update clause in this loop moves the variable in the wrong direction.'
        ]
    ],
    [
        'for-direction',
        'for (let i = 0; i < j; j--) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; i < j; i--, j--) { i; }',
        [
            '1:1 The update clause in this loop moves the variable in the wrong direction.'
        ]
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; i--, i++) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; x(), i--) { i; }',
        [
            '1:1 The update clause in this loop moves the variable in the wrong direction.'
        ]
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; i = i - 1) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; j--, (k++, i -= 1)) { i; }',
        [
            '1:1 The update clause in this loop moves the variable in the wrong direction.'
        ]
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; i *= -1) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; [i] = [1]) { i; }',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; i < i; i--) { i; }',
        [
            '1:1 The update clause in this loop moves the variable in the wrong direction.'
        ]
    ],
    [
        'for-direction',
        'for (let lo = 0, hi = 1; lo < hi; lo += 2, hi++) {}',
        []
    ],
    [
        'for-direction',
        'for (let lo = 0, hi = 9; lo < hi; lo++, hi--) {}',
        []
    ],
    [
        'for-direction',
        'for (let lo = 0, hi = 9; lo < hi; lo++, hi += 2) {}',
        [
            '1:1 The update clause in this loop moves the variable in the wrong direction.'
        ]
    ],
    [
        'for-direction',
        'for (let lo = 0, hi = 9; lo < hi; lo++, hi++) {}',
        [
            '1:1 The update clause in this loop moves the variable in the wrong direction.'
        ]
    ],
    [
        'for-direction',
        'for (let lo = 0, hi = 9; hi > lo; lo--, hi -= 2) {}',
        []
    ],
    [
        'for-direction',
        'for (let lo = 0, hi = 9; hi > lo; lo -= 2, hi--) {}',
        [
            '1:1 The update clause in this loop moves the variable in the wrong direction.'
        ]
    ],
    [
        'for-direction',
        'for (let lo = 0, hi = 9; lo < hi; lo += step, hi++) {}',
        []
    ],
    [
        'for-direction',
        'for (let lo = 0, hi = 9; lo < hi; lo++, lo++, hi++) {}',
        []
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; i = i - 1, j++) {}',
        []
    ],
    [
        'func-name-matching',
        'const foo = function bar() {};',
        [
            '1:7 Function name `bar` should match variable name `foo`.'
        ]
    ],
    [
        'func-name-matching',
        'const foo = function foo() {};',
        []
    ],
    [
        'func-name-matching',
        'const foo = function() {};',
        []
    ],
    [
        'func-name-matching',
        'const foo = () => {};',
        []
    ],
    [
        'func-name-matching',
        'const {foo} = function bar() {};',
        []
    ],
    [
        'func-name-matching',
        'let foo; foo = function bar() {};',
        [
            '1:10 Function name `bar` should match variable name `foo`.'
        ]
    ],
    [
        'func-name-matching',
        'let foo; foo = function foo() {};',
        []
    ],
    [
        'func-name-matching',
        'obj.foo = function bar() {};',
        [
            '1:1 Function name `bar` should match property name `foo`.'
        ]
    ],
    [
        'func-name-matching',
        'obj.foo = function foo() {};',
        []
    ],
    [
        'func-name-matching',
        'obj["foo"] = function bar() {};',
        [
            '1:1 Function name `bar` should match property name `foo`.'
        ]
    ],
    [
        'func-name-matching',
        'obj["foo bar"] = function bar() {};',
        []
    ],
    [
        'func-name-matching',
        'obj[1] = function bar() {};',
        []
    ],
    [
        'func-name-matching',
        'obj[foo] = function bar() {};',
        []
    ],
    [
        'func-name-matching',
        'obj[`foo`] = function bar() {};',
        []
    ],
    [
        'func-name-matching',
        'obj.class = function bar() {};',
        []
    ],
    [
        'func-name-matching',
        'obj.yield = function bar() {};',
        [
            '1:1 Function name `bar` should match property name `yield`.'
        ]
    ],
    [
        'func-name-matching',
        'obj["yield"] = function bar() {};',
        [
            '1:1 Function name `bar` should match property name `yield`.'
        ]
    ],
    [
        'func-name-matching',
        'obj["let"] = function bar() {};',
        [
            '1:1 Function name `bar` should match property name `let`.'
        ]
    ],
    [
        'func-name-matching',
        'obj["\u00fcn\u00ef"] = function bar() {};',
        [
            '1:1 Function name `bar` should match property name `\u00fcn\u00ef`.'
        ]
    ],
    [
        'func-name-matching',
        'obj["\u{1d465}"] = function bar() {};',
        []
    ],
    [
        'func-name-matching',
        'obj.\u{1d465} = function bar() {};',
        []
    ],
    [
        'func-name-matching',
        'obj["\u2118"] = function bar() {};',
        []
    ],
    [
        'func-name-matching',
        'obj[null] = function bar() {};',
        []
    ],
    [
        'func-name-matching',
        'module.exports = function bar() {};',
        []
    ],
    [
        'func-name-matching',
        'module["exports"] = function bar() {};',
        []
    ],
    [
        'func-name-matching',
        'module.foo = function bar() {};',
        [
            '1:1 Function name `bar` should match property name `foo`.'
        ]
    ],
    [
        'func-name-matching',
        'other.exports = function bar() {};',
        [
            '1:1 Function name `bar` should match property name `exports`.'
        ]
    ],
    [
        'func-name-matching',
        'obj.foo = function() {};',
        []
    ],
    [
        'func-name-matching',
        'obj.foo += function bar() {};',
        [
            '1:1 Function name `bar` should match property name `foo`.'
        ]
    ],
    [
        'func-name-matching',
        '[a] = function bar() {};',
        []
    ],
    [
        'func-name-matching',
        'class A { #x; m() { this.#x = function bar() {}; } }',
        []
    ],
    [
        'func-name-matching',
        'const o = {foo: function bar() {}};',
        [
            '1:12 Function name `bar` should match property name `foo`.'
        ]
    ],
    [
        'func-name-matching',
        'const o = {foo: function foo() {}};',
        []
    ],
    [
        'func-name-matching',
        'const o = {"foo": function bar() {}};',
        [
            '1:12 Function name `bar` should match property name `foo`.'
        ]
    ],
    [
        'func-name-matching',
        'const o = {"foo-bar": function bar() {}};',
        []
    ],
    [
        'func-name-matching',
        'const o = {"yield": function bar() {}};',
        []
    ],
    [
        'func-name-matching',
        'const o = {"let": function bar() {}};',
        [
            '1:12 Function name `bar` should match property name `let`.'
        ]
    ],
    [
        'func-name-matching',
        'const o = {"\u{1d465}": function bar() {}};',
        [
            '1:12 Function name `bar` should match property name `\u{1d465}`.'
        ]
    ],
    [
        'func-name-matching',
        'const o = {"\u2118": function bar() {}};',
        [
            '1:12 Function name `bar` should match property name `\u2118`.'
        ]
    ],
    [
        'func-name-matching',
        'const o = {[foo]: function bar() {}};',
        []
    ],
    [
        'func-name-matching',
        'const o = {["foo"]: function bar() {}};',
        [
            '1:12 Function name `bar` should match property name `foo`.'
        ]
    ],
    [
        'func-name-matching',
        'const o = {1: function bar() {}};',
        []
    ],
    [
        'func-name-matching',
        'const o = {foo() {}};',
        []
    ],
    [
        'func-name-matching',
        'const o = {foo: function() {}};',
        []
    ],
    [
        'func-name-matching',
        'const {foo = function bar() {}} = o;',
        []
    ],
    [
        'func-name-matching',
        'class A { foo = function bar() {}; }',
        [
            '1:11 Function name `bar` should match property name `foo`.'
        ]
    ],
    [
        'func-name-matching',
        'class A { foo = function foo() {}; }',
        []
    ],
    [
        'func-name-matching',
        'class A { #foo = function bar() {}; }',
        []
    ],
    [
        'func-name-matching',
        'class A { foo; }',
        []
    ],
    [
        'func-name-matching',
        'class A { "foo" = function bar() {}; }',
        [
            '1:11 Function name `bar` should match property name `foo`.'
        ]
    ],
    [
        'func-name-matching',
        'class A { static foo = function bar() {}; }',
        [
            '1:11 Function name `bar` should match property name `foo`.'
        ]
    ],
    [
        'func-name-matching',
        'obj.break = function foo() {};\nobj.case = function foo() {};\nobj.catch = function foo() {};\nobj.const = funct' +
            'ion foo() {};\nobj.continue = function foo() {};\nobj.debugger = function foo() {};\nobj.default = function foo(' +
            ') {};\nobj.delete = function foo() {};\nobj.do = function foo() {};\nobj.else = function foo() {};\nobj.enum = f' +
            'unction foo() {};\nobj.export = function foo() {};\nobj.extends = function foo() {};\nobj.false = function foo()' +
            ' {};\nobj.finally = function foo() {};\nobj.for = function foo() {};\nobj.function = function foo() {};\nobj.if ' +
            '= function foo() {};\nobj.import = function foo() {};\nobj.in = function foo() {};\nobj.instanceof = function fo' +
            'o() {};\nobj.new = function foo() {};\nobj.return = function foo() {};\nobj.super = function foo() {};\nobj.swit' +
            'ch = function foo() {};\nobj.this = function foo() {};\nobj.throw = function foo() {};\nobj.true = function foo(' +
            ') {};\nobj.try = function foo() {};\nobj.typeof = function foo() {};\nobj.var = function foo() {};\nobj.void = f' +
            'unction foo() {};\nobj.while = function foo() {};\nobj.with = function foo() {};',
        []
    ],
    [
        'func-name-matching',
        'const obj = {[true]: function foo() {}, [null]: function bar() {}};',
        []
    ],
    [
        'func-style',
        'const f = function () {};',
        [
            '1:7 Expected a function declaration.'
        ]
    ],
    [
        'func-style',
        'const f = function g() {};',
        [
            '1:7 Expected a function declaration.'
        ]
    ],
    [
        'func-style',
        'const f = () => 1;',
        []
    ],
    [
        'func-style',
        'function f() {}',
        []
    ],
    [
        'func-style',
        'let f; f = function () {};',
        []
    ],
    [
        'func-style',
        'export const f = function () {};',
        [
            '1:14 Expected a function declaration.'
        ]
    ],
    [
        'func-style',
        'export default function () {}',
        []
    ],
    [
        'func-style',
        'const o = {f: function () {}};',
        []
    ],
    [
        'func-style',
        'const [f] = [function () {}];',
        []
    ],
    [
        'func-style',
        'const f = async function () {};',
        [
            '1:7 Expected a function declaration.'
        ]
    ],
    [
        'func-style',
        'const f = function* () {};',
        [
            '1:7 Expected a function declaration.'
        ]
    ],
    [
        'func-style',
        'export const g = () => { const f = function () {}; return f; };',
        [
            '1:32 Expected a function declaration.'
        ]
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres.go();',
        []
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();',
        []
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\n{ using res = acquire(); res.go(); }',
        []
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nfunction f() { { using res = acquire(); res.go(); } }\nf();',
        []
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres = 1;',
        []
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres++;',
        []
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res = 1; }',
        []
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res.go(); }',
        []
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nfor (using res = acquire(); ;) { res.go(); break; }',
        []
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nusing res = obj.res;\nres.go();',
        []
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nusing res = arr[0];\nres.go();',
        []
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { await using res = acquire(); res.go(); }',
        []
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { using res = acquire(); res.go(); }',
        []
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { for (await using res of list) { res.go(); } }',
        []
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nawait using res = acquire();\nres.go();',
        []
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nfor (const item of list) { using res = acquire(item); fns.push(() => res); }',
        []
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { fns.push(() => res); }',
        []
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nlet count = 0;\nfor (const item of list) { using res = acquire(item);' +
            ' fns.push(() => res.go(count)); count += 1; }',
        []
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nusing res = undefined;\nres?.go();',
        []
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nexport function f() { using res = acquire(); ' +
            'return res; }\nres.go();',
        []
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nexport function f(a) { if (a) { return 1; } else { using res = acquir' +
            'e(); return res.go(); } }',
        []
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { return 1; using res = acquire(); }',
        []
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nusing fn = function () {};\nfn();',
        [
            '2:7 Expected a function declaration.'
        ]
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nres.go();\nusing res = acquire();',
        []
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { let res; { using inner = acquire(); res = inner' +
            '.go(); } return res; }',
        []
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nexport class C { static { using res = acquire(); res.go(); } }',
        []
    ],
    [
        'func-style',
        '/* global acquire, list, fns, obj, arr */\nexport const f = async () => { await using res = acquire(); return re' +
            's.go(); };',
        []
    ],
    [
        'getter-return',
        'export const a = {get x() { }};',
        [
            "1:19 Expected to return a value in getter 'x'."
        ]
    ],
    [
        'getter-return',
        'export class A { get x() { if (this) { return 1; } } }',
        [
            "1:18 Expected getter 'x' to always return a value."
        ]
    ],
    [
        'getter-return',
        'export const a = {get x() { return; }};',
        [
            "1:29 Expected to return a value in getter 'x'."
        ]
    ],
    [
        'getter-return',
        'Object.defineProperty({}, "x", {get() { }});',
        [
            "1:33 Expected to return a value in method 'get'."
        ]
    ],
    [
        'getter-return',
        'Object.defineProperties({}, {x: {get: function () { }}});',
        [
            "1:34 Expected to return a value in method 'get'."
        ]
    ],
    [
        'getter-return',
        'export const a = {get x() { throw new Error(); }};',
        []
    ],
    [
        'getter-return',
        'export const a = {get x() { return 1; }};',
        []
    ],
    [
        'getter-return',
        'Object.defineProperty({}, "x", {get: () => 1});',
        []
    ],
    [
        'getter-return',
        'Object.defineProperty({}, "x", {get: 1});',
        []
    ],
    [
        'getter-return',
        'Object.defineProperty({}, "x", x);',
        []
    ],
    [
        'getter-return',
        'Object.create({}, {x: {get() { }}});',
        [
            "1:24 Expected to return a value in method 'get'."
        ]
    ],
    [
        'getter-return',
        'Object.defineProperties({}, x);',
        []
    ],
    [
        'getter-return',
        'Object.defineProperties({}, {...x});',
        []
    ],
    [
        'getter-return',
        'Reflect.defineProperty({}, "x", {get() {}});',
        [
            "1:34 Expected to return a value in method 'get'."
        ]
    ],
    [
        'getter-return',
        'Object.defineProperty({}, "x", {"get"() {}});',
        [
            "1:33 Expected to return a value in method 'get'."
        ]
    ],
    [
        'getter-return',
        'Object.defineProperty({}, "x", {[get]() {}});',
        []
    ],
    [
        'getter-return',
        'Object.defineProperty({}, "x", {get: function () { }});',
        [
            "1:33 Expected to return a value in method 'get'."
        ]
    ],
    [
        'getter-return',
        'Object.defineProperty({}, "x", {get: () => { }});',
        [
            "1:33 Expected to return a value in method 'get'."
        ]
    ],
    [
        'getter-return',
        'export class A { static get x() { } }',
        [
            "1:18 Expected to return a value in static getter 'x'."
        ]
    ],
    [
        'getter-return',
        'export class A { get #x() { } m() { return this.#x; } }',
        [
            '1:18 Expected to return a value in private getter #x.'
        ]
    ],
    [
        'getter-return',
        "Object.defineProperty(target, 'name', {...options, get() {}});",
        [
            "1:52 Expected to return a value in method 'get'."
        ]
    ],
    [
        'getter-return',
        "Object.defineProperty(target, 'name', {set get(value) { this.getter = value; }});",
        []
    ],
    [
        'getter-return',
        "Object.defineProperty(target, 'name', {get: async function () {}});",
        [
            "1:40 Expected to return a value in async method 'get'."
        ]
    ],
    [
        'getter-return',
        'Object.assign(target, {name: {get() {}}});',
        []
    ],
    [
        'getter-return',
        "Object.defineProperty(target, 'name', {async get() {}});",
        [
            "1:40 Expected to return a value in async method 'get'."
        ]
    ],
    [
        'getter-return',
        "Object.defineProperty(target, 'name', {*get() {}});",
        [
            "1:40 Expected to return a value in generator method 'get'."
        ]
    ],
    [
        'grouped-accessor-pairs',
        'const obj = {get a() { return 1; }, b: 1, set a(value) {}};',
        [
            "1:43 Accessor pair getter 'a' and setter 'a' should be grouped."
        ]
    ],
    [
        'grouped-accessor-pairs',
        'const obj = {get a() { return 1; }, set a(value) {}};',
        []
    ],
    [
        'grouped-accessor-pairs',
        'const obj = {set a(value) {}, get a() { return 1; }};',
        []
    ],
    [
        'grouped-accessor-pairs',
        'const obj = {set a(value) {}, b, c, get a() { return 1; }};',
        [
            "1:37 Accessor pair setter 'a' and getter 'a' should be grouped."
        ]
    ],
    [
        'grouped-accessor-pairs',
        'const obj = {get a() { return 1; }, b: 1, get a() { return 2; }, set a(value) {}};',
        []
    ],
    [
        'grouped-accessor-pairs',
        "const obj = {get 'a'() { return 1; }, b: 1, set a(value) {}};",
        [
            "1:45 Accessor pair getter 'a' and setter 'a' should be grouped."
        ]
    ],
    [
        'grouped-accessor-pairs',
        'const obj = {get [a]() { return 1; }, b: 1, set [a](value) {}};',
        [
            '1:45 Accessor pair getter and setter should be grouped.'
        ]
    ],
    [
        'grouped-accessor-pairs',
        'const obj = {get [a]() { return 1; }, b: 1, set [b](value) {}};',
        []
    ],
    [
        'grouped-accessor-pairs',
        'const obj = {get [`a`]() { return 1; }, b: 1, set a(value) {}};',
        [
            "1:47 Accessor pair getter 'a' and setter 'a' should be grouped."
        ]
    ],
    [
        'grouped-accessor-pairs',
        'const obj = {get [1]() { return 1; }, b: 1, set 1(value) {}};',
        [
            "1:45 Accessor pair getter '1' and setter '1' should be grouped."
        ]
    ],
    [
        'grouped-accessor-pairs',
        'class A { get a() { return 1; } b() {} set a(value) {} }',
        [
            "1:40 Accessor pair getter 'a' and setter 'a' should be grouped."
        ]
    ],
    [
        'grouped-accessor-pairs',
        'class A { get a() { return 1; } static set a(value) {} set a(value) {} }',
        [
            "1:56 Accessor pair getter 'a' and setter 'a' should be grouped."
        ]
    ],
    [
        'grouped-accessor-pairs',
        'class A { static get a() { return 1; } b() {} static set a(value) {} }',
        [
            "1:47 Accessor pair static getter 'a' and static setter 'a' should be grouped."
        ]
    ],
    [
        'grouped-accessor-pairs',
        'class A { get #a() { return 1; } b() {} set #a(value) {} }',
        [
            '1:41 Accessor pair private getter #a and private setter #a should be grouped.'
        ]
    ],
    [
        'grouped-accessor-pairs',
        'class A { get #a() { return 1; } b = 1; set a(value) {} }',
        []
    ],
    [
        'grouped-accessor-pairs',
        'class A { static get [Symbol.iterator]() { return 1; } static {} static set [Symbol.iterator](value) {} }',
        [
            '1:66 Accessor pair static getter and static setter should be grouped.'
        ]
    ],
    [
        'grouped-accessor-pairs',
        'const B = class { get a() { return 1; } static b = 1; set a(value) {} };',
        [
            "1:55 Accessor pair getter 'a' and setter 'a' should be grouped."
        ]
    ],
    [
        'grouped-accessor-pairs',
        'const obj = {get a() { return 1; }, ...b, set a(value) {}};',
        [
            "1:43 Accessor pair getter 'a' and setter 'a' should be grouped."
        ]
    ],
    [
        'grouped-accessor-pairs',
        'const obj = {async a() {}, b, a() {}};',
        []
    ],
    [
        'grouped-accessor-pairs',
        'const obj = {get [f(a,)]() { return 1; }, b, set [f(a)](v) {}};',
        []
    ],
    [
        'grouped-accessor-pairs',
        'const obj = {get [(a)]() { return 1; }, b, set [a](v) {}};',
        [
            '1:44 Accessor pair getter and setter should be grouped.'
        ]
    ],
    [
        'grouped-accessor-pairs',
        'const obj = {get [(a).b]() { return 1; }, b, set [a.b](v) {}};',
        []
    ],
    [
        'grouped-accessor-pairs',
        'const obj = {get [a /* x */ .b]() { return 1; }, b, set [a . b](v) {}};',
        [
            '1:53 Accessor pair getter and setter should be grouped.'
        ]
    ],
    [
        'grouped-accessor-pairs',
        'const obj = {get [typeof a]() { return 1; }, b, set [typeofa](v) {}};',
        []
    ],
    [
        'grouped-accessor-pairs',
        'const obj = {get [/* x */ a]() { return 1; }, b, set [a /* y */](v) {}}; // z',
        [
            '1:50 Accessor pair getter and setter should be grouped.'
        ]
    ],
    [
        'grouped-accessor-pairs',
        'const point = {\n    set x(value) {},\n    y: 0,\n    get x() { return 0; },\n    set x(value) {}\n};',
        []
    ],
    [
        'grouped-accessor-pairs',
        'const point = {\n    y: 0,\n    get x() { return this.y; },\n    set x(value) { this.y = value; }\n};',
        []
    ],
    [
        'id-length',
        'const x = 1;',
        [
            "1:7 Identifier name 'x' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        'const xy = 1; let $ = 2; var _ = 3;',
        [
            "1:19 Identifier name '$' is too short (< 2).",
            "1:30 Identifier name '_' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        'let a, b = 1;',
        [
            "1:5 Identifier name 'a' is too short (< 2).",
            "1:8 Identifier name 'b' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        'function f(a, b) { return a + b; }',
        [
            "1:10 Identifier name 'f' is too short (< 2).",
            "1:12 Identifier name 'a' is too short (< 2).",
            "1:15 Identifier name 'b' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        'const fn = function g(a) { return a; };',
        [
            "1:21 Identifier name 'g' is too short (< 2).",
            "1:23 Identifier name 'a' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        'const fn = (a) => a;',
        [
            "1:13 Identifier name 'a' is too short (< 2).",
            "1:19 Identifier name 'a' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        'const fn = (ab) => x;',
        [
            "1:20 Identifier name 'x' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        'class A extends B {}',
        [
            "1:7 Identifier name 'A' is too short (< 2).",
            "1:17 Identifier name 'B' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        'const C = class D extends E {};',
        [
            "1:7 Identifier name 'C' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        'class Ab { m() {} n = 1; #p = 2; o = y; [k]() {} static s() {} get #q() { return this.#p; } }',
        [
            "1:12 Identifier name 'm' is too short (< 2).",
            "1:19 Identifier name 'n' is too short (< 2).",
            "1:26 Identifier name '#p' is too short (< 2).",
            "1:34 Identifier name 'o' is too short (< 2).",
            "1:38 Identifier name 'y' is too short (< 2).",
            "1:42 Identifier name 'k' is too short (< 2).",
            "1:57 Identifier name 's' is too short (< 2).",
            "1:68 Identifier name '#q' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        'try { f(); } catch (e) { g(e); }',
        [
            "1:21 Identifier name 'e' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        'const {a, b: c, d: dd, ee: f, g = 1, h: i = 2, ...j} = obj;',
        [
            "1:8 Identifier name 'a' is too short (< 2).",
            "1:14 Identifier name 'c' is too short (< 2).",
            "1:28 Identifier name 'f' is too short (< 2).",
            "1:31 Identifier name 'g' is too short (< 2).",
            "1:41 Identifier name 'i' is too short (< 2).",
            "1:51 Identifier name 'j' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        'const [a, , b = 1, ...c] = arr;',
        [
            "1:8 Identifier name 'a' is too short (< 2).",
            "1:13 Identifier name 'b' is too short (< 2).",
            "1:23 Identifier name 'c' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        '({a, b: c} = obj); [d, e] = arr;',
        [
            "1:3 Identifier name 'a' is too short (< 2).",
            "1:9 Identifier name 'c' is too short (< 2).",
            "1:21 Identifier name 'd' is too short (< 2).",
            "1:24 Identifier name 'e' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        'const {"a": b, [c]: d, 1: e} = obj;',
        [
            "1:13 Identifier name 'b' is too short (< 2).",
            "1:21 Identifier name 'd' is too short (< 2).",
            "1:27 Identifier name 'e' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        'x = 1; x.y = 1; this.z = 1; a.b.c = 1; a[b] = 1; x.y += 1; x++;',
        [
            "1:8 Identifier name 'x' is too short (< 2).",
            "1:10 Identifier name 'y' is too short (< 2).",
            "1:22 Identifier name 'z' is too short (< 2).",
            "1:33 Identifier name 'c' is too short (< 2).",
            "1:50 Identifier name 'x' is too short (< 2).",
            "1:52 Identifier name 'y' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        '({a: x.y, b: z.w} = obj); [x.y] = arr; for ({a: x.y} of arr) {}',
        [
            "1:6 Identifier name 'x' is too short (< 2).",
            "1:8 Identifier name 'y' is too short (< 2).",
            "1:14 Identifier name 'z' is too short (< 2).",
            "1:16 Identifier name 'w' is too short (< 2).",
            "1:49 Identifier name 'x' is too short (< 2).",
            "1:51 Identifier name 'y' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        '[x.y = 1] = arr; ({a: x.y = 1} = obj); ({...x.y} = obj);',
        []
    ],
    [
        'id-length',
        'const obj = {a: 1, b, c() {}, [d]: 2, e: e, f: g, "h": 3, get i() { return 1; }};',
        [
            "1:14 Identifier name 'a' is too short (< 2).",
            "1:20 Identifier name 'b' is too short (< 2).",
            "1:23 Identifier name 'c' is too short (< 2).",
            "1:39 Identifier name 'e' is too short (< 2).",
            "1:42 Identifier name 'e' is too short (< 2).",
            "1:45 Identifier name 'f' is too short (< 2).",
            "1:63 Identifier name 'i' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        "import a from 'x'; import * as b from 'y'; import {c} from 'z'; import {dd as e} from 'w'; import {f as f} from 'v';",
        [
            "1:8 Identifier name 'a' is too short (< 2).",
            "1:32 Identifier name 'b' is too short (< 2).",
            "1:79 Identifier name 'e' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        "import {'g' as h} from 'u';",
        [
            "1:16 Identifier name 'h' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        "export {a as b} from 'x'; const a = 1; export {a};",
        [
            "1:33 Identifier name 'a' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        'a: for (;;) { break a; }',
        []
    ],
    [
        'id-length',
        `f(a, b); new C(d); x.y(); x.y; \`\${a}\`; o[k];`,
        []
    ],
    [
        'id-length',
        'function f(...a) {} const g = (a = 1) => a;',
        [
            "1:10 Identifier name 'f' is too short (< 2).",
            "1:15 Identifier name 'a' is too short (< 2).",
            "1:27 Identifier name 'g' is too short (< 2).",
            "1:32 Identifier name 'a' is too short (< 2).",
            "1:42 Identifier name 'a' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        'const \u{1d465} = 1; const \u{1d465}\u{1d466} = 2; const e\u0301 = 3;',
        [
            "1:7 Identifier name '\u{1d465}' is too short (< 2).",
            "1:37 Identifier name 'e\u0301' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        'const caf\u00e9 = 1; const \u00e9 = 2;',
        [
            "1:23 Identifier name '\u00e9' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        'class A { #a; static #b = 1; m() { return #a in this; } }',
        [
            "1:7 Identifier name 'A' is too short (< 2).",
            "1:11 Identifier name '#a' is too short (< 2).",
            "1:22 Identifier name '#b' is too short (< 2).",
            "1:30 Identifier name 'm' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        'for (const k of x) {} for (let i = 0; i < 1; i++) {}',
        [
            "1:12 Identifier name 'k' is too short (< 2).",
            "1:32 Identifier name 'i' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        'label: { const ab = { cd: 1 }; }',
        []
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres.go();',
        []
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();',
        []
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\n{ using res = acquire(); res.go(); }',
        []
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nfunction f() { { using res = acquire(); res.go(); } }\nf();',
        [
            "2:10 Identifier name 'f' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres = 1;',
        []
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres++;',
        []
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res = 1; }',
        []
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res.go(); }',
        []
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nfor (using res = acquire(); ;) { res.go(); break; }',
        []
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nusing res = obj.res;\nres.go();',
        []
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nusing res = arr[0];\nres.go();',
        []
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { await using res = acquire(); res.go(); }',
        [
            "2:23 Identifier name 'f' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { using res = acquire(); res.go(); }',
        [
            "2:23 Identifier name 'f' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { for (await using res of list) { res.go(); } }',
        [
            "2:23 Identifier name 'f' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nawait using res = acquire();\nres.go();',
        []
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nfor (const item of list) { using res = acquire(item); fns.push(() => res); }',
        []
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { fns.push(() => res); }',
        []
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nlet count = 0;\nfor (const item of list) { using res = acquire(item);' +
            ' fns.push(() => res.go(count)); count += 1; }',
        []
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nusing res = undefined;\nres?.go();',
        []
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nexport function f() { using res = acquire(); ' +
            'return res; }\nres.go();',
        [
            "3:17 Identifier name 'f' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nexport function f(a) { if (a) { return 1; } else { using res = acquir' +
            'e(); return res.go(); } }',
        [
            "2:17 Identifier name 'f' is too short (< 2).",
            "2:19 Identifier name 'a' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { return 1; using res = acquire(); }',
        [
            "2:17 Identifier name 'f' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nusing fn = function () {};\nfn();',
        []
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nres.go();\nusing res = acquire();',
        []
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { let res; { using inner = acquire(); res = inner' +
            '.go(); } return res; }',
        [
            "2:17 Identifier name 'f' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nexport class C { static { using res = acquire(); res.go(); } }',
        [
            "2:14 Identifier name 'C' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        '/* global acquire, list, fns, obj, arr */\nexport const f = async () => { await using res = acquire(); return re' +
            's.go(); };',
        [
            "2:14 Identifier name 'f' is too short (< 2)."
        ]
    ],
    [
        'id-length',
        'let total = 0;\ntotal = point.x;',
        []
    ],
    [
        'id-length',
        '({[keys.x]: value} = source);',
        []
    ],
    [
        'id-length',
        'const same = {left: rect.x} === other;',
        []
    ],
    [
        'id-length',
        'const {x: x} = point;',
        [
            "1:8 Identifier name 'x' is too short (< 2)."
        ]
    ],
    [
        'logical-assignment-operators',
        'a = a || b;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (||=).'
        ]
    ],
    [
        'logical-assignment-operators',
        'a = a && b;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (&&=).'
        ]
    ],
    [
        'logical-assignment-operators',
        'a = a ?? b;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (??=).'
        ]
    ],
    [
        'logical-assignment-operators',
        'a = b || a;',
        []
    ],
    [
        'logical-assignment-operators',
        'a = a || b || c;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (||=).'
        ]
    ],
    [
        'logical-assignment-operators',
        'a = (a || b) || c;',
        []
    ],
    [
        'logical-assignment-operators',
        'a = a || b && c;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (||=).'
        ]
    ],
    [
        'logical-assignment-operators',
        'a.b = a.b || c;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (||=).'
        ]
    ],
    [
        'logical-assignment-operators',
        'a.b = a["b"] || c;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (||=).'
        ]
    ],
    [
        'logical-assignment-operators',
        'a[0] = a[0] ?? c;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (??=).'
        ]
    ],
    [
        'logical-assignment-operators',
        'a[i] = a[j] || c;',
        []
    ],
    [
        'logical-assignment-operators',
        'a.b = a?.b || c;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (||=).'
        ]
    ],
    [
        'logical-assignment-operators',
        'this.x = this.x || 1;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (||=).'
        ]
    ],
    [
        'logical-assignment-operators',
        'a += a || b;',
        []
    ],
    [
        'logical-assignment-operators',
        'a = a + b;',
        []
    ],
    [
        'logical-assignment-operators',
        'a || (a = b);',
        [
            '1:1 Logical expression can be replaced with an assignment (||=).'
        ]
    ],
    [
        'logical-assignment-operators',
        'a && (a = b);',
        [
            '1:1 Logical expression can be replaced with an assignment (&&=).'
        ]
    ],
    [
        'logical-assignment-operators',
        'a ?? (a = b);',
        [
            '1:1 Logical expression can be replaced with an assignment (??=).'
        ]
    ],
    [
        'logical-assignment-operators',
        'a.b || (a.b = c);',
        [
            '1:1 Logical expression can be replaced with an assignment (||=).'
        ]
    ],
    [
        'logical-assignment-operators',
        'a || (b = c);',
        []
    ],
    [
        'logical-assignment-operators',
        'a || (a += b);',
        []
    ],
    [
        'logical-assignment-operators',
        'undefined || (undefined = b);',
        []
    ],
    [
        'logical-assignment-operators',
        'a?.b || (a.b = c);',
        []
    ],
    [
        'logical-assignment-operators',
        'f(a || (a = b));',
        [
            '1:3 Logical expression can be replaced with an assignment (||=).'
        ]
    ],
    [
        'logical-assignment-operators',
        'a || (a = b) || c;',
        [
            '1:1 Logical expression can be replaced with an assignment (||=).'
        ]
    ],
    [
        'logical-assignment-operators',
        'value = value && other || fallback;',
        []
    ],
    [
        'max-len',
        'export const a = 1; // xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx' +
            'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        [
            '1:1 This line has a length of 143. Maximum allowed is 140.'
        ]
    ],
    [
        'max-len',
        'export const a = 1; // xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx' +
            'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        [
            '1:1 This line has a length of 153. Maximum allowed is 140.'
        ]
    ],
    [
        'max-len',
        '\t\t\t\texport const a = 1; // xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx' +
            'xxxxxxxxxxxxxxxxxxxxxxx',
        [
            '1:1 This line has a length of 143. Maximum allowed is 140.'
        ]
    ],
    [
        'max-len',
        'export const a = 1; // \u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}' +
            '\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}' +
            '\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}' +
            '\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}' +
            '\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}' +
            '\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}' +
            '\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}' +
            '\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}' +
            '\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}' +
            '\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}' +
            '\u{1f600}\u{1f600}',
        [
            '1:1 This line has a length of 142. Maximum allowed is 140.'
        ]
    ],
    [
        'max-len',
        'export const a = 1;\n// xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx' +
            'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx\nexport const b = 2;',
        [
            '2:1 This line has a length of 143. Maximum allowed is 140.'
        ]
    ],
    [
        'max-len',
        '/*\nxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx' +
            'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx\n*/',
        [
            '2:1 This line has a length of 141. Maximum allowed is 140.'
        ]
    ],
    [
        'max-len',
        'export const a = `\nxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx' +
            'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx\n`;',
        [
            '2:1 This line has a length of 141. Maximum allowed is 140.'
        ]
    ],
    [
        'max-len',
        'export const a = 1;\r\n// xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx' +
            'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        [
            '2:1 This line has a length of 143. Maximum allowed is 140.'
        ]
    ],
    [
        'max-len',
        '\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\t\tx;',
        [
            '1:1 This line has a length of 142. Maximum allowed is 140.'
        ]
    ],
    [
        'max-len',
        "export const a = 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" +
            "xxxxxxxxxxxxxxxxxxxxxxxxxxx';\n",
        [
            '1:1 This line has a length of 141. Maximum allowed is 140.'
        ]
    ],
    [
        'max-len',
        "export const a = 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" +
            "xxxxxxxxxxxxxxxxxxxxxxxxxxx';\r\n",
        [
            '1:1 This line has a length of 141. Maximum allowed is 140.'
        ]
    ],
    [
        'max-len',
        "export const a = 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" +
            "xxxxxxxxxxxxxxxxxxxxxxxxxxxx';\n",
        [
            '1:1 This line has a length of 142. Maximum allowed is 140.'
        ]
    ],
    [
        'max-len',
        "export const a = 1;\t\nexport const b = 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx';\n",
        []
    ],
    [
        'max-len',
        "export const a = 1;\nexport const b = '\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}" +
            '\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}' +
            '\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}' +
            '\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}' +
            '\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}' +
            '\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}' +
            '\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}' +
            '\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}' +
            "\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}\u{1f600}';\n",
        []
    ],
    [
        'max-len',
        'run(1);\t// xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx' +
            'xxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        []
    ],
    [
        'max-len',
        'run(1);\t// xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx' +
            'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        [
            '1:1 This line has a length of 141. Maximum allowed is 140.'
        ]
    ],
    [
        'new-cap',
        'const a = new foo();',
        [
            '1:15 A constructor name should not start with a lowercase letter.'
        ]
    ],
    [
        'new-cap',
        'const a = new Foo();',
        []
    ],
    [
        'new-cap',
        'const a = new foo.bar();',
        [
            '1:19 A constructor name should not start with a lowercase letter.'
        ]
    ],
    [
        'new-cap',
        'const a = new foo.Bar();',
        []
    ],
    [
        'new-cap',
        'const a = new foo["bar"]();',
        [
            '1:19 A constructor name should not start with a lowercase letter.'
        ]
    ],
    [
        'new-cap',
        'const a = new foo[bar]();',
        []
    ],
    [
        'new-cap',
        'const a = new (foo())();',
        []
    ],
    [
        'new-cap',
        'const a = new $foo(); const b = new _foo(); const c = new \u00f1ame();',
        [
            '1:59 A constructor name should not start with a lowercase letter.'
        ]
    ],
    [
        'new-cap',
        'const a = Foo();',
        [
            '1:11 A function with a name starting with an uppercase letter should only be used as a constructor.'
        ]
    ],
    [
        'new-cap',
        'const a = foo.Bar();',
        [
            '1:15 A function with a name starting with an uppercase letter should only be used as a constructor.'
        ]
    ],
    [
        'new-cap',
        'const a = foo?.Bar();',
        [
            '1:16 A function with a name starting with an uppercase letter should only be used as a constructor.'
        ]
    ],
    [
        'new-cap',
        'const a = (foo?.Bar)();',
        [
            '1:17 A function with a name starting with an uppercase letter should only be used as a constructor.'
        ]
    ],
    [
        'new-cap',
        'const a = foo["Bar"]();',
        [
            '1:15 A function with a name starting with an uppercase letter should only be used as a constructor.'
        ]
    ],
    [
        'new-cap',
        'const a = foo[""](); const b = new foo[""]();',
        []
    ],
    [
        'new-cap',
        'const a = String(1); const b = Number("1"); const c = Boolean(x); const d = Symbol("x"); const e = BigInt(1);',
        []
    ],
    [
        'new-cap',
        'const a = Date(); const b = Object(x); const c = Array(3); const d = RegExp("x"); const e = Error("x"); const f ' +
            '= Function("x");',
        []
    ],
    [
        'new-cap',
        'const a = window.Date(); const b = globalThis.String(1); const c = self.Number(1); const d = global.Date();',
        [
            '1:101 A function with a name starting with an uppercase letter should only be used as a constructor.'
        ]
    ],
    [
        'new-cap',
        'const a = foo.Date(); const b = window.foo.Date();',
        [
            '1:15 A function with a name starting with an uppercase letter should only be used as a constructor.',
            '1:44 A function with a name starting with an uppercase letter should only be used as a constructor.'
        ]
    ],
    [
        'new-cap',
        'function f(String) { return String(1); }',
        [
            '1:29 A function with a name starting with an uppercase letter should only be used as a constructor.'
        ]
    ],
    [
        'new-cap',
        'const a = Date.UTC(2020); const b = window.Date.UTC(2020); const c = foo.UTC(2020); const d = UTC(1);',
        [
            '1:74 A function with a name starting with an uppercase letter should only be used as a constructor.',
            '1:95 A function with a name starting with an uppercase letter should only be used as a constructor.'
        ]
    ],
    [
        'new-cap',
        'function f(Date) { return Date.UTC(2020); }',
        [
            '1:32 A function with a name starting with an uppercase letter should only be used as a constructor.'
        ]
    ],
    [
        'new-cap',
        'const a = Math.max(1); const b = JSON.parse(x); const c = Promise.resolve();',
        []
    ],
    [
        'new-cap',
        'class A extends B { constructor() { super(); } }',
        []
    ],
    [
        'new-cap',
        'const a = this.#Foo; class A { #Foo() {} m() { this.#Foo(); return new this.#bar(); } #bar() {} }',
        [
            "1:16 (parse) Parsing error: Private field '#Foo' must be declared in an enclosing class"
        ]
    ],
    [
        'new-cap',
        'const a = Map(); const b = Set(); const c = Promise();',
        [
            '1:11 A function with a name starting with an uppercase letter should only be used as a constructor.',
            '1:28 A function with a name starting with an uppercase letter should only be used as a constructor.',
            '1:45 A function with a name starting with an uppercase letter should only be used as a constructor.'
        ]
    ],
    [
        'new-cap',
        'const a = \u00c9clair(); const b = new \u00e9clair();',
        [
            '1:11 A function with a name starting with an uppercase letter should only be used as a constructor.',
            '1:35 A constructor name should not start with a lowercase letter.'
        ]
    ],
    [
        'new-cap',
        'const a = new Foo.bar.baz(); const b = foo.bar.Baz();',
        [
            '1:23 A constructor name should not start with a lowercase letter.',
            '1:48 A function with a name starting with an uppercase letter should only be used as a constructor.'
        ]
    ],
    [
        'new-cap',
        `const a = \`\${Foo()}\`; const b = Foo\`x\`;`,
        [
            '1:14 A function with a name starting with an uppercase letter should only be used as a constructor.'
        ]
    ],
    [
        'new-cap',
        'const a = 1..toString(); const b = new (a.b)();',
        [
            '1:43 A constructor name should not start with a lowercase letter.'
        ]
    ],
    [
        'new-cap',
        'const count = Math.Number(text);',
        [
            '1:20 A function with a name starting with an uppercase letter should only be used as a constructor.'
        ]
    ],
    [
        'new-cap',
        'const stamp = globalThis.Clock.UTC(2020, 0);',
        [
            '1:32 A function with a name starting with an uppercase letter should only be used as a constructor.'
        ]
    ],
    [
        'new-cap',
        '/* global global */\nconst stamp = global.Date.UTC(2020, 0);',
        []
    ],
    [
        'new-cap',
        'const stamp = Date.Parse(text);',
        [
            '1:20 A function with a name starting with an uppercase letter should only be used as a constructor.'
        ]
    ],
    [
        'no-array-constructor',
        'const a = new Array();',
        [
            '1:11 The array literal notation [] is preferable.'
        ]
    ],
    [
        'no-array-constructor',
        'const a = new Array;',
        [
            '1:11 The array literal notation [] is preferable.'
        ]
    ],
    [
        'no-array-constructor',
        'const a = Array();',
        [
            '1:11 The array literal notation [] is preferable.'
        ]
    ],
    [
        'no-array-constructor',
        'const a = new Array(1, 2);',
        [
            '1:11 The array literal notation [] is preferable.'
        ]
    ],
    [
        'no-array-constructor',
        'const a = Array(1, 2, 3);',
        [
            '1:11 The array literal notation [] is preferable.'
        ]
    ],
    [
        'no-array-constructor',
        'const a = new Array(5);',
        []
    ],
    [
        'no-array-constructor',
        'const a = Array(5);',
        []
    ],
    [
        'no-array-constructor',
        'const a = new Array(...items);',
        [
            '1:11 The array literal notation [] is preferable.'
        ]
    ],
    [
        'no-array-constructor',
        'const a = Array(...items);',
        [
            '1:11 The array literal notation [] is preferable.'
        ]
    ],
    [
        'no-array-constructor',
        'const a = new Array(x, ...items);',
        [
            '1:11 The array literal notation [] is preferable.'
        ]
    ],
    [
        'no-array-constructor',
        'const a = Array?.();',
        [
            '1:11 The array literal notation [] is preferable.'
        ]
    ],
    [
        'no-array-constructor',
        'const a = Array?.(1, 2);',
        [
            '1:11 The array literal notation [] is preferable.'
        ]
    ],
    [
        'no-array-constructor',
        'const a = window.Array();',
        []
    ],
    [
        'no-array-constructor',
        'const a = new foo.Array();',
        []
    ],
    [
        'no-array-constructor',
        'function f(Array) { return new Array(); }',
        []
    ],
    [
        'no-array-constructor',
        'const Array = class {};\nconst a = new Array();',
        []
    ],
    [
        'no-array-constructor',
        'const a = new Array(\n    1,\n    2\n);',
        [
            '1:11 The array literal notation [] is preferable.'
        ]
    ],
    [
        'no-array-constructor',
        'const a = new (Array)();',
        [
            '1:11 The array literal notation [] is preferable.'
        ]
    ],
    [
        'no-array-constructor',
        'const a = new Array(/* c */);',
        [
            '1:11 The array literal notation [] is preferable.'
        ]
    ],
    [
        'no-async-promise-executor',
        'export const p = new Promise(async (resolve) => { resolve(); });',
        [
            '1:30 Promise executor functions should not be async.'
        ]
    ],
    [
        'no-async-promise-executor',
        'export const p = new Promise((resolve) => { resolve(); });',
        []
    ],
    [
        'no-async-promise-executor',
        'export const p = new Promise(async function () {});',
        [
            '1:30 Promise executor functions should not be async.'
        ]
    ],
    [
        'no-async-promise-executor',
        'export const p = new Promise((async () => {}));',
        [
            '1:31 Promise executor functions should not be async.'
        ]
    ],
    [
        'no-async-promise-executor',
        'export const p = new X(async () => {});',
        []
    ],
    [
        'no-async-promise-executor',
        'export const p = new Promise(x);',
        []
    ],
    [
        'no-async-promise-executor',
        'const pending = new Promise();',
        []
    ],
    [
        'no-caller',
        'export function f() { return arguments.callee; }',
        [
            '1:30 Avoid arguments.callee.'
        ]
    ],
    [
        'no-caller',
        'export function f() { return arguments.length; }',
        []
    ],
    [
        'no-caller',
        'export function f() { return arguments?.callee; }',
        [
            '1:30 Avoid arguments.callee.'
        ]
    ],
    [
        'no-caller',
        'export function f() { return arguments["callee"]; }',
        []
    ],
    [
        'no-caller',
        'export function f() { return x.callee; }',
        []
    ],
    [
        'no-caller',
        'export function f(arguments2) { return arguments2.caller; }',
        []
    ],
    [
        'no-caller',
        'function pick(callee) {\n    return arguments[callee];\n}',
        []
    ],
    [
        'no-caller',
        'function trace() {\n    return arguments.caller;\n}',
        [
            '2:12 Avoid arguments.caller.'
        ]
    ],
    [
        'no-case-declarations',
        'export function f(x) { switch (x) { case 1: let y = 1; return y; default: } return 0; }',
        [
            '1:45 Unexpected lexical declaration in case block.'
        ]
    ],
    [
        'no-case-declarations',
        'export function f(x) { switch (x) { case 1: { const y = 1; return y; } default: function g() {} return g; } }',
        [
            '1:81 Unexpected lexical declaration in case block.'
        ]
    ],
    [
        'no-case-declarations',
        'export function f(x) { switch (x) { case 1: class A {} return A; default: } return 0; }',
        [
            '1:45 Unexpected lexical declaration in case block.'
        ]
    ],
    [
        'no-case-declarations',
        'export function f(x) { switch (x) { case 1: var a = 1; return a; default: } return 0; }',
        []
    ],
    [
        'no-case-declarations',
        'export function f(x) { switch (x) { default: const a = 1; return a; } }',
        [
            '1:46 Unexpected lexical declaration in case block.'
        ]
    ],
    [
        'no-case-declarations',
        'export function f(x) { switch (x) { case 1: function g() {} return g; default: } return 0; }',
        [
            '1:45 Unexpected lexical declaration in case block.'
        ]
    ],
    [
        'no-class-assign',
        'class A {} A = 0;',
        [
            "1:12 'A' is a class."
        ]
    ],
    [
        'no-class-assign',
        'class A {} let x = A;',
        []
    ],
    [
        'no-class-assign',
        'class A { b() { A = 0; } }',
        [
            "1:17 'A' is a class."
        ]
    ],
    [
        'no-class-assign',
        'let A = class A { b() { A = 0; } };',
        [
            "1:25 'A' is a class."
        ]
    ],
    [
        'no-class-assign',
        'let A = class { b() { A = 0; } }; A = 1;',
        []
    ],
    [
        'no-class-assign',
        'class A {} ({A} = 0); [A] = [1]; A += 1; A++;',
        [
            "1:14 'A' is a class.",
            "1:24 'A' is a class.",
            "1:34 'A' is a class.",
            "1:42 'A' is a class."
        ]
    ],
    [
        'no-class-assign',
        'class A {} function f(A) { A = 0; }',
        []
    ],
    [
        'no-class-assign',
        'class A {} for (A of x) {}',
        [
            "1:17 'A' is a class."
        ]
    ],
    [
        'no-class-assign',
        'class A { static { A = 1; } }',
        [
            "1:20 'A' is a class."
        ]
    ],
    [
        'no-class-assign',
        'export default class A {} A = 1;',
        [
            "1:27 'A' is a class."
        ]
    ],
    [
        'no-class-assign',
        'function A() {} A = 1;',
        []
    ],
    [
        'no-class-assign',
        'class A {} A = 1; let B = class B { m() { B = 1; } }; B = 2;',
        [
            "1:12 'A' is a class.",
            "1:43 'B' is a class."
        ]
    ],
    [
        'no-class-call',
        'x.A();',
        []
    ],
    [
        'no-class-call',
        'class A {} (0, A)();',
        []
    ],
    [
        'no-class-call',
        'class A {} A();',
        [
            "1:12 Class constructor 'A' cannot be invoked without 'new'."
        ]
    ],
    [
        'no-class-call',
        'class A {} new A();',
        []
    ],
    [
        'no-class-call',
        'const B = class {}; B();',
        []
    ],
    [
        'no-class-call',
        'export class A { static m() { return A(); } }',
        [
            "1:38 Class constructor 'A' cannot be invoked without 'new'."
        ]
    ],
    [
        'no-compare-neg-zero',
        'export const a = (x) => x === -0;',
        [
            "1:25 Do not use the '===' operator to compare against -0."
        ]
    ],
    [
        'no-compare-neg-zero',
        'export const a = (x) => x > -0;',
        [
            "1:25 Do not use the '>' operator to compare against -0."
        ]
    ],
    [
        'no-compare-neg-zero',
        'export const a = (x) => x === 0;',
        []
    ],
    [
        'no-compare-neg-zero',
        'export const a = (x) => -0 === x;',
        [
            "1:25 Do not use the '===' operator to compare against -0."
        ]
    ],
    [
        'no-compare-neg-zero',
        'export const a = (x) => x === -0n;',
        []
    ],
    [
        'no-compare-neg-zero',
        'export const a = (x) => x === -1;',
        []
    ],
    [
        'no-compare-neg-zero',
        'export const a = (x) => x === +0;',
        []
    ],
    [
        'no-compare-neg-zero',
        'export const a = (x) => x === -x;',
        []
    ],
    [
        'no-compare-neg-zero',
        'export const a = (x) => x in -0;',
        []
    ],
    [
        'no-compare-neg-zero',
        'x != -0;',
        [
            "1:1 Do not use the '!=' operator to compare against -0."
        ]
    ],
    [
        'no-compare-neg-zero',
        'const isSame = delta === end - start;',
        []
    ],
    [
        'no-cond-assign',
        'export function f(x) { let y; if (y = x) { return y; } return 0; }',
        [
            '1:35 Expected a conditional expression and instead saw an assignment.'
        ]
    ],
    [
        'no-cond-assign',
        'export function f(x) { let y; if ((y = x)) { return y; } return 0; }',
        []
    ],
    [
        'no-cond-assign',
        'export function f(x) { let y; while (y = x()) { y(); } }',
        [
            '1:38 Expected a conditional expression and instead saw an assignment.'
        ]
    ],
    [
        'no-cond-assign',
        'export function f(x) { let y; return (y = x) ? y : 0; }',
        [
            '1:39 Expected a conditional expression and instead saw an assignment.'
        ]
    ],
    [
        'no-cond-assign',
        'export function f(x) { let y; return y = x ? y : 0; }',
        []
    ],
    [
        'no-cond-assign',
        'export function f(x) { let y; do { y(); } while (y = x()); }',
        [
            '1:50 Expected a conditional expression and instead saw an assignment.'
        ]
    ],
    [
        'no-cond-assign',
        'export function f(x) { let y; for (;y = x();) { y(); } }',
        [
            '1:37 Expected a conditional expression and instead saw an assignment.'
        ]
    ],
    [
        'no-cond-assign',
        'export function f(x) { let y; for (; (y = x());) { y(); } }',
        []
    ],
    [
        'no-cond-assign',
        'export function f(x) { let y; return x && (y = 1); }',
        []
    ],
    [
        'no-cond-assign',
        'export function f(x) { let y; if (x && (y = 1)) { return y; } return 0; }',
        []
    ],
    [
        'no-cond-assign',
        'const first = ((match = pattern.exec(text))) ? match[0] : null;',
        []
    ],
    [
        'no-cond-assign',
        'for (;;) {\n    run();\n}',
        []
    ],
    [
        'no-confusing-precedence',
        'if (!a == b) { x(); }',
        [
            "1:5 The '!' operator applies only to the left operand of '==' - wrap the comparison in parentheses."
        ]
    ],
    [
        'no-confusing-precedence',
        'if (!a === !b) { x(); }',
        []
    ],
    [
        'no-confusing-precedence',
        'if (a & b === c) { x(); }',
        [
            "1:5 The comparison is evaluated before the bitwise '&' operator - add parentheses."
        ]
    ],
    [
        'no-confusing-precedence',
        'if ((a & b) === c) { x(); }',
        []
    ],
    [
        'no-confusing-precedence',
        'if (a | (b === c)) { x(); }',
        []
    ],
    [
        'no-confusing-precedence',
        'if (!!a === b) { x(); }',
        []
    ],
    [
        'no-confusing-precedence',
        'if (!a === true) { x(); }',
        []
    ],
    [
        'no-confusing-precedence',
        "if (typeof value === 'string') {\n    run();\n}",
        []
    ],
    [
        'no-confusing-precedence',
        'const total = !enabled + offset;',
        []
    ],
    [
        'no-confusing-precedence',
        'if ((!ready) === done) {\n    run();\n}',
        []
    ],
    [
        'no-confusing-precedence',
        'if (!count === 0) {\n    run();\n}',
        [
            "1:5 The '!' operator applies only to the left operand of '===' - wrap the comparison in parentheses."
        ]
    ],
    [
        'no-confusing-precedence',
        'const same = first < limit === second < limit;',
        []
    ],
    [
        'no-confusing-precedence',
        'const any = flags | mask === 0;\nconst odd = flags ^ mask === 0;',
        [
            "1:13 The comparison is evaluated before the bitwise '|' operator - add parentheses.",
            "2:13 The comparison is evaluated before the bitwise '^' operator - add parentheses."
        ]
    ],
    [
        'no-const-assign',
        'const a = 1; a = 2;',
        [
            "1:14 'a' is constant."
        ]
    ],
    [
        'no-const-assign',
        'const a = 1; a += 2;',
        [
            "1:14 'a' is constant."
        ]
    ],
    [
        'no-const-assign',
        'const a = 1; a++;',
        [
            "1:14 'a' is constant."
        ]
    ],
    [
        'no-const-assign',
        'for (const a of [1]) { a; }',
        []
    ],
    [
        'no-const-assign',
        'const {a} = {}; [a] = [1];',
        [
            "1:18 'a' is constant."
        ]
    ],
    [
        'no-const-assign',
        'for (const a in {}) { a = 1; }',
        [
            "1:23 'a' is constant."
        ]
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres.go();',
        []
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();',
        []
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\n{ using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nfunction f() { { using res = acquire(); res.go(); } }\nf();',
        []
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres = 1;',
        [
            "3:1 'res' is constant."
        ]
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres++;',
        [
            "3:1 'res' is constant."
        ]
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res = 1; }',
        [
            "2:27 'res' is constant."
        ]
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res.go(); }',
        []
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nfor (using res = acquire(); ;) { res.go(); break; }',
        []
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nusing res = obj.res;\nres.go();',
        []
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nusing res = arr[0];\nres.go();',
        []
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { await using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { for (await using res of list) { res.go(); } }',
        []
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nawait using res = acquire();\nres.go();',
        []
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nfor (const item of list) { using res = acquire(item); fns.push(() => res); }',
        []
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { fns.push(() => res); }',
        []
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nlet count = 0;\nfor (const item of list) { using res = acquire(item);' +
            ' fns.push(() => res.go(count)); count += 1; }',
        []
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nusing res = undefined;\nres?.go();',
        []
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nexport function f() { using res = acquire(); ' +
            'return res; }\nres.go();',
        []
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nexport function f(a) { if (a) { return 1; } else { using res = acquir' +
            'e(); return res.go(); } }',
        []
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { return 1; using res = acquire(); }',
        []
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nusing fn = function () {};\nfn();',
        []
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nres.go();\nusing res = acquire();',
        []
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { let res; { using inner = acquire(); res = inner' +
            '.go(); } return res; }',
        []
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nexport class C { static { using res = acquire(); res.go(); } }',
        []
    ],
    [
        'no-const-assign',
        '/* global acquire, list, fns, obj, arr */\nexport const f = async () => { await using res = acquire(); return re' +
            's.go(); };',
        []
    ],
    [
        'no-const-assign',
        'async function run() {\n    await using handle = open();\n    handle = null;\n}',
        [
            "3:5 'handle' is constant."
        ]
    ],
    [
        'no-const-assign',
        'const a = 1; a = 2; a++; for (const b of x) { b = 1; }',
        [
            "1:14 'a' is constant.",
            "1:21 'a' is constant.",
            "1:47 'b' is constant."
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => (x + 1) ?? 2;',
        [
            '1:26 Unexpected constant nullishness on the left-hand side of a `??` expression.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => [] === x;',
        [
            '1:25 Unexpected comparison to newly constructed object. These two values can never be equal.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => ({}) || x;',
        [
            '1:26 Unexpected constant truthiness on the left-hand side of a `||` expression.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => !x == null;',
        [
            '1:25 Unexpected constant binary expression. Compares constantly with the right-hand side of the `==`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => x === undefined;',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => (x ? 1 : 2) ?? 3;',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => x ?? 2;',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => null ?? x;',
        [
            '1:25 Unexpected constant nullishness on the left-hand side of a `??` expression.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => x === new Error();',
        [
            '1:31 Unexpected comparison to newly constructed object. These two values can never be equal.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => /a/ === x;',
        [
            '1:25 Unexpected comparison to newly constructed object. These two values can never be equal.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => (x = []) === x;',
        [
            '1:26 Unexpected comparison to newly constructed object. These two values can never be equal.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => typeof x === null;',
        [
            '1:25 Unexpected constant binary expression. Compares constantly with the right-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => 1 && x;',
        [
            '1:25 Unexpected constant truthiness on the left-hand side of a `&&` expression.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => x && 1;',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => (x ||= true) ?? 1;',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => (x = 1) ?? 2;',
        [
            '1:26 Unexpected constant nullishness on the left-hand side of a `??` expression.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => (x += 1) ?? 2;',
        [
            '1:26 Unexpected constant nullishness on the left-hand side of a `??` expression.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => (x, 1) ?? 2;',
        [
            '1:26 Unexpected constant nullishness on the left-hand side of a `??` expression.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => Boolean(x) ?? 2;',
        [
            '1:25 Unexpected constant nullishness on the left-hand side of a `??` expression.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => (x ?? 1) ?? 2;',
        [
            '1:26 Unexpected constant nullishness on the left-hand side of a `??` expression.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => x?.y ?? 2;',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => x++ ?? 2;',
        [
            '1:25 Unexpected constant nullishness on the left-hand side of a `??` expression.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => (a ?? null) ?? 2;',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => (a ?? undefined) ?? 2;',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => void x ?? 1;',
        [
            '1:25 Unexpected constant nullishness on the left-hand side of a `??` expression.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => null == (x + 1);',
        [
            '1:34 Unexpected constant binary expression. Compares constantly with the left-hand side of the `==`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => (x + 1) === undefined;',
        [
            '1:26 Unexpected constant binary expression. Compares constantly with the right-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => x === (x, {});',
        [
            '1:32 Unexpected comparison to newly constructed object. These two values can never be equal.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => x === (x ? [] : {});',
        [
            '1:32 Unexpected comparison to newly constructed object. These two values can never be equal.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => x === (x ? [] : x);',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => x === (y = {});',
        [
            '1:32 Unexpected comparison to newly constructed object. These two values can never be equal.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => x === Object();',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => x === `a`;',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => x === class {};',
        [
            '1:31 Unexpected comparison to newly constructed object. These two values can never be equal.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => x === (() => 1);',
        [
            '1:32 Unexpected comparison to newly constructed object. These two values can never be equal.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => [] && x;',
        [
            '1:25 Unexpected constant truthiness on the left-hand side of a `&&` expression.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => (x &&= 0) || 1;',
        [
            '1:26 Unexpected constant truthiness on the left-hand side of a `||` expression.'
        ]
    ],
    [
        'no-constant-binary-expression',
        `export const a = (x) => (\`a\${x}\` ?? 1);`,
        [
            '1:26 Unexpected constant nullishness on the left-hand side of a `??` expression.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => function () {} ?? 1;',
        [
            '1:25 Unexpected constant nullishness on the left-hand side of a `??` expression.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => x < 1 ?? 2;',
        [
            '1:25 Unexpected constant nullishness on the left-hand side of a `??` expression.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = ({}) ?? 1;',
        [
            '1:19 Unexpected constant nullishness on the left-hand side of a `??` expression.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = [] ?? 1;',
        [
            '1:18 Unexpected constant nullishness on the left-hand side of a `??` expression.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (() => 1) ?? 1;',
        [
            '1:19 Unexpected constant nullishness on the left-hand side of a `??` expression.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => x === (y, null);',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => (x ? 1 : 2) === null;',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = true === {};',
        [
            '1:27 Unexpected constant binary expression. Compares constantly with the left-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true === (() => 1);',
        [
            '1:28 Unexpected constant binary expression. Compares constantly with the left-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true === x.y;',
        []
    ],
    [
        'no-constant-binary-expression',
        `export const a = true === \`a\${x}\`;`,
        [
            '1:27 Unexpected constant binary expression. Compares constantly with the left-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true === new X();',
        [
            '1:27 Unexpected constant binary expression. Compares constantly with the left-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true === class {};',
        [
            '1:27 Unexpected constant binary expression. Compares constantly with the left-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true == x.y;',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = !x == x.y;',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = Boolean(x) == 1;',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = x == [];',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = x != {};',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = [] == {};',
        [
            '1:18 Unexpected comparison of two newly constructed objects. These two values can never be equal.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = [] != (() => 1);',
        [
            '1:18 Unexpected comparison of two newly constructed objects. These two values can never be equal.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = x === [];',
        [
            '1:24 Unexpected comparison to newly constructed object. These two values can never be equal.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = [] === x;',
        [
            '1:18 Unexpected comparison to newly constructed object. These two values can never be equal.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x + 1) === true;',
        [
            '1:19 Unexpected constant binary expression. Compares constantly with the right-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true === (x + 1);',
        [
            '1:28 Unexpected constant binary expression. Compares constantly with the left-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = x + 1 == true;',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = false == {};',
        [
            '1:27 Unexpected constant binary expression. Compares constantly with the left-hand side of the `==`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = false == [];',
        [
            '1:27 Unexpected constant binary expression. Compares constantly with the left-hand side of the `==`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = false == [1];',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = false == [1, 2];',
        [
            '1:27 Unexpected constant binary expression. Compares constantly with the left-hand side of the `==`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = false == [...x];',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = false == [, 1, 2];',
        [
            '1:27 Unexpected constant binary expression. Compares constantly with the left-hand side of the `==`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true == class {};',
        [
            '1:26 Unexpected constant binary expression. Compares constantly with the left-hand side of the `==`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true == function () {};',
        [
            '1:26 Unexpected constant binary expression. Compares constantly with the left-hand side of the `==`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true == !x;',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = true == void x;',
        [
            '1:26 Unexpected constant binary expression. Compares constantly with the left-hand side of the `==`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true == typeof x;',
        [
            '1:26 Unexpected constant binary expression. Compares constantly with the left-hand side of the `==`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true == -x;',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = true == new X();',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = true == Boolean(x);',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = true == Boolean(1);',
        [
            '1:26 Unexpected constant binary expression. Compares constantly with the left-hand side of the `==`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true == Boolean();',
        [
            '1:26 Unexpected constant binary expression. Compares constantly with the left-hand side of the `==`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true == undefined;',
        [
            '1:26 Unexpected constant binary expression. Compares constantly with the left-hand side of the `==`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true == `a`;',
        [
            '1:26 Unexpected constant binary expression. Compares constantly with the left-hand side of the `==`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        `export const a = true == \`a\${x}\`;`,
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = true == (x = 1);',
        [
            '1:27 Unexpected constant binary expression. Compares constantly with the left-hand side of the `==`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true == (x += 1);',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = true == (x, 1);',
        [
            '1:27 Unexpected constant binary expression. Compares constantly with the left-hand side of the `==`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true == x;',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = true == f();',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = Boolean(1) === x++;',
        [
            '1:33 Unexpected constant binary expression. Compares constantly with the left-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = !1 === [];',
        [
            '1:25 Unexpected constant binary expression. Compares constantly with the left-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = !x === [];',
        [
            '1:25 Unexpected comparison to newly constructed object. These two values can never be equal.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true === x << 1;',
        [
            '1:27 Unexpected constant binary expression. Compares constantly with the left-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true === x < 1;',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = true === -x;',
        [
            '1:27 Unexpected constant binary expression. Compares constantly with the left-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true === delete x.y;',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = true === !x;',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = true === !1;',
        [
            '1:27 Unexpected constant binary expression. Compares constantly with the left-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true === (x, 1);',
        [
            '1:28 Unexpected constant binary expression. Compares constantly with the left-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true === undefined;',
        [
            '1:27 Unexpected constant binary expression. Compares constantly with the left-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true === (x = 1);',
        [
            '1:28 Unexpected constant binary expression. Compares constantly with the left-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true === (x ||= 1);',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = true === (x += 1);',
        [
            '1:28 Unexpected constant binary expression. Compares constantly with the left-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true === String(x);',
        [
            '1:27 Unexpected constant binary expression. Compares constantly with the left-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true === BigInt(x);',
        [
            '1:27 Unexpected constant binary expression. Compares constantly with the left-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true === Symbol();',
        [
            '1:27 Unexpected constant binary expression. Compares constantly with the left-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true === Boolean(1);',
        [
            '1:27 Unexpected constant binary expression. Compares constantly with the left-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = true === Boolean(x);',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = true === f();',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = true === x;',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = null == Symbol();',
        [
            '1:26 Unexpected constant binary expression. Compares constantly with the left-hand side of the `==`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = null === BigInt(1);',
        [
            '1:27 Unexpected constant binary expression. Compares constantly with the left-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = x === new Map();',
        [
            '1:24 Unexpected comparison to newly constructed object. These two values can never be equal.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = x === new Image();',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = x === new a.B();',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = x == new Map();',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = new Map() == new Set();',
        [
            '1:18 Unexpected comparison of two newly constructed objects. These two values can never be equal.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = x === /a/;',
        [
            '1:24 Unexpected comparison to newly constructed object. These two values can never be equal.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = x === (y ? [] : {});',
        [
            '1:25 Unexpected comparison to newly constructed object. These two values can never be equal.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = x === (y = []);',
        [
            '1:25 Unexpected comparison to newly constructed object. These two values can never be equal.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = x === (y += []);',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = x === (y, []);',
        [
            '1:25 Unexpected comparison to newly constructed object. These two values can never be equal.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = x === (y ? [] : z);',
        []
    ],
    [
        'no-constant-binary-expression',
        'export const a = x === (y || []);',
        []
    ],
    [
        'no-constant-binary-expression',
        'String(x) === void 0;',
        [
            '1:1 Unexpected constant binary expression. Compares constantly with the right-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'String(x) ?? y;\nNumber(x) ?? y;',
        [
            '1:1 Unexpected constant nullishness on the left-hand side of a `??` expression.',
            '2:1 Unexpected constant nullishness on the left-hand side of a `??` expression.'
        ]
    ],
    [
        'no-constant-binary-expression',
        "(x && 'a') ?? y;",
        []
    ],
    [
        'no-constant-binary-expression',
        '(x = y) ?? z;',
        []
    ],
    [
        'no-constant-binary-expression',
        '(x &&= y) ?? z;\n(x ??= y) ?? z;',
        []
    ],
    [
        'no-constant-binary-expression',
        'x + y === -1;',
        []
    ],
    [
        'no-constant-binary-expression',
        '[...x, ...y] == true;',
        []
    ],
    [
        'no-constant-binary-expression',
        'true == ![];',
        [
            '1:9 Unexpected constant binary expression. Compares constantly with the left-hand side of the `==`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        '(x = y) == true;',
        []
    ],
    [
        'no-constant-binary-expression',
        '(x - y) === true;\n(x * y) === true;\n(x / y) === true;\n(x % y) === true;\n(x | y) === true;\n(x ^ y) === true;' +
            '\n(x & y) === true;\n(x ** y) === true;\n(x >> y) === true;\n(x >>> y) === true;',
        [
            '1:2 Unexpected constant binary expression. Compares constantly with the right-hand side of the `===`.',
            '2:2 Unexpected constant binary expression. Compares constantly with the right-hand side of the `===`.',
            '3:2 Unexpected constant binary expression. Compares constantly with the right-hand side of the `===`.',
            '4:2 Unexpected constant binary expression. Compares constantly with the right-hand side of the `===`.',
            '5:2 Unexpected constant binary expression. Compares constantly with the right-hand side of the `===`.',
            '6:2 Unexpected constant binary expression. Compares constantly with the right-hand side of the `===`.',
            '7:2 Unexpected constant binary expression. Compares constantly with the right-hand side of the `===`.',
            '8:2 Unexpected constant binary expression. Compares constantly with the right-hand side of the `===`.',
            '9:2 Unexpected constant binary expression. Compares constantly with the right-hand side of the `===`.',
            '10:2 Unexpected constant binary expression. Compares constantly with the right-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        '(x = y) === true;',
        []
    ],
    [
        'no-constant-binary-expression',
        '(x &&= y) === true;\n(x ??= y) === true;',
        []
    ],
    [
        'no-constant-binary-expression',
        'Number(x) === true;',
        [
            '1:1 Unexpected constant binary expression. Compares constantly with the right-hand side of the `===`.'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export function f(Map, x) { return x === new Map(); }',
        []
    ],
    [
        'no-constant-binary-expression',
        '(x ? y : {}) === z;',
        []
    ],
    [
        'no-constant-binary-expression',
        'const isSide = side in {left: 1, right: 1};',
        []
    ],
    [
        'no-constant-binary-expression',
        'const matches = [code] == input;',
        []
    ],
    [
        'no-constant-condition',
        'if (true) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'while (1) { x(); }',
        [
            '1:8 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'while (true) { x(); }',
        []
    ],
    [
        'no-constant-condition',
        'for (;true;) { x(); }',
        [
            '1:7 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'do { x(); } while (true);',
        [
            '1:20 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'export const a = 1 ? 2 : 3;',
        [
            '1:18 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if ([]) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (!{}) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (typeof x) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (x || true) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (x && false) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (`a`) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        `if (\`\${x}\`) { x(); }`,
        []
    ],
    [
        'no-constant-condition',
        'if (new X()) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (x = 1) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (void x) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (Boolean(1)) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (undefined) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (x) { x(); }',
        []
    ],
    [
        'no-constant-condition',
        'if ((x, 1)) { x(); }',
        [
            '1:6 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (x || 1 || y) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (-x) { x(); }',
        []
    ],
    [
        'no-constant-condition',
        'if (1 + 2) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (x in y) { x(); }',
        []
    ],
    [
        'no-constant-condition',
        'if (x || void 0) { x(); }',
        []
    ],
    [
        'no-constant-condition',
        'if (void 0 && x) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (x ||= 1) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (x &&= 0) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (x ??= 1) { x(); }',
        []
    ],
    [
        'no-constant-condition',
        'if ([...x]) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if ([x, ...y]) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (!`a`) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        `if (\`\${1}\`) { x(); }`,
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (x + "a") { x(); }',
        []
    ],
    [
        'no-constant-condition',
        'if ("" + x) { x(); }',
        []
    ],
    [
        'no-constant-condition',
        `if (x + \`a\${y}\`) { x(); }`,
        []
    ],
    [
        'no-constant-condition',
        'if (x + ``) { x(); }',
        []
    ],
    [
        'no-constant-condition',
        'if (Boolean()) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (Boolean(x)) { x(); }',
        []
    ],
    [
        'no-constant-condition',
        'if (() => 1) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (class {}) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (/a/) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (x || (1 && 2)) { x(); }',
        []
    ],
    [
        'no-constant-condition',
        'if (x && (y || 1)) { x(); }',
        []
    ],
    [
        'no-constant-condition',
        'if (x ||= (y || 1)) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (x &&= void 0) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (x || {}) { x(); }',
        []
    ],
    [
        'no-constant-condition',
        `if (\`a\${x}\`) { x(); }`,
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (1n) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (typeof x === "a") { x(); }',
        []
    ],
    [
        'no-constant-condition',
        'if (x ||= (x &&= 0)) { x(); }',
        []
    ],
    [
        'no-constant-condition',
        `if (\`\${[1]}\`) { x(); }`,
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        `if (\`\${[x]}\`) { x(); }`,
        []
    ],
    [
        'no-constant-condition',
        `if (\`\${[,]}\`) { x(); }`,
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        `if (\`\${[...[1]]}\`) { x(); }`,
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        `if (\`\${x()}\`) { x(); }`,
        []
    ],
    [
        'no-constant-condition',
        'if (x || (y ||= true)) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (x && (y &&= false)) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (x || (y &&= true)) { x(); }',
        []
    ],
    [
        'no-constant-condition',
        'if (x || (y || 1)) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (x || (y ||= z)) { x(); }',
        []
    ],
    [
        'no-constant-condition',
        'if (x && (y && 0)) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (x || (y ||= 1)) { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (x.y) { x(); }',
        []
    ],
    [
        'no-constant-condition',
        'if (this) { x(); }',
        []
    ],
    [
        'no-constant-condition',
        'if ("a" + "b") { x(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'export function* g() { while (1) { yield; } }',
        []
    ],
    [
        'no-constant-condition',
        'export function* g() { for (;1;) { yield; } }',
        []
    ],
    [
        'no-constant-condition',
        'export function* g() { do { yield; } while (1); }',
        []
    ],
    [
        'no-constant-condition',
        'export function* g() { while (1) { while (2) { yield; } } }',
        []
    ],
    [
        'no-constant-condition',
        'export function* g() { while (1) { function f() { while (2) { x(); } } f(); yield; } }',
        [
            '1:58 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'export function* g() { while (1) { const f = function () { while (2) { x(); } }; f(); yield; } }',
        [
            '1:67 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'export function* g() { yield; while (1) { x(); } }',
        [
            '1:38 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'export function* g() { while (1) { (() => 1)(); } }',
        [
            '1:31 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'for (;1;) { x(); }',
        [
            '1:7 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'for (;;) { x(); }',
        []
    ],
    [
        'no-constant-condition',
        'do { x(); } while (1);',
        [
            '1:20 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'export const a = 1 ? x : y;',
        [
            '1:18 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        `if (\`a\${x}\` === 1) { y(); }`,
        []
    ],
    [
        'no-constant-condition',
        'if (![x]) { y(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        "if ('a' in {...x}) { y(); }",
        []
    ],
    [
        'no-constant-condition',
        'if (true && 1) { y(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if (true && x) { y(); }',
        []
    ],
    [
        'no-constant-condition',
        'if ((x || true || y) === 1) { z(); }',
        []
    ],
    [
        'no-constant-condition',
        'if ((x ||= true) === 1) { y(); }',
        []
    ],
    [
        'no-constant-condition',
        'if (x && !0) { y(); }',
        []
    ],
    [
        'no-constant-condition',
        'if (0 || null || x) { y(); }',
        []
    ],
    [
        'no-constant-condition',
        'if (true || x || y) { z(); }',
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'while (queue.length > 0) {\n    queue.pop();\n}',
        []
    ],
    [
        'no-constant-condition',
        'do {\n    run(function* () {\n        yield 1;\n    });\n} while (true);',
        [
            '5:10 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'do {\n    function step() {\n        run();\n    }\n    step();\n} while (true);',
        [
            '6:10 Unexpected constant condition.'
        ]
    ],
    [
        'no-constructor-return',
        'class A { constructor() { return 1; } }',
        [
            '1:27 Unexpected return statement in constructor.'
        ]
    ],
    [
        'no-constructor-return',
        'class A { constructor() { return; } }',
        []
    ],
    [
        'no-constructor-return',
        'class A { constructor(a) { if (a) { return a; } } }',
        [
            '1:37 Unexpected return statement in constructor.'
        ]
    ],
    [
        'no-constructor-return',
        'class A { constructor() { const f = () => { return 1; }; } }',
        []
    ],
    [
        'no-constructor-return',
        'class A { constructor() { function f() { return 1; } } }',
        []
    ],
    [
        'no-constructor-return',
        'class A { method() { return 1; } }',
        []
    ],
    [
        'no-constructor-return',
        'const obj = {constructor() { return 1; }};',
        []
    ],
    [
        'no-constructor-return',
        'function constructor() { return 1; }',
        []
    ],
    [
        'no-constructor-return',
        'class A extends B { constructor() { super(); return this; } }',
        [
            '1:46 Unexpected return statement in constructor.'
        ]
    ],
    [
        'no-constructor-return',
        'class A { constructor() { for (;;) { switch (x) { case 1: return {}; } } } }',
        [
            '1:59 Unexpected return statement in constructor.'
        ]
    ],
    [
        'no-constructor-return',
        'class A { static constructor() { return 1; } }',
        []
    ],
    [
        'no-constructor-return',
        "class A { 'constructor'() { return 1; } }",
        [
            '1:29 Unexpected return statement in constructor.'
        ]
    ],
    [
        'no-constructor-return',
        "class A { ['constructor']() { return 1; } }",
        []
    ],
    [
        'no-control-regex',
        "const re = new RegExp('\\\\x1f', 'uu');",
        [
            '1:23 Unexpected control character(s) in regular expression: \\x1f.'
        ]
    ],
    [
        'no-control-regex',
        'const re = /\\x1f/;',
        [
            '1:12 Unexpected control character(s) in regular expression: \\x1f.'
        ]
    ],
    [
        'no-control-regex',
        'const re = /\\x0C\\u000a/;',
        [
            '1:12 Unexpected control character(s) in regular expression: \\x0c, \\x0a.'
        ]
    ],
    [
        'no-control-regex',
        'const re = /\\u{1f}/u;',
        [
            '1:12 Unexpected control character(s) in regular expression: \\x1f.'
        ]
    ],
    [
        'no-control-regex',
        'const re = /\\u{1f}/;',
        []
    ],
    [
        'no-control-regex',
        'const re = /\\t\\n\\r\\f\\v\\0\\cA/;',
        []
    ],
    [
        'no-control-regex',
        'const re = /[\\x00-\\x1f]/;',
        [
            '1:12 Unexpected control character(s) in regular expression: \\x00, \\x1f.'
        ]
    ],
    [
        'no-control-regex',
        'const re = /\\x20\\x7f/;',
        []
    ],
    [
        'no-control-regex',
        "const re = new RegExp('\\x1f');",
        [
            '1:23 Unexpected control character(s) in regular expression: \\x1f.'
        ]
    ],
    [
        'no-control-regex',
        "const re = new RegExp('\\\\x1f');",
        [
            '1:23 Unexpected control character(s) in regular expression: \\x1f.'
        ]
    ],
    [
        'no-control-regex',
        "const re = RegExp('\\\\x1f', 'g');",
        [
            '1:19 Unexpected control character(s) in regular expression: \\x1f.'
        ]
    ],
    [
        'no-control-regex',
        "const re = RegExp('\\\\u{1f}', 'u');",
        [
            '1:19 Unexpected control character(s) in regular expression: \\x1f.'
        ]
    ],
    [
        'no-control-regex',
        "const re = RegExp('\\\\u{1f}', flags);",
        []
    ],
    [
        'no-control-regex',
        "const re = new RegExp('\\x1f(?:)');",
        [
            '1:23 Unexpected control character(s) in regular expression: \\x1f.'
        ]
    ],
    [
        'no-control-regex',
        "const re = new RegExp(pattern, '\\\\x1f');",
        []
    ],
    [
        'no-control-regex',
        "const re = new RegExp('a', '\\x1f');",
        []
    ],
    [
        'no-control-regex',
        "const RegExp = Foo; const re = new RegExp('\\\\x1f');",
        []
    ],
    [
        'no-control-regex',
        "const re = new window.RegExp('\\\\x1f');",
        []
    ],
    [
        'no-control-regex',
        "const re = foo('\\\\x1f');",
        []
    ],
    [
        'no-control-regex',
        'const re = /\\c_[\\c_\\c1]/;',
        []
    ],
    [
        'no-control-regex',
        'const re = /[\\q{\\x1f}]/v;',
        [
            '1:12 Unexpected control character(s) in regular expression: \\x1f.'
        ]
    ],
    [
        'no-control-regex',
        'const re = /\\1\\01\\x1F/;',
        [
            '1:12 Unexpected control character(s) in regular expression: \\x1f.'
        ]
    ],
    [
        'no-control-regex',
        'const re = /\\x1/;',
        []
    ],
    [
        'no-control-regex',
        "const s = '\\x1f';",
        []
    ],
    [
        'no-control-regex',
        "const re = new RegExp('\\x01' + 'a');",
        []
    ],
    [
        'no-control-regex',
        'const re = /(?<a>\\x1f)\\k<a>/;',
        [
            '1:12 Unexpected control character(s) in regular expression: \\x1f.'
        ]
    ],
    [
        'no-control-regex',
        'const re = new RegExp("\\\\\u001f");',
        []
    ],
    [
        'no-control-regex',
        'const re = /\\u{1F}\\u{00001F}/v;',
        [
            '1:12 Unexpected control character(s) in regular expression: \\x1f, \\x1f.'
        ]
    ],
    [
        'no-control-regex',
        "const re = new RegExp('\\\\x1f', 'uv');",
        []
    ],
    [
        'no-control-regex',
        "const re = new RegExp('\\uFFFF\\x01');",
        [
            '1:23 Unexpected control character(s) in regular expression: \\x01.'
        ]
    ],
    [
        'no-control-regex',
        'const re = /\u{1f44d}\\x1f/u;',
        [
            '1:12 Unexpected control character(s) in regular expression: \\x1f.'
        ]
    ],
    [
        'no-control-regex',
        'const re = /\\p{Lu}\\x1f/u;',
        [
            '1:12 Unexpected control character(s) in regular expression: \\x1f.'
        ]
    ],
    [
        'no-control-regex',
        "const copy = new RegExp(/\\x00/, 'g');",
        [
            '1:25 Unexpected control character(s) in regular expression: \\x00.'
        ]
    ],
    [
        'no-control-regex',
        "const pattern = new RegExp('\\\\x1f', 0);",
        [
            '1:28 Unexpected control character(s) in regular expression: \\x1f.'
        ]
    ],
    [
        'no-debugger',
        'debugger;',
        [
            "1:1 Unexpected 'debugger' statement."
        ]
    ],
    [
        'no-debugger',
        'export function f() { debugger; }',
        [
            "1:23 Unexpected 'debugger' statement."
        ]
    ],
    [
        'no-debugger',
        'export const value = 1;',
        []
    ],
    [
        'no-debugger',
        "export const text = 'debugger;'; // debugger;",
        []
    ],
    [
        'no-div-regex',
        'const ok = /=/g.test(s);',
        [
            "1:12 A regular expression literal can be confused with '/='."
        ]
    ],
    [
        'no-div-regex',
        'const re = /==/;',
        [
            "1:12 A regular expression literal can be confused with '/='."
        ]
    ],
    [
        'no-div-regex',
        'const re = /=foo/;',
        [
            "1:12 A regular expression literal can be confused with '/='."
        ]
    ],
    [
        'no-div-regex',
        'const re = /[=]foo/;',
        []
    ],
    [
        'no-div-regex',
        'const re = /\\=foo/;',
        []
    ],
    [
        'no-div-regex',
        'const re = /foo=/g;',
        []
    ],
    [
        'no-div-regex',
        'a /= 2;',
        []
    ],
    [
        'no-div-regex',
        'const s = "=foo";',
        []
    ],
    [
        'no-div-regex',
        'const re = new RegExp("=foo");',
        []
    ],
    [
        'no-dupe-class-members',
        'export class A { a() {} a() {} }',
        [
            "1:25 Duplicate name 'a'."
        ]
    ],
    [
        'no-dupe-class-members',
        'export class A { get a() { return 1; } set a(v) { v; } }',
        []
    ],
    [
        'no-dupe-class-members',
        'export class A { static a() {} a() {} }',
        []
    ],
    [
        'no-dupe-class-members',
        'export class A { a = 1; a() {} }',
        [
            "1:25 Duplicate name 'a'."
        ]
    ],
    [
        'no-dupe-class-members',
        'export class A { get a() { return 1; } a() {} }',
        [
            "1:40 Duplicate name 'a'."
        ]
    ],
    [
        'no-dupe-class-members',
        'export class A { "a"() {} [`a`]() {} }',
        [
            "1:28 Duplicate name 'a'."
        ]
    ],
    [
        'no-dupe-class-members',
        'export class A { [a]() {} [a]() {} }',
        []
    ],
    [
        'no-dupe-class-members',
        'export class A { static a() {} static a() {} }',
        [
            "1:39 Duplicate name 'a'."
        ]
    ],
    [
        'no-dupe-class-members',
        'export class A { set a(v) { v; } set a(v) { v; } }',
        [
            "1:38 Duplicate name 'a'."
        ]
    ],
    [
        'no-dupe-class-members',
        'export class A { a() {} static { } #a() {} }',
        []
    ],
    [
        'no-dupe-class-members',
        'export class A { [a]() {} a() {} }',
        []
    ],
    [
        'no-dupe-class-members',
        'export class A { 1() {} "1"() {} }',
        [
            "1:25 Duplicate name '1'."
        ]
    ],
    [
        'no-dupe-class-members',
        "class Counter {\n    #count = 0;\n    '#count'() {\n        return this.#count;\n    }\n}",
        []
    ],
    [
        'no-dupe-class-members',
        'class Shape {\n    set area(value) {}\n    get area() {\n        return 0;\n    }\n}',
        []
    ],
    [
        'no-dupe-class-members',
        'class Shape {\n    set area(value) {}\n    area() {}\n}',
        [
            "3:5 Duplicate name 'area'."
        ]
    ],
    [
        'no-dupe-else-if',
        'export function f(a, b) { if (a) { return 1; } else if (a) { return 2; } return 3; }',
        [
            '1:57 This branch can never execute. Its condition is a duplicate or covered by previous conditions in the if' +
                '-else-if chain.'
        ]
    ],
    [
        'no-dupe-else-if',
        'export function f(a, b) { if (a || b) { return 1; } else if (a) { return 2; } return 3; }',
        [
            '1:62 This branch can never execute. Its condition is a duplicate or covered by previous conditions in the if' +
                '-else-if chain.'
        ]
    ],
    [
        'no-dupe-else-if',
        'export function f(a, b) { if (a) { return 1; } else if (a && b) { return 2; } return 3; }',
        [
            '1:57 This branch can never execute. Its condition is a duplicate or covered by previous conditions in the if' +
                '-else-if chain.'
        ]
    ],
    [
        'no-dupe-else-if',
        'export function f(a, b) { if (a && b) { return 1; } else if (a) { return 2; } return 3; }',
        []
    ],
    [
        'no-dupe-else-if',
        'export function f(a, b) { if (a) { return 1; } else if (b) { return 2; } else if (a || b) { return 3; } return 4; }',
        [
            '1:83 This branch can never execute. Its condition is a duplicate or covered by previous conditions in the if' +
                '-else-if chain.'
        ]
    ],
    [
        'no-dupe-else-if',
        'export function f(a) { if (a) { return 1; } else if (a) return 2; return 3; }',
        [
            '1:54 This branch can never execute. Its condition is a duplicate or covered by previous conditions in the if' +
                '-else-if chain.'
        ]
    ],
    [
        'no-dupe-else-if',
        'export function f(a, b) { if (a) { return 1; } else if (b && a) { return 2; } return 3; }',
        [
            '1:57 This branch can never execute. Its condition is a duplicate or covered by previous conditions in the if' +
                '-else-if chain.'
        ]
    ],
    [
        'no-dupe-else-if',
        'if (ready) if (ready) start();',
        []
    ],
    [
        'no-dupe-else-if',
        'if (isAdmin) {\n    edit();\n} else if (isOwner) {\n    view();\n} else if (isOwner) {\n    list();\n}',
        [
            '5:12 This branch can never execute. Its condition is a duplicate or covered by previous conditions in the if' +
                '-else-if chain.'
        ]
    ],
    [
        'no-dupe-else-if',
        'if (a && b) { x(); } else if ((a && b)) { y(); }',
        [
            '1:32 This branch can never execute. Its condition is a duplicate or covered by previous conditions in the if' +
                '-else-if chain.'
        ]
    ],
    [
        'no-dupe-else-if',
        'if ((a || b)) { x(); } else if (a) { y(); }',
        [
            '1:33 This branch can never execute. Its condition is a duplicate or covered by previous conditions in the if' +
                '-else-if chain.'
        ]
    ],
    [
        'no-dupe-else-if',
        'if (a) { x(); } else if (b && c) { y(); } else if (d && (c && e && b || a)) { z(); }',
        [
            '1:52 This branch can never execute. Its condition is a duplicate or covered by previous conditions in the if' +
                '-else-if chain.'
        ]
    ],
    [
        'no-dupe-else-if',
        'if (a && b) { x(); } else if ((a && b) && c) { y(); }',
        [
            '1:31 This branch can never execute. Its condition is a duplicate or covered by previous conditions in the if' +
                '-else-if chain.'
        ]
    ],
    [
        'no-dupe-else-if',
        'if (a || b) { x(); } else if (a && (b || c)) { y(); }',
        [
            '1:31 This branch can never execute. Its condition is a duplicate or covered by previous conditions in the if' +
                '-else-if chain.'
        ]
    ],
    [
        'no-dupe-else-if',
        'if (a) { x(); } else if ((b || c) && d) { y(); }',
        []
    ],
    [
        'no-dupe-else-if',
        'if ((a && b) || c) { x(); } else if (a) { y(); } else if (b) { z(); }',
        []
    ],
    [
        'no-dupe-else-if',
        'if (a === 1) {} else if (a  ===  1) {}',
        [
            '1:26 This branch can never execute. Its condition is a duplicate or covered by previous conditions in the if-else-if chain.'
        ]
    ],
    [
        'no-dupe-else-if',
        'if (foo(a, b)) {} else if (foo(a,b)) {}',
        [
            '1:28 This branch can never execute. Its condition is a duplicate or covered by previous conditions in the if-else-if chain.'
        ]
    ],
    [
        'no-dupe-else-if',
        'if (a /* c */ === 1) {} else if ((a) === 1) {}',
        [
            '1:34 This branch can never execute. Its condition is a duplicate or covered by previous conditions in the if-else-if chain.'
        ]
    ],
    [
        'no-dupe-else-if',
        "if (a === 'x y') {} else if (a === 'xy') {}",
        []
    ],
    [
        'no-dupe-else-if',
        'if (x.includes(a) ||\n    x.includes(\n        b\n    )) {} else if (x.includes(b)) {}',
        [
            '4:20 This branch can never execute. Its condition is a duplicate or covered by previous conditions in the if-else-if chain.'
        ]
    ],
    [
        'no-dupe-keys',
        'export const a = {a: 1, a: 2};',
        [
            "1:25 Duplicate key 'a'."
        ]
    ],
    [
        'no-dupe-keys',
        "export const a = {a: 1, 'a': 2};",
        [
            "1:25 Duplicate key 'a'."
        ]
    ],
    [
        'no-dupe-keys',
        'export const a = {get a() { return 1; }, set a(v) { v; }};',
        []
    ],
    [
        'no-dupe-keys',
        'export const a = {a: 1, get a() { return 1; }};',
        [
            "1:29 Duplicate key 'a'."
        ]
    ],
    [
        'no-dupe-keys',
        'export const a = {1: 1, 0x1: 2};',
        [
            "1:25 Duplicate key '1'."
        ]
    ],
    [
        'no-dupe-keys',
        'export const a = {__proto__: null, a: 1};',
        []
    ],
    [
        'no-dupe-keys',
        'export const a = {a, ...b, a};',
        [
            "1:28 Duplicate key 'a'."
        ]
    ],
    [
        'no-dupe-keys',
        'export const a = {a() {}, a: 1};',
        [
            "1:27 Duplicate key 'a'."
        ]
    ],
    [
        'no-dupe-keys',
        'export const a = {[a]: 1, [a]: 2};',
        []
    ],
    [
        'no-dupe-keys',
        'export const a = {set a(v) { v; }, set a(v) { v; }};',
        [
            "1:40 Duplicate key 'a'."
        ]
    ],
    [
        'no-dupe-keys',
        'export const a = {get a() { return 1; }, get a() { return 2; }};',
        [
            "1:46 Duplicate key 'a'."
        ]
    ],
    [
        'no-dupe-keys',
        'export const a = {"__proto__": 1, __proto__: 2};',
        [
            '1:35 (parse) Parsing error: Redefinition of __proto__ property'
        ]
    ],
    [
        'no-dupe-keys',
        'export const a = {1n: 1, 1: 2};',
        [
            "1:26 Duplicate key '1'."
        ]
    ],
    [
        'no-dupe-keys',
        "const child = {__proto__: base, ['__proto__']: 1};",
        []
    ],
    [
        'no-dupe-keys',
        "const computed = {['__proto__']: 1, ['__proto__']: 2};\nconst shorthand = {__proto__, ['__proto__']: 2};\nconst " +
            "method = {__proto__() {}, ['__proto__']: 2};\nconst getter = {get __proto__() { return 1; }, ['__proto__']: 2};",
        [
            "1:38 Duplicate key '__proto__'.",
            "2:32 Duplicate key '__proto__'.",
            "3:34 Duplicate key '__proto__'.",
            "4:49 Duplicate key '__proto__'."
        ]
    ],
    [
        'no-dupe-keys',
        'const shape = {\n    set area(value) {},\n    get area() {\n        return 0;\n    }\n};',
        []
    ],
    [
        'no-dupe-keys',
        'const shape = {\n    set area(value) {},\n    area: 0\n};',
        [
            "3:5 Duplicate key 'area'."
        ]
    ],
    [
        'no-duplicate-case',
        'export function f(x) { switch (x) { case 1: return 1; case 1: return 2; default: return 3; } }',
        [
            '1:55 Duplicate case label.'
        ]
    ],
    [
        'no-duplicate-case',
        'export function f(x, a) { switch (x) { case a.b: return 1; case a.b: return 2; default: return 3; } }',
        [
            '1:60 Duplicate case label.'
        ]
    ],
    [
        'no-duplicate-case',
        'export function f(x) { switch (x) { case a(): return 1; case a(): return 2; default: return 3; } }',
        [
            '1:57 Duplicate case label.'
        ]
    ],
    [
        'no-duplicate-case',
        'export function f(x) { switch (x) { case "a": return 1; case `a`: return 2; default: return 3; } }',
        []
    ],
    [
        'no-duplicate-case',
        'export function f(x) { switch (x) { case 1 + 1: return 1; case 1+1: return 2; default: return 3; } }',
        [
            '1:59 Duplicate case label.'
        ]
    ],
    [
        'no-duplicate-case',
        'export function f(x) { switch (x) { case 1n: return 1; case 1n: return 2; default: return 3; } }',
        [
            '1:56 Duplicate case label.'
        ]
    ],
    [
        'no-duplicate-imports',
        "import {a} from 'x'; import {b} from 'x'; export {a, b};",
        [
            "1:22 'x' import is duplicated."
        ]
    ],
    [
        'no-duplicate-imports',
        "import {a} from 'x'; export {b} from 'x'; export {a};",
        []
    ],
    [
        'no-duplicate-imports',
        "import a from 'x'; import * as b from 'x'; export {a, b};",
        [
            "1:20 'x' import is duplicated."
        ]
    ],
    [
        'no-duplicate-imports',
        "export * from 'x'; export * from 'x';",
        []
    ],
    [
        'no-duplicate-imports',
        "import 'x'; import 'x';",
        [
            "1:13 'x' import is duplicated."
        ]
    ],
    [
        'no-duplicate-imports',
        "import * as a from 'x';\nimport {b} from 'x';\nexport {a, b};",
        []
    ],
    [
        'no-duplicate-imports',
        "import {b} from 'x';\nimport * as a from 'x';\nexport {a, b};",
        []
    ],
    [
        'no-duplicate-imports',
        "import * as a from 'x';\nimport * as b from 'x';\nexport {a, b};",
        [
            "2:1 'x' import is duplicated."
        ]
    ],
    [
        'no-duplicate-imports',
        "import a from 'x';\nimport * as b from 'x';\nexport {a, b};",
        [
            "2:1 'x' import is duplicated."
        ]
    ],
    [
        'no-duplicate-imports',
        "import a, * as b from 'x';\nimport {c} from 'x';\nexport {a, b, c};",
        []
    ],
    [
        'no-duplicate-imports',
        "import a, {c} from 'x';\nimport * as b from 'x';\nexport {a, b, c};",
        []
    ],
    [
        'no-duplicate-imports',
        "import 'x';\nimport * as b from 'x';\nexport {b};",
        [
            "2:1 'x' import is duplicated."
        ]
    ],
    [
        'no-duplicate-imports',
        "import * as b from 'x';\nimport 'x';\nexport {b};",
        [
            "2:1 'x' import is duplicated."
        ]
    ],
    [
        'no-duplicate-imports',
        "import {a} from 'x';\nimport {b} from 'x';\nexport {a, b};",
        [
            "2:1 'x' import is duplicated."
        ]
    ],
    [
        'no-duplicate-imports',
        "import {a} from 'x';\nimport {b} from ' x ';\nexport {a, b};",
        [
            "2:1 'x' import is duplicated."
        ]
    ],
    [
        'no-duplicate-imports',
        "import {a} from '';\nimport {b} from '';\nexport {a, b};",
        []
    ],
    [
        'no-duplicate-imports',
        "import * as a from 'x';\nimport {b} from 'x';\nimport {c} from 'x';\nexport {a, b, c};",
        [
            "3:1 'x' import is duplicated."
        ]
    ],
    [
        'no-else-return',
        'function f(a) { if (a) { return 1; } else { return 2; } }',
        [
            "1:43 Unnecessary 'else' after 'return'."
        ]
    ],
    [
        'no-else-return',
        'function f(a) { if (a) return 1; else return 2; }',
        [
            "1:39 Unnecessary 'else' after 'return'."
        ]
    ],
    [
        'no-else-return',
        'function f(a) { if (a) { return 1; } else if (a > 1) { return 2; } else { return 3; } }',
        [
            "1:73 Unnecessary 'else' after 'return'."
        ]
    ],
    [
        'no-else-return',
        'function f(a) { if (a) { return 1; } else if (a > 1) { return 2; } }',
        []
    ],
    [
        'no-else-return',
        'function f(a) { if (a) { foo(); } else { return 2; } }',
        []
    ],
    [
        'no-else-return',
        'function f(a) { if (a) { return 1; } else if (a > 1) { foo(); } else { return 3; } }',
        []
    ],
    [
        'no-else-return',
        'function f(a) { if (a) { if (b) { return 1; } else { return 2; } } else { foo(); } }',
        [
            "1:52 Unnecessary 'else' after 'return'.",
            "1:73 Unnecessary 'else' after 'return'."
        ]
    ],
    [
        'no-else-return',
        'function f(a) { if (a) { if (b) { foo(); return 1; } else { bar(); return 2; } } else { foo(); } }',
        [
            "1:59 Unnecessary 'else' after 'return'.",
            "1:87 Unnecessary 'else' after 'return'."
        ]
    ],
    [
        'no-else-return',
        'function f(a) { if (a) { if (b) { return 1; } } else { foo(); } }',
        []
    ],
    [
        'no-else-return',
        'function f(a) { if (a) { if (b) return 1; else { return 2; } } else { foo(); } }',
        [
            "1:48 Unnecessary 'else' after 'return'.",
            "1:69 Unnecessary 'else' after 'return'."
        ]
    ],
    [
        'no-else-return',
        'function f(a) { if (a) { if (b) { return 1; } else { } } else { foo(); } }',
        [
            "1:52 Unnecessary 'else' after 'return'."
        ]
    ],
    [
        'no-else-return',
        'function f(a) { if (a) { return; foo(); } else { bar(); } }',
        [
            "1:48 Unnecessary 'else' after 'return'."
        ]
    ],
    [
        'no-else-return',
        'function f(a) { if (a) { foo(); return; } else bar(); }',
        [
            "1:48 Unnecessary 'else' after 'return'."
        ]
    ],
    [
        'no-else-return',
        'function f(a) { while (a) { if (a) { return 1; } else { break; } } }',
        [
            "1:55 Unnecessary 'else' after 'return'."
        ]
    ],
    [
        'no-else-return',
        'function f(a) { if (b) if (a) { return 1; } else { return 2; } }',
        []
    ],
    [
        'no-else-return',
        'function f(a) { switch (a) { case 1: if (a) { return 1; } else { foo(); } } }',
        [
            "1:64 Unnecessary 'else' after 'return'."
        ]
    ],
    [
        'no-else-return',
        'class A { static { if (a) { foo(); } } }',
        []
    ],
    [
        'no-else-return',
        'function f(a) { if (a) { } else { return 1; } }',
        []
    ],
    [
        'no-else-return',
        'function f(a) { if (a) { throw a; } else { return 1; } }',
        []
    ],
    [
        'no-else-return',
        'function f(a) { if (a) { return 1; } else if (b) { return 2; } else if (c) { return 3; } else { foo(); } }',
        [
            "1:95 Unnecessary 'else' after 'return'."
        ]
    ],
    [
        'no-else-return',
        'function f(a) { if (a) { return 1; } else if (b) { foo(); } }',
        []
    ],
    [
        'no-else-return',
        'if (a) { foo(); } else { bar(); }',
        []
    ],
    [
        'no-else-return',
        'function f(a) { label: if (a) { return 1; } else { return 2; } }',
        []
    ],
    [
        'no-else-return',
        'function f(a) { if (a) { return 1; } else { function g() {} } }',
        [
            "1:43 Unnecessary 'else' after 'return'."
        ]
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres.go();',
        []
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();',
        []
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\n{ using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nfunction f() { { using res = acquire(); res.go(); } }\nf();',
        []
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres = 1;',
        []
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres++;',
        []
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res = 1; }',
        []
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res.go(); }',
        []
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nfor (using res = acquire(); ;) { res.go(); break; }',
        []
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nusing res = obj.res;\nres.go();',
        []
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nusing res = arr[0];\nres.go();',
        []
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { await using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { for (await using res of list) { res.go(); } }',
        []
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nawait using res = acquire();\nres.go();',
        []
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nfor (const item of list) { using res = acquire(item); fns.push(() => res); }',
        []
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { fns.push(() => res); }',
        []
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nlet count = 0;\nfor (const item of list) { using res = acquire(item);' +
            ' fns.push(() => res.go(count)); count += 1; }',
        []
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nusing res = undefined;\nres?.go();',
        []
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nexport function f() { using res = acquire(); ' +
            'return res; }\nres.go();',
        []
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nexport function f(a) { if (a) { return 1; } else { using res = acquir' +
            'e(); return res.go(); } }',
        [
            "2:50 Unnecessary 'else' after 'return'."
        ]
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { return 1; using res = acquire(); }',
        []
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nusing fn = function () {};\nfn();',
        []
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nres.go();\nusing res = acquire();',
        []
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { let res; { using inner = acquire(); res = inner' +
            '.go(); } return res; }',
        []
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nexport class C { static { using res = acquire(); res.go(); } }',
        []
    ],
    [
        'no-else-return',
        '/* global acquire, list, fns, obj, arr */\nexport const f = async () => { await using res = acquire(); return re' +
            's.go(); };',
        []
    ],
    [
        'no-else-return',
        'function next(queue) {\n    if (queue.length > 0) {\n        if (queue.paused) {\n            queue.resume();\n ' +
            '       } else {\n            return queue[0];\n        }\n    } else {\n        return null;\n    }\n    return ' +
            'queue.wait();\n}',
        []
    ],
    [
        'no-empty',
        'if (x) {}',
        [
            '1:8 Empty block statement.'
        ]
    ],
    [
        'no-empty',
        'if (x) { /* empty */ }',
        []
    ],
    [
        'no-empty',
        'try { x(); } catch {}',
        [
            '1:20 Empty block statement.'
        ]
    ],
    [
        'no-empty',
        'switch (x) {}',
        [
            '1:12 Empty switch statement.'
        ]
    ],
    [
        'no-empty',
        'export function f() {}',
        []
    ],
    [
        'no-empty',
        'export const f = () => {};',
        []
    ],
    [
        'no-empty',
        'while (x) {}',
        [
            '1:11 Empty block statement.'
        ]
    ],
    [
        'no-empty',
        'for (;;) {}',
        [
            '1:10 Empty block statement.'
        ]
    ],
    [
        'no-empty',
        '{}',
        [
            '1:1 Empty block statement.'
        ]
    ],
    [
        'no-empty',
        'export class A { m() {} static {} }',
        []
    ],
    [
        'no-empty',
        'try { x(); } catch { /* ok */ }',
        []
    ],
    [
        'no-empty',
        'try { x(); } finally {}',
        [
            '1:22 Empty block statement.'
        ]
    ],
    [
        'no-empty',
        'export class A { static {} }',
        []
    ],
    [
        'no-empty',
        'switch (x) { /* empty */ }',
        []
    ],
    [
        'no-empty',
        'if (x) { } else { }',
        [
            '1:8 Empty block statement.',
            '1:17 Empty block statement.'
        ]
    ],
    [
        'no-empty',
        '// Nothing to do\nif (ready) {\n}',
        [
            '2:12 Empty block statement.'
        ]
    ],
    [
        'no-empty',
        'if (ready) {} // Nothing to do',
        [
            '1:12 Empty block statement.'
        ]
    ],
    [
        'no-empty',
        'switch (kind) {\ncase 1:\n    break;\n}',
        []
    ],
    [
        'no-empty',
        'switch (kind /* note */) {}',
        [
            '1:26 Empty switch statement.'
        ]
    ],
    [
        'no-empty',
        'switch (kind) { /* note */ }',
        []
    ],
    [
        'no-empty',
        'switch ({a: 1}) {}',
        [
            '1:17 Empty switch statement.'
        ]
    ],
    [
        'no-empty',
        'switch (a) { /* { */ }',
        []
    ],
    [
        'no-empty',
        "switch (type) {\n    // case 'a': { foo(); }\n}",
        []
    ],
    [
        'no-empty',
        'switch (a /* { */) /* { */ {}',
        [
            '1:28 Empty switch statement.'
        ]
    ],
    [
        'no-empty-character-class',
        'export const a = /^abc[]/;',
        [
            '1:18 Empty class.'
        ]
    ],
    [
        'no-empty-character-class',
        'export const a = /^abc[^]/;',
        []
    ],
    [
        'no-empty-character-class',
        'export const a = /[\\]]/;',
        []
    ],
    [
        'no-empty-character-class',
        'export const a = /\\[]/;',
        []
    ],
    [
        'no-empty-character-class',
        'export const a = /[a-z][]/u;',
        [
            '1:18 Empty class.'
        ]
    ],
    [
        'no-empty-character-class',
        'export const a = /[[]]/v;',
        [
            '1:18 Empty class.'
        ]
    ],
    [
        'no-empty-character-class',
        'export const a = /a[\\]]/;',
        []
    ],
    [
        'no-empty-character-class',
        'export const a = /[a]|[]/v;',
        [
            '1:18 Empty class.'
        ]
    ],
    [
        'no-empty-character-class',
        'export const a = /[[]][]/v;',
        [
            '1:18 Empty class.',
            '1:18 Empty class.'
        ]
    ],
    [
        'no-empty-character-class',
        'export const a = /[^[]]/v;',
        [
            '1:18 Empty class.'
        ]
    ],
    [
        'no-empty-character-class',
        'export const a = /[[^]]/v;',
        []
    ],
    [
        'no-empty-character-class',
        'export const a = /[[a][]]/v;',
        [
            '1:18 Empty class.'
        ]
    ],
    [
        'no-empty-character-class',
        'export const a = /[a[]]/;',
        []
    ],
    [
        'no-empty-character-class',
        'export const a = /[^]/;',
        []
    ],
    [
        'no-empty-character-class',
        'export const a = /[]]/;',
        [
            '1:18 Empty class.'
        ]
    ],
    [
        'no-empty-character-class',
        'export const a = /[\\q{}]/v;',
        []
    ],
    [
        'no-empty-character-class',
        'export const a = /[]/u;',
        [
            '1:18 Empty class.'
        ]
    ],
    [
        'no-empty-character-class',
        'export const a = /a[]b[]/;',
        [
            '1:18 Empty class.',
            '1:18 Empty class.'
        ]
    ],
    [
        'no-empty-character-class',
        "const pattern = '[]';",
        []
    ],
    [
        'no-empty-character-class',
        'const pattern = /^[[]]/v;',
        [
            '1:17 Empty class.'
        ]
    ],
    [
        'no-empty-character-class',
        'const pattern = /a][]/;',
        [
            '1:17 Empty class.'
        ]
    ],
    [
        'no-empty-pattern',
        'const {} = x;',
        [
            '1:7 Unexpected empty object pattern.'
        ]
    ],
    [
        'no-empty-pattern',
        'const [] = x;',
        [
            '1:7 Unexpected empty array pattern.'
        ]
    ],
    [
        'no-empty-pattern',
        'export function f({}) { return 1; }',
        [
            '1:19 Unexpected empty object pattern.'
        ]
    ],
    [
        'no-empty-pattern',
        'const {a: {}} = x;',
        [
            '1:11 Unexpected empty object pattern.'
        ]
    ],
    [
        'no-empty-pattern',
        'const {a = {}} = x; a;',
        []
    ],
    [
        'no-empty-pattern',
        'const [{}] = x;',
        [
            '1:8 Unexpected empty object pattern.'
        ]
    ],
    [
        'no-empty-static-block',
        'class A { static {} }',
        [
            '1:18 Unexpected empty static block.'
        ]
    ],
    [
        'no-empty-static-block',
        'class A { static { } }',
        [
            '1:18 Unexpected empty static block.'
        ]
    ],
    [
        'no-empty-static-block',
        'class A { static {\n} }',
        [
            '1:18 Unexpected empty static block.'
        ]
    ],
    [
        'no-empty-static-block',
        'class A { static { /* empty */ } }',
        []
    ],
    [
        'no-empty-static-block',
        'class A { static {\n    // empty\n} }',
        []
    ],
    [
        'no-empty-static-block',
        'class A { static { a(); } }',
        []
    ],
    [
        'no-empty-static-block',
        'class A { static /* c */ {} }',
        [
            '1:26 Unexpected empty static block.'
        ]
    ],
    [
        'no-empty-static-block',
        'class A { static /* { */ {} }',
        [
            '1:26 Unexpected empty static block.'
        ]
    ],
    [
        'no-empty-static-block',
        'class A { static // {\n    {} }',
        [
            '2:5 Unexpected empty static block.'
        ]
    ],
    [
        'no-empty-static-block',
        'class A { static /* a */ /* b */ { } }',
        [
            '1:34 Unexpected empty static block.'
        ]
    ],
    [
        'no-empty-static-block',
        'class A { static {;} }',
        []
    ],
    [
        'no-empty-static-block',
        'class A { static x = 1; static {} }',
        [
            '1:32 Unexpected empty static block.'
        ]
    ],
    [
        'no-empty-static-block',
        'class A { static { class B { static {} } } }',
        [
            '1:37 Unexpected empty static block.'
        ]
    ],
    [
        'no-empty-static-block',
        'class A {}',
        []
    ],
    [
        'no-empty-static-block',
        'class A { static\n    {\n    } }',
        [
            '2:5 Unexpected empty static block.'
        ]
    ],
    [
        'no-empty-static-block',
        '// Registry\nclass Registry {\n    static {}\n}',
        [
            '3:12 Unexpected empty static block.'
        ]
    ],
    [
        'no-empty-static-block',
        'class Registry {\n    static {} // Nothing to register\n}',
        [
            '2:12 Unexpected empty static block.'
        ]
    ],
    [
        'no-empty-static-block',
        'class Registry {\n    static { /* Nothing to register */ }\n    clear() {}\n}',
        []
    ],
    [
        'no-empty-static-block',
        'export class A { static /* { */ {} }',
        [
            '1:33 Unexpected empty static block.'
        ]
    ],
    [
        'no-empty-static-block',
        'export class A { static /* { */ { /* c */ } }',
        []
    ],
    [
        'no-eval',
        'eval("x");',
        [
            '1:1 `eval` can be harmful.'
        ]
    ],
    [
        'no-eval',
        'window.eval("x");',
        [
            '1:8 `eval` can be harmful.'
        ]
    ],
    [
        'no-eval',
        'globalThis.eval("x");',
        [
            '1:12 `eval` can be harmful.'
        ]
    ],
    [
        'no-eval',
        '(0, eval)("x");',
        [
            '1:5 `eval` can be harmful.'
        ]
    ],
    [
        'no-eval',
        'export function f(eval) { eval("x"); }',
        [
            "1:19 (parse) Parsing error: Binding 'eval' in strict mode"
        ]
    ],
    [
        'no-eval',
        'this.eval("x");',
        []
    ],
    [
        'no-eval',
        'globalThis["eval"]("x");',
        [
            '1:12 `eval` can be harmful.'
        ]
    ],
    [
        'no-eval',
        'window?.eval("x");',
        [
            '1:9 `eval` can be harmful.'
        ]
    ],
    [
        'no-eval',
        'x.eval("x");',
        []
    ],
    [
        'no-eval',
        'const eval2 = eval; eval2("x");',
        [
            '1:15 `eval` can be harmful.'
        ]
    ],
    [
        'no-eval',
        'export function f() { return this.eval("x"); }',
        []
    ],
    [
        'no-ex-assign',
        'try { x(); } catch (e) { e = 1; }',
        [
            '1:26 Do not assign to the exception parameter.'
        ]
    ],
    [
        'no-ex-assign',
        'try { x(); } catch ({message}) { message = 1; }',
        [
            '1:34 Do not assign to the exception parameter.'
        ]
    ],
    [
        'no-ex-assign',
        'try { x(); } catch (e) { e.a = 1; }',
        []
    ],
    [
        'no-ex-assign',
        'try { x(); } catch (e) { [e] = [1]; }',
        [
            '1:27 Do not assign to the exception parameter.'
        ]
    ],
    [
        'no-ex-assign',
        'try { x(); } catch (e) { ({e} = {}); }',
        [
            '1:28 Do not assign to the exception parameter.'
        ]
    ],
    [
        'no-ex-assign',
        'try { x(); } catch (e) { e++; }',
        [
            '1:26 Do not assign to the exception parameter.'
        ]
    ],
    [
        'no-ex-assign',
        'try { x(); } catch (e) { for (e of x) { x(); } }',
        [
            '1:31 Do not assign to the exception parameter.'
        ]
    ],
    [
        'no-ex-assign',
        'let attempts = 0;\ntry {\n    run();\n} catch (error) {\n    attempts += 1;\n}',
        []
    ],
    [
        'no-ex-assign',
        'try { x(); } catch (e) { var e = 1; }',
        []
    ],
    [
        'no-ex-assign',
        'try { x(); } catch (e) { var e; e = 1; }',
        [
            '1:33 Do not assign to the exception parameter.'
        ]
    ],
    [
        'no-ex-assign',
        'try { x(); } catch ({a, b: [c]}) { a = 1; c++; }',
        [
            '1:36 Do not assign to the exception parameter.',
            '1:43 Do not assign to the exception parameter.'
        ]
    ],
    [
        'no-extend-native',
        'Object.prototype.a = 1;',
        [
            '1:1 Object prototype is read only, properties should not be added.'
        ]
    ],
    [
        'no-extend-native',
        'Array.prototype.a = function() {};',
        [
            '1:1 Array prototype is read only, properties should not be added.'
        ]
    ],
    [
        'no-extend-native',
        'String["prototype"].a = 1;',
        [
            '1:1 String prototype is read only, properties should not be added.'
        ]
    ],
    [
        'no-extend-native',
        'Array.prototype["a"] = 1;',
        [
            '1:1 Array prototype is read only, properties should not be added.'
        ]
    ],
    [
        'no-extend-native',
        'Object.prototype.a.b = 1;',
        []
    ],
    [
        'no-extend-native',
        'Object.prototype = 1;',
        []
    ],
    [
        'no-extend-native',
        'Object.prototype.a += 1;',
        [
            '1:1 Object prototype is read only, properties should not be added.'
        ]
    ],
    [
        'no-extend-native',
        'Object.prototype?.a;',
        []
    ],
    [
        'no-extend-native',
        'Object?.prototype.a;',
        []
    ],
    [
        'no-extend-native',
        '(Object?.prototype).a = 1;',
        [
            '1:1 Object prototype is read only, properties should not be added.'
        ]
    ],
    [
        'no-extend-native',
        'const x = Object.prototype.a;',
        []
    ],
    [
        'no-extend-native',
        'Foo.prototype.a = 1;',
        []
    ],
    [
        'no-extend-native',
        'function f(Object) { Object.prototype.a = 1; }',
        []
    ],
    [
        'no-extend-native',
        "Object.defineProperty(Array.prototype, 'a', {value: 1});",
        [
            '1:1 Array prototype is read only, properties should not be added.'
        ]
    ],
    [
        'no-extend-native',
        'Object.defineProperties(Array.prototype, {a: {value: 1}});',
        [
            '1:1 Array prototype is read only, properties should not be added.'
        ]
    ],
    [
        'no-extend-native',
        "Object?.defineProperty(Array.prototype, 'a', {value: 1});",
        [
            '1:1 Array prototype is read only, properties should not be added.'
        ]
    ],
    [
        'no-extend-native',
        "(Object?.defineProperty)(Array.prototype, 'a', {value: 1});",
        [
            '1:1 Array prototype is read only, properties should not be added.'
        ]
    ],
    [
        'no-extend-native',
        "Object['defineProperty'](Array.prototype, 'a', {value: 1});",
        [
            '1:1 Array prototype is read only, properties should not be added.'
        ]
    ],
    [
        'no-extend-native',
        "Object.defineProperty(x, 'a', Array.prototype);",
        []
    ],
    [
        'no-extend-native',
        "Reflect.defineProperty(Array.prototype, 'a', {value: 1});",
        []
    ],
    [
        'no-extend-native',
        'Object.assign(Array.prototype, {a: 1});',
        []
    ],
    [
        'no-extend-native',
        "foo.defineProperty(Array.prototype, 'a', {value: 1});",
        []
    ],
    [
        'no-extend-native',
        "Object[x](Array.prototype, 'a', {value: 1});",
        []
    ],
    [
        'no-extend-native',
        "(Array?.prototype).a = 1; Object.defineProperty((Array?.prototype), 'a', {});",
        [
            '1:1 Array prototype is read only, properties should not be added.',
            '1:27 Array prototype is read only, properties should not be added.'
        ]
    ],
    [
        'no-extend-native',
        'Promise.prototype.a = 1; Map.prototype.b = 1; Math.prototype.c = 1; JSON.prototype.d = 1; NaN.prototype.e = 1;',
        [
            '1:1 Promise prototype is read only, properties should not be added.',
            '1:26 Map prototype is read only, properties should not be added.',
            '1:47 Math prototype is read only, properties should not be added.',
            '1:69 JSON prototype is read only, properties should not be added.',
            '1:91 NaN prototype is read only, properties should not be added.'
        ]
    ],
    [
        'no-extend-native',
        'Window.prototype.a = 1; HTMLElement.prototype.b = 1; Event.prototype.c = 1;',
        []
    ],
    [
        'no-extend-native',
        'Object.prototype[a] = 1; x[Object.prototype] = 1;',
        [
            '1:1 Object prototype is read only, properties should not be added.'
        ]
    ],
    [
        'no-extend-native',
        'Object[prototype].a = 1;',
        []
    ],
    [
        'no-extend-native',
        'AggregateError.prototype.extra = 1;\nArrayBuffer.prototype.extra = 1;\nAsyncDisposableStack.prototype.extra = 1;' +
            '\nAtomics.prototype.extra = 1;\nBigInt.prototype.extra = 1;\nBigInt64Array.prototype.extra = 1;\nBigUint64Array.' +
            'prototype.extra = 1;\nBoolean.prototype.extra = 1;\nDataView.prototype.extra = 1;\nDate.prototype.extra = 1;\nDi' +
            'sposableStack.prototype.extra = 1;\nError.prototype.extra = 1;\nEvalError.prototype.extra = 1;\nFinalizationRegi' +
            'stry.prototype.extra = 1;\nFloat16Array.prototype.extra = 1;\nFloat32Array.prototype.extra = 1;\nFloat64Array.pr' +
            'ototype.extra = 1;\nFunction.prototype.extra = 1;\nInfinity.prototype.extra = 1;\nInt16Array.prototype.extra = 1' +
            ';\nInt32Array.prototype.extra = 1;\nInt8Array.prototype.extra = 1;\nIntl.prototype.extra = 1;\nIterator.prototyp' +
            'e.extra = 1;\nNumber.prototype.extra = 1;\nProxy.prototype.extra = 1;\nRangeError.prototype.extra = 1;\nReferenc' +
            'eError.prototype.extra = 1;\nReflect.prototype.extra = 1;\nRegExp.prototype.extra = 1;\nSet.prototype.extra = 1;' +
            '\nSharedArrayBuffer.prototype.extra = 1;\nSuppressedError.prototype.extra = 1;\nSymbol.prototype.extra = 1;\nSyn' +
            'taxError.prototype.extra = 1;\nTemporal.prototype.extra = 1;\nTypeError.prototype.extra = 1;\nURIError.prototype' +
            '.extra = 1;\nUint16Array.prototype.extra = 1;\nUint32Array.prototype.extra = 1;\nUint8Array.prototype.extra = 1;' +
            '\nUint8ClampedArray.prototype.extra = 1;\nWeakMap.prototype.extra = 1;\nWeakRef.prototype.extra = 1;\nWeakSet.pr' +
            'ototype.extra = 1;',
        [
            '1:1 AggregateError prototype is read only, properties should not be added.',
            '2:1 ArrayBuffer prototype is read only, properties should not be added.',
            '3:1 AsyncDisposableStack prototype is read only, properties should not be added.',
            '4:1 Atomics prototype is read only, properties should not be added.',
            '5:1 BigInt prototype is read only, properties should not be added.',
            '6:1 BigInt64Array prototype is read only, properties should not be added.',
            '7:1 BigUint64Array prototype is read only, properties should not be added.',
            '8:1 Boolean prototype is read only, properties should not be added.',
            '9:1 DataView prototype is read only, properties should not be added.',
            '10:1 Date prototype is read only, properties should not be added.',
            '11:1 DisposableStack prototype is read only, properties should not be added.',
            '12:1 Error prototype is read only, properties should not be added.',
            '13:1 EvalError prototype is read only, properties should not be added.',
            '14:1 FinalizationRegistry prototype is read only, properties should not be added.',
            '15:1 Float16Array prototype is read only, properties should not be added.',
            '16:1 Float32Array prototype is read only, properties should not be added.',
            '17:1 Float64Array prototype is read only, properties should not be added.',
            '18:1 Function prototype is read only, properties should not be added.',
            '19:1 Infinity prototype is read only, properties should not be added.',
            '20:1 Int16Array prototype is read only, properties should not be added.',
            '21:1 Int32Array prototype is read only, properties should not be added.',
            '22:1 Int8Array prototype is read only, properties should not be added.',
            '23:1 Intl prototype is read only, properties should not be added.',
            '24:1 Iterator prototype is read only, properties should not be added.',
            '25:1 Number prototype is read only, properties should not be added.',
            '26:1 Proxy prototype is read only, properties should not be added.',
            '27:1 RangeError prototype is read only, properties should not be added.',
            '28:1 ReferenceError prototype is read only, properties should not be added.',
            '29:1 Reflect prototype is read only, properties should not be added.',
            '30:1 RegExp prototype is read only, properties should not be added.',
            '31:1 Set prototype is read only, properties should not be added.',
            '32:1 SharedArrayBuffer prototype is read only, properties should not be added.',
            '33:1 SuppressedError prototype is read only, properties should not be added.',
            '34:1 Symbol prototype is read only, properties should not be added.',
            '35:1 SyntaxError prototype is read only, properties should not be added.',
            '36:1 Temporal prototype is read only, properties should not be added.',
            '37:1 TypeError prototype is read only, properties should not be added.',
            '38:1 URIError prototype is read only, properties should not be added.',
            '39:1 Uint16Array prototype is read only, properties should not be added.',
            '40:1 Uint32Array prototype is read only, properties should not be added.',
            '41:1 Uint8Array prototype is read only, properties should not be added.',
            '42:1 Uint8ClampedArray prototype is read only, properties should not be added.',
            '43:1 WeakMap prototype is read only, properties should not be added.',
            '44:1 WeakRef prototype is read only, properties should not be added.',
            '45:1 WeakSet prototype is read only, properties should not be added.'
        ]
    ],
    [
        'no-extend-native',
        'const hasFlat = Array.prototype.flat !== undefined;',
        []
    ],
    [
        'no-extend-native',
        'let slice = null;\nslice = Array.prototype.slice;',
        []
    ],
    [
        'no-extend-native',
        'extend(Array.prototype, mixin);',
        []
    ],
    [
        'no-extra-bind',
        'const f = function() { foo(); }.bind(bar);',
        [
            '1:33 The function binding is unnecessary.'
        ]
    ],
    [
        'no-extra-bind',
        'const f = function() { this.foo(); }.bind(bar);',
        []
    ],
    [
        'no-extra-bind',
        'const f = (function() { foo(); }).bind(bar);',
        [
            '1:35 The function binding is unnecessary.'
        ]
    ],
    [
        'no-extra-bind',
        'const f = function() { foo(); }["bind"](bar);',
        [
            '1:33 The function binding is unnecessary.'
        ]
    ],
    [
        'no-extra-bind',
        'const f = function() { foo(); }?.bind(bar);',
        [
            '1:34 The function binding is unnecessary.'
        ]
    ],
    [
        'no-extra-bind',
        'const f = (function() { foo(); })?.bind(bar);',
        [
            '1:36 The function binding is unnecessary.'
        ]
    ],
    [
        'no-extra-bind',
        'const f = (function() { foo(); }?.bind)(bar);',
        [
            '1:35 The function binding is unnecessary.'
        ]
    ],
    [
        'no-extra-bind',
        'const f = function() { foo(); }.bind(bar, baz);',
        []
    ],
    [
        'no-extra-bind',
        'const f = function() { foo(); }.bind();',
        []
    ],
    [
        'no-extra-bind',
        'const f = function() { foo(); }.bind(...args);',
        []
    ],
    [
        'no-extra-bind',
        'const f = function() { foo(); }.bind;',
        []
    ],
    [
        'no-extra-bind',
        'const f = function() { foo(); }.call(bar);',
        []
    ],
    [
        'no-extra-bind',
        'const f = () => foo().bind(bar);',
        []
    ],
    [
        'no-extra-bind',
        'const f = (() => foo()).bind(bar);',
        [
            '1:25 The function binding is unnecessary.'
        ]
    ],
    [
        'no-extra-bind',
        'const f = (() => this.foo()).bind(bar);',
        [
            '1:30 The function binding is unnecessary.'
        ]
    ],
    [
        'no-extra-bind',
        'const f = function() { return () => this.x; }.bind(bar);',
        []
    ],
    [
        'no-extra-bind',
        'const f = function() { return function() { this.x; }; }.bind(bar);',
        [
            '1:57 The function binding is unnecessary.'
        ]
    ],
    [
        'no-extra-bind',
        'const f = function() { class A { x = this.y; } }.bind(bar);',
        [
            '1:50 The function binding is unnecessary.'
        ]
    ],
    [
        'no-extra-bind',
        'const f = function() { class A { [this.y] = 1; } }.bind(bar);',
        []
    ],
    [
        'no-extra-bind',
        'const f = function() { class A { static { this.y; } } }.bind(bar);',
        [
            '1:57 The function binding is unnecessary.'
        ]
    ],
    [
        'no-extra-bind',
        'const f = function() { class A { [this.y]() {} } }.bind(bar);',
        []
    ],
    [
        'no-extra-bind',
        'const f = function() { class A { [class { [this.z] = 1; }] = 2; } }.bind(bar);',
        []
    ],
    [
        'no-extra-bind',
        'const f = function() { class A { [() => this.z] = 2; } }.bind(bar);',
        []
    ],
    [
        'no-extra-bind',
        'function g() { this.x; }',
        []
    ],
    [
        'no-extra-bind',
        'this.x;',
        []
    ],
    [
        'no-extra-bind',
        'class A { x = this.y; }',
        []
    ],
    [
        'no-extra-bind',
        'const f = function() { foo(); }.bind(bar)();',
        [
            '1:33 The function binding is unnecessary.'
        ]
    ],
    [
        'no-extra-bind',
        'const f = function() { foo(); }.bind(bar).call(baz);',
        [
            '1:33 The function binding is unnecessary.'
        ]
    ],
    [
        'no-extra-bind',
        'const binder = wrap(function () {\n    return 1;\n}.bind);',
        []
    ],
    [
        'no-extra-boolean-cast',
        'if (!!a) {}',
        [
            '1:5 Redundant double negation.'
        ]
    ],
    [
        'no-extra-boolean-cast',
        'if (Boolean(a)) {}',
        [
            '1:5 Redundant Boolean call.'
        ]
    ],
    [
        'no-extra-boolean-cast',
        'while (!!a) {}',
        [
            '1:8 Redundant double negation.'
        ]
    ],
    [
        'no-extra-boolean-cast',
        'do {} while (Boolean(a));',
        [
            '1:14 Redundant Boolean call.'
        ]
    ],
    [
        'no-extra-boolean-cast',
        'for (; !!a;) {}',
        [
            '1:8 Redundant double negation.'
        ]
    ],
    [
        'no-extra-boolean-cast',
        'const x = !!a ? b : c;',
        [
            '1:11 Redundant double negation.'
        ]
    ],
    [
        'no-extra-boolean-cast',
        'const x = !!a;',
        []
    ],
    [
        'no-extra-boolean-cast',
        'const x = Boolean(a);',
        []
    ],
    [
        'no-extra-boolean-cast',
        'const x = !!!a;',
        [
            '1:12 Redundant double negation.'
        ]
    ],
    [
        'no-extra-boolean-cast',
        'const x = !Boolean(a);',
        [
            '1:12 Redundant Boolean call.'
        ]
    ],
    [
        'no-extra-boolean-cast',
        'const x = Boolean(!!a);',
        [
            '1:19 Redundant double negation.'
        ]
    ],
    [
        'no-extra-boolean-cast',
        'const x = new Boolean(!!a);',
        [
            '1:23 Redundant double negation.'
        ]
    ],
    [
        'no-extra-boolean-cast',
        'const x = Boolean(Boolean(a));',
        [
            '1:19 Redundant Boolean call.'
        ]
    ],
    [
        'no-extra-boolean-cast',
        'const x = Boolean(a, !!b);',
        []
    ],
    [
        'no-extra-boolean-cast',
        'const x = foo(!!a);',
        []
    ],
    [
        'no-extra-boolean-cast',
        'const x = a ? !!b : c;',
        []
    ],
    [
        'no-extra-boolean-cast',
        'if (!!a && b) {}',
        []
    ],
    [
        'no-extra-boolean-cast',
        'if (Boolean?.(a)) {}',
        [
            '1:5 Redundant Boolean call.'
        ]
    ],
    [
        'no-extra-boolean-cast',
        'if (!!a?.b) {}',
        [
            '1:5 Redundant double negation.'
        ]
    ],
    [
        'no-extra-boolean-cast',
        'if (!Boolean?.(a)) {}',
        [
            '1:6 Redundant Boolean call.'
        ]
    ],
    [
        'no-extra-boolean-cast',
        'function f(Boolean) { if (Boolean(a)) {} }',
        []
    ],
    [
        'no-extra-boolean-cast',
        'if (window.Boolean(a)) {}',
        []
    ],
    [
        'no-extra-boolean-cast',
        'if (!-a) {}',
        []
    ],
    [
        'no-extra-boolean-cast',
        'if (-!a) {}',
        []
    ],
    [
        'no-extra-boolean-cast',
        'const x = typeof !!a;',
        []
    ],
    [
        'no-extra-boolean-cast',
        'if (new Boolean(a)) {}',
        []
    ],
    [
        'no-extra-boolean-cast',
        'const x = !(!a);',
        []
    ],
    [
        'no-extra-boolean-cast',
        'if (Boolean()) {}',
        [
            '1:5 Redundant Boolean call.'
        ]
    ],
    [
        'no-extra-boolean-cast',
        'switch (true) {\ncase Boolean(first):\n    run();\n    break;\n}',
        []
    ],
    [
        'no-fallthrough',
        'export function f(x) { switch (x) { case 1: x(); case 2: break; default: } }',
        [
            "1:50 Expected a 'break' statement before 'case'."
        ]
    ],
    [
        'no-fallthrough',
        'export function f(x) { switch (x) { case 1: x(); // falls through\ncase 2: break; default: } }',
        []
    ],
    [
        'no-fallthrough',
        'export function f(x) { switch (x) { case 1: case 2: break; default: } }',
        []
    ],
    [
        'no-fallthrough',
        'export function f(x) { switch (x) { case 1: if (x) { return; } default: } }',
        [
            "1:64 Expected a 'break' statement before 'default'."
        ]
    ],
    [
        'no-fallthrough',
        'export function f(x) { switch (x) { case 1: { x(); } default: } }',
        [
            "1:54 Expected a 'break' statement before 'default'."
        ]
    ],
    [
        'no-fallthrough',
        'export function f(x) { switch (x) { case 1: throw x; default: } }',
        []
    ],
    [
        'no-fallthrough',
        'export function f(x) { switch (x) { case 1: x(); /* falls through */ case 2: break; default: } }',
        []
    ],
    [
        'no-fallthrough',
        'export function f(x) { switch (x) { case 1: x(); // fallthrough\ncase 2: break; default: } }',
        []
    ],
    [
        'no-fallthrough',
        'export function f(x) { switch (x) { case 1: x(); // eslint-disable-line\ncase 2: break; default: } }',
        [
            '1:50 (parse) Unused eslint-disable directive (no problems were reported)',
            "2:1 Expected a 'break' statement before 'case'."
        ]
    ],
    [
        'no-fallthrough',
        'export function f(x) { switch (x) { case 1: while (true) { x(); } case 2: break; default: } }',
        []
    ],
    [
        'no-fallthrough',
        'export function f(x) { switch (x) { case 1: x();\n\n// comment\ncase 2: break; default: } }',
        [
            "4:1 Expected a 'break' statement before 'case'."
        ]
    ],
    [
        'no-fallthrough',
        'export function f(x) { switch (x) { case 1: try { return; } finally { x(); } case 2: break; default: } }',
        []
    ],
    [
        'no-fallthrough',
        'export function f(x) { a: switch (x) { case 1: break a; case 2: x(); default: } }',
        [
            "1:70 Expected a 'break' statement before 'default'."
        ]
    ],
    [
        'no-fallthrough',
        'export function f(x) { switch (x) { case 1: if (x) { break; } else { return; } case 2: break; default: } }',
        []
    ],
    [
        'no-fallthrough',
        'switch (x) {\ncase 1:\n\ncase 2:\n    y();\n}',
        [
            "4:1 Expected a 'break' statement before 'case'."
        ]
    ],
    [
        'no-fallthrough',
        'switch (x) {\ncase 1:\n    // comment\ncase 2:\n    y();\n}',
        [
            "4:1 Expected a 'break' statement before 'case'."
        ]
    ],
    [
        'no-fallthrough',
        'switch (x) {\ncase 1:\n    // falls through\ncase 2:\n    y();\n}',
        []
    ],
    [
        'no-fallthrough',
        'switch (x) {\ncase 1:\n    // falls through\n\n    // other comment\ncase 2:\n    y();\n}',
        [
            "6:1 Expected a 'break' statement before 'case'."
        ]
    ],
    [
        'no-fallthrough',
        'switch (x) {\ncase 1:\ncase 2:\n    y();\n}',
        []
    ],
    [
        'no-fallthrough',
        'switch (x) {\ncase 1: {\n    y();\n    // falls through\n}\ncase 2:\n    y();\n}',
        []
    ],
    [
        'no-fallthrough',
        'switch (x) {\ncase 1: {\n    y();\n    // other\n}\ncase 2:\n    y();\n}',
        [
            "6:1 Expected a 'break' statement before 'case'."
        ]
    ],
    [
        'no-fallthrough',
        'switch (x) {\ncase 1: {\n    // falls through\n}\ncase 2:\n    y();\n}',
        []
    ],
    [
        'no-fallthrough',
        'switch (x) {\ncase 1: {\n    y();\n    // falls through\n}\n    z();\ncase 2:\n    y();\n}',
        [
            "7:1 Expected a 'break' statement before 'case'."
        ]
    ],
    [
        'no-fallthrough',
        'switch (x) {\ncase 1:\n    y();\n    /* falls through */\ndefault:\n    y();\n}',
        []
    ],
    [
        'no-fallthrough',
        'switch (x) {\ncase 1:\n    y();\n    // eslint-disable-line -- falls through\ncase 2:\n    y();\n}',
        [
            '4:5 (parse) Unused eslint-disable directive (no problems were reported)',
            "5:1 Expected a 'break' statement before 'case'."
        ]
    ],
    [
        'no-fallthrough',
        'switch (x) {\ncase 1:\n    y();\n    // globals -- falls through\ncase 2:\n    y();\n}',
        [
            "5:1 Expected a 'break' statement before 'case'."
        ]
    ],
    [
        'no-fallthrough',
        'switch (x) {\ncase 1:\n    y();\ndefault:\n    y();\n}',
        [
            "4:1 Expected a 'break' statement before 'default'."
        ]
    ],
    [
        'no-fallthrough',
        'switch (x) {\ncase 1:\n    y();\n    break;\ncase 2:\n\n}',
        []
    ],
    [
        'no-fallthrough',
        'switch (kind) {\ncase 1:\n    if (ready) {\n        start();\n        // falls through\n    }\ncase 2:\n    stop();\n}',
        [
            "7:1 Expected a 'break' statement before 'case'."
        ]
    ],
    [
        'no-fallthrough',
        'switch (kind) {\ncase 1: {\n    start();\n    /* falls through */}\ncase 2:\n    stop();\n}',
        []
    ],
    [
        'no-floating-promise',
        'async function f() {} async function g() { f(); }',
        [
            "1:44 Promise returned by async function 'f' is not handled - missing 'await'?"
        ]
    ],
    [
        'no-floating-promise',
        'async function f() {} function g() { f(); } g();',
        []
    ],
    [
        'no-floating-promise',
        'async function f() {} async function g() { await f(); } g();',
        []
    ],
    [
        'no-floating-promise',
        'async function f() {} if (f()) { x(); }',
        [
            "1:27 Promise returned by async function 'f' is always truthy - missing 'await'?"
        ]
    ],
    [
        'no-floating-promise',
        'async function f() {} if (!f()) { x(); }',
        [
            "1:28 Promise returned by async function 'f' is always truthy - missing 'await'?"
        ]
    ],
    [
        'no-floating-promise',
        '[1].forEach(async (x) => { await x; });',
        [
            "1:23 Async callback passed to 'forEach' - its promises are not awaited."
        ]
    ],
    [
        'no-floating-promise',
        'const f = async () => 1; async function g() { f(); } g();',
        [
            "1:47 Promise returned by async function 'f' is not handled - missing 'await'?"
        ]
    ],
    [
        'no-floating-promise',
        'export class A { async m() {} async n() { this.m(); } }',
        [
            "1:43 Promise returned by async function 'this.m' is not handled - missing 'await'?"
        ]
    ],
    [
        'no-floating-promise',
        'export class A { async m() {} static async n() { this.m(); } }',
        []
    ],
    [
        'no-floating-promise',
        'async function f() {} async function g() { void f(); } g();',
        []
    ],
    [
        'no-floating-promise',
        'async function f() {} export const v = f() ? 1 : 2;',
        [
            "1:40 Promise returned by async function 'f' is always truthy - missing 'await'?"
        ]
    ],
    [
        'no-floating-promise',
        'async function g() { undeclared(); } g();',
        []
    ],
    [
        'no-floating-promise',
        'var f = async () => 1; var f; async function g() { f(); } g();',
        []
    ],
    [
        'no-floating-promise',
        'async function* f() {} async function g() { f(); } g();',
        []
    ],
    [
        'no-floating-promise',
        'const f = 1; async function g() { f(); } g();',
        []
    ],
    [
        'no-floating-promise',
        'const f = () => 1; async function g() { f(); } g();',
        []
    ],
    [
        'no-floating-promise',
        'async function f() {} for (;;) { break; }',
        []
    ],
    [
        'no-floating-promise',
        'let f = async () => 1; f = 1; async function g() { f(); } g();',
        []
    ],
    [
        'no-floating-promise',
        'const [f] = [async () => 1]; async function g() { f(); } g();',
        []
    ],
    [
        'no-floating-promise',
        'export class A { static async m() {} static { if (this.m()) { x(); } } }',
        [
            "1:51 Promise returned by async function 'this.m' is always truthy - missing 'await'?"
        ]
    ],
    [
        'no-floating-promise',
        'export class A { static async m() {} static b = !this.m(); }',
        [
            "1:50 Promise returned by async function 'this.m' is always truthy - missing 'await'?"
        ]
    ],
    [
        'no-floating-promise',
        'export function g() { async function f() {} var f = 1; if (f()) { x(); } }',
        []
    ],
    [
        'no-floating-promise',
        'export async function f(g) { if (g()) { x(); } }',
        []
    ],
    [
        'no-floating-promise',
        'export const g = async function f() { if (f()) { x(); } };',
        []
    ],
    [
        'no-floating-promise',
        'const {f} = async () => 1; if (f()) { x(); }',
        []
    ],
    [
        'no-floating-promise',
        'async function f() {} if (f()()) { x(); }',
        []
    ],
    [
        'no-floating-promise',
        'export class A { async m() {} n(a) { if (a.m()) { x(); } } }',
        []
    ],
    [
        'no-floating-promise',
        'export class A { async [a]() {} n() { if (this[b]()) { x(); } } }',
        []
    ],
    [
        'no-floating-promise',
        'export function f() { if (this.m()) { x(); } }',
        []
    ],
    [
        'no-floating-promise',
        'export class A { m() {} n() { if (this.m()) { x(); } } }',
        []
    ],
    [
        'no-floating-promise',
        'export class A { async *m() {} n() { if (this.m()) { x(); } } }',
        []
    ],
    [
        'no-floating-promise',
        'function isReady() {\n    return true;\n}\nif (isReady()) {\n    start();\n}',
        []
    ],
    [
        'no-floating-promise',
        'const saved = items.map(async (item) => {\n    await save(item);\n});',
        []
    ],
    [
        'no-floating-promise',
        'items.forEach();',
        []
    ],
    [
        'no-floating-promise',
        'items.forEach((item) => {\n    save(item);\n});',
        []
    ],
    [
        'no-floating-promise',
        'async function isDone() {\n    return true;\n}\nwhile (isDone()) {\n    step();\n}\ndo {\n    step();\n} while (' +
            'isDone());\nfor (; isDone();) {\n    step();\n}',
        [
            "4:8 Promise returned by async function 'isDone' is always truthy - missing 'await'?",
            "9:10 Promise returned by async function 'isDone' is always truthy - missing 'await'?",
            "10:8 Promise returned by async function 'isDone' is always truthy - missing 'await'?"
        ]
    ],
    [
        'no-floating-promise',
        'async function a() {}\nexport async function b() { class C { static { a(); } } return C; }',
        []
    ],
    [
        'no-floating-promise',
        'async function a() {}\nexport async function b() { class C { static { (async () => { a(); })(); } } return C; }',
        [
            "2:63 Promise returned by async function 'a' is not handled - missing 'await'?"
        ]
    ],
    [
        'no-func-assign',
        'function f() {} f = 1;',
        [
            "1:17 'f' is a function."
        ]
    ],
    [
        'no-func-assign',
        'function f() { f = 1; }',
        [
            "1:16 'f' is a function."
        ]
    ],
    [
        'no-func-assign',
        'let f = function () {}; f = 1;',
        []
    ],
    [
        'no-func-assign',
        'function f() {} [f] = [1];',
        [
            "1:18 'f' is a function."
        ]
    ],
    [
        'no-func-assign',
        'function f() {} ({f} = {});',
        [
            "1:19 'f' is a function."
        ]
    ],
    [
        'no-func-assign',
        'function f() {} f++;',
        [
            "1:17 'f' is a function."
        ]
    ],
    [
        'no-func-assign',
        'function f() {} for (f of []) { x(); }',
        [
            "1:22 'f' is a function."
        ]
    ],
    [
        'no-func-assign',
        'function f() {} export function g(f) { f = 1; }',
        []
    ],
    [
        'no-func-assign',
        'const run = function start() {\n    start = null;\n};',
        [
            "2:5 'start' is a function."
        ]
    ],
    [
        'no-func-assign',
        'export function g() { function f() {} var f = 1; return f; }',
        []
    ],
    [
        'no-func-assign',
        'export function g() { function f() {} var f; f = 1; return f; }',
        [
            "1:46 'f' is a function."
        ]
    ],
    [
        'no-func-assign',
        'function f() {} [f] = [1]; ({f} = x); f++; for (f of x) { x(); }',
        [
            "1:18 'f' is a function.",
            "1:30 'f' is a function.",
            "1:39 'f' is a function.",
            "1:49 'f' is a function."
        ]
    ],
    [
        'no-func-assign',
        'const run = function start() { start = null; start++; };',
        [
            "1:32 'start' is a function.",
            "1:46 'start' is a function."
        ]
    ],
    [
        'no-func-assign',
        'const run = function start(start) { start = null; };',
        []
    ],
    [
        'no-func-assign',
        'const run = function start() { let start; start = null; };',
        []
    ],
    [
        'no-global-assign',
        'Object = 1;',
        [
            "1:1 Read-only global 'Object' should not be modified."
        ]
    ],
    [
        'no-global-assign',
        'undefined = 1;',
        [
            "1:1 Read-only global 'undefined' should not be modified."
        ]
    ],
    [
        'no-global-assign',
        'window = 1;',
        [
            "1:1 Read-only global 'window' should not be modified."
        ]
    ],
    [
        'no-global-assign',
        'location = 1;',
        []
    ],
    [
        'no-global-assign',
        'onload = 1;',
        []
    ],
    [
        'no-global-assign',
        'let Object; Object = 1;',
        []
    ],
    [
        'no-global-assign',
        '({Math} = x);',
        [
            "1:3 Read-only global 'Math' should not be modified."
        ]
    ],
    [
        'no-global-assign',
        'NaN++;',
        [
            "1:1 Read-only global 'NaN' should not be modified."
        ]
    ],
    [
        'no-global-assign',
        '[Array] = [];',
        [
            "1:2 Read-only global 'Array' should not be modified."
        ]
    ],
    [
        'no-global-assign',
        'for (Map of x) { x(); }',
        [
            "1:6 Read-only global 'Map' should not be modified."
        ]
    ],
    [
        'no-global-assign',
        'for (Set in x) { x(); }',
        [
            "1:6 Read-only global 'Set' should not be modified."
        ]
    ],
    [
        'no-global-assign',
        'globalThis = 1;',
        [
            "1:1 Read-only global 'globalThis' should not be modified."
        ]
    ],
    [
        'no-global-assign',
        'top = 1;',
        [
            "1:1 Read-only global 'top' should not be modified."
        ]
    ],
    [
        'no-global-assign',
        'name = 1;',
        [
            "1:1 Read-only global 'name' should not be modified."
        ]
    ],
    [
        'no-global-assign',
        'toString = 1;',
        [
            "1:1 Read-only global 'toString' should not be modified."
        ]
    ],
    [
        'no-global-assign',
        '/* global foo:readonly */\nfoo = 1;',
        [
            "2:1 Read-only global 'foo' should not be modified."
        ]
    ],
    [
        'no-global-assign',
        '/* global foo:writable */\nfoo = 1;',
        []
    ],
    [
        'no-global-assign',
        '/* global foo:true */\nfoo = 1;',
        []
    ],
    [
        'no-global-assign',
        '/* global foo:false */\nfoo = 1;',
        [
            "2:1 Read-only global 'foo' should not be modified."
        ]
    ],
    [
        'no-global-assign',
        'Object = 1; undefined = 2; [Array] = [1]; window++;',
        [
            "1:1 Read-only global 'Object' should not be modified.",
            "1:13 Read-only global 'undefined' should not be modified.",
            "1:29 Read-only global 'Array' should not be modified.",
            "1:43 Read-only global 'window' should not be modified."
        ]
    ],
    [
        'no-implied-eval',
        'setTimeout("x()", 1);',
        [
            '1:1 Implied eval. Consider passing a function instead of a string.'
        ]
    ],
    [
        'no-implied-eval',
        'window.setInterval(`x()`, 1);',
        [
            '1:1 Implied eval. Consider passing a function instead of a string.'
        ]
    ],
    [
        'no-implied-eval',
        'setTimeout("x" + y, 1);',
        [
            '1:1 Implied eval. Consider passing a function instead of a string.'
        ]
    ],
    [
        'no-implied-eval',
        'setTimeout(x, 1);',
        []
    ],
    [
        'no-implied-eval',
        'setTimeout(() => x(), 1);',
        []
    ],
    [
        'no-implied-eval',
        `setTimeout(\`\${x}\`, 1);`,
        [
            '1:1 Implied eval. Consider passing a function instead of a string.'
        ]
    ],
    [
        'no-implied-eval',
        'window.setTimeout("x", 1);',
        [
            '1:1 Implied eval. Consider passing a function instead of a string.'
        ]
    ],
    [
        'no-implied-eval',
        'globalThis.setTimeout("x");',
        [
            '1:1 Implied eval. Consider passing a function instead of a string.'
        ]
    ],
    [
        'no-implied-eval',
        'self.setInterval("x");',
        [
            '1:1 Implied eval. Consider passing a function instead of a string.'
        ]
    ],
    [
        'no-implied-eval',
        'execScript("x");',
        []
    ],
    [
        'no-implied-eval',
        'setTimeout?.("x");',
        [
            '1:1 Implied eval. Consider passing a function instead of a string.'
        ]
    ],
    [
        'no-implied-eval',
        'x.setTimeout("x");',
        []
    ],
    [
        'no-implied-eval',
        'setTimeout();',
        []
    ],
    [
        'no-implied-eval',
        'const setTimeout = 1; setTimeout("x");',
        []
    ],
    [
        'no-implied-eval',
        'setTimeout(1 + 2);',
        []
    ],
    [
        'no-implied-eval',
        'setTimeout(x + "a" + y);',
        [
            '1:1 Implied eval. Consider passing a function instead of a string.'
        ]
    ],
    [
        'no-implied-eval',
        'setTimeout(+delay);',
        []
    ],
    [
        'no-implied-eval',
        "setTimeout(handler === 'tick', 100);",
        []
    ],
    [
        'no-import-assign',
        "import a from 'x'; a = 1;",
        [
            "1:20 'a' is read-only."
        ]
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; ns.a = 1;",
        [
            "1:26 The members of 'ns' are read-only."
        ]
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; ns.a++;",
        [
            "1:26 The members of 'ns' are read-only."
        ]
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; delete ns.a;",
        [
            "1:26 The members of 'ns' are read-only."
        ]
    ],
    [
        'no-import-assign',
        "import {a} from 'x'; a.b = 1;",
        []
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; ns = 1;",
        [
            "1:26 'ns' is read-only."
        ]
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; ns.a.b = 1;",
        []
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; [ns.a] = [];",
        [
            "1:26 The members of 'ns' are read-only."
        ]
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; ({a: ns.a} = {});",
        [
            "1:27 The members of 'ns' are read-only."
        ]
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; for (ns.a of x) { x(); }",
        [
            "1:26 The members of 'ns' are read-only."
        ]
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; ns[a] += 1;",
        [
            "1:26 The members of 'ns' are read-only."
        ]
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; Object.assign(ns, {});",
        [
            "1:26 The members of 'ns' are read-only."
        ]
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; Object.defineProperty(ns, 'a', {});",
        [
            "1:26 The members of 'ns' are read-only."
        ]
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; Reflect.set(ns, 'a', 1);",
        [
            "1:26 The members of 'ns' are read-only."
        ]
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; Object.freeze(ns);",
        [
            "1:26 The members of 'ns' are read-only."
        ]
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; Object.assign(x, ns);",
        []
    ],
    [
        'no-import-assign',
        "import {a} from 'x'; [a] = [];",
        [
            "1:22 'a' is read-only."
        ]
    ],
    [
        'no-import-assign',
        "import {a} from 'x'; ({a} = {});",
        [
            "1:23 'a' is read-only."
        ]
    ],
    [
        'no-import-assign',
        "import {a} from 'x'; a++;",
        [
            "1:22 'a' is read-only."
        ]
    ],
    [
        'no-import-assign',
        "import {a} from 'x'; for (a in x) { x(); }",
        [
            "1:22 'a' is read-only."
        ]
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; ns?.a();",
        []
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; delete ns?.a;",
        [
            "1:26 The members of 'ns' are read-only."
        ]
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; Object?.assign(ns, {});",
        [
            "1:26 The members of 'ns' are read-only."
        ]
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; [...ns.a] = [];",
        [
            "1:26 The members of 'ns' are read-only."
        ]
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; [ns.a = 1] = [];",
        [
            "1:26 The members of 'ns' are read-only."
        ]
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; ns.a.b();",
        []
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; if (ns.a === 1) { x(); }",
        []
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; x = ns.a;",
        []
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; ({[ns.a]: x} = {});",
        []
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; x = {a: ns.a};",
        []
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; [x = ns.a] = [];",
        []
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; for (ns.a in x) { x(); }",
        [
            "1:26 The members of 'ns' are read-only."
        ]
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; for (x of ns.a) { x(); }",
        []
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; if (!ns.a) { x(); }",
        []
    ],
    [
        'no-import-assign',
        "import * as ns from 'x';\nObject.defineProperties(ns, {});\nObject.setPrototypeOf(ns, null);\nReflect.defineProp" +
            "erty(ns, 'a', {});\nReflect.deleteProperty(ns, 'a');\nReflect.setPrototypeOf(ns, null);",
        [
            "2:1 The members of 'ns' are read-only.",
            "3:1 The members of 'ns' are read-only.",
            "4:1 The members of 'ns' are read-only.",
            "5:1 The members of 'ns' are read-only.",
            "6:1 The members of 'ns' are read-only."
        ]
    ],
    [
        'no-import-assign',
        "import {a} from 'x'; let b = a; b += 1;",
        []
    ],
    [
        'no-import-assign',
        "import * as ns from 'x'; x[ns] = 1;",
        []
    ],
    [
        'no-invalid-regexp',
        "RegExp('[');",
        [
            '1:1 Invalid regular expression: /[/: Unterminated character class.'
        ]
    ],
    [
        'no-invalid-regexp',
        "new RegExp('a', 'z');",
        [
            "1:1 Invalid flags supplied to RegExp constructor 'z'."
        ]
    ],
    [
        'no-invalid-regexp',
        "new RegExp('a', 'g');",
        []
    ],
    [
        'no-invalid-regexp',
        'new RegExp(x);',
        []
    ],
    [
        'no-invalid-regexp',
        "RegExp('(?<a>.)\\\\k<b>');",
        [
            '1:1 Invalid regular expression: /(?<a>.)\\k<b>/: Invalid named capture referenced.'
        ]
    ],
    [
        'no-invalid-regexp',
        "RegExp('a', 'gg');",
        [
            "1:1 Duplicate flags ('g') supplied to RegExp constructor."
        ]
    ],
    [
        'no-invalid-regexp',
        "RegExp('a', 'uv');",
        [
            "1:1 Regex 'u' and 'v' flags cannot be used together."
        ]
    ],
    [
        'no-invalid-regexp',
        "RegExp('(');",
        [
            '1:1 Invalid regular expression: /(/: Unterminated group.'
        ]
    ],
    [
        'no-invalid-regexp',
        "new RegExp('a', x);",
        []
    ],
    [
        'no-invalid-regexp',
        'RegExp(`a`);',
        []
    ],
    [
        'no-invalid-regexp',
        "RegExp('a', `g`);",
        []
    ],
    [
        'no-invalid-regexp',
        "new window.RegExp('(');",
        []
    ],
    [
        'no-invalid-regexp',
        'RegExp();',
        []
    ],
    [
        'no-invalid-regexp',
        'RegExp(1);',
        []
    ],
    [
        'no-invalid-regexp',
        "const RegExp = 1; RegExp('(');",
        []
    ],
    [
        'no-invalid-regexp',
        "RegExp('[', 'v');",
        [
            '1:1 Invalid regular expression: /[/v: Invalid character in character class.'
        ]
    ],
    [
        'no-invalid-regexp',
        "RegExp('a', 'd');",
        []
    ],
    [
        'no-invalid-regexp',
        'RegExp(x, "z");',
        [
            "1:1 Invalid flags supplied to RegExp constructor 'z'."
        ]
    ],
    [
        'no-invalid-regexp',
        'new RegExp(x, "gg");',
        [
            "1:1 Duplicate flags ('g') supplied to RegExp constructor."
        ]
    ],
    [
        'no-invalid-regexp',
        'new RegExp(x, "uv");',
        [
            "1:1 Regex 'u' and 'v' flags cannot be used together."
        ]
    ],
    [
        'no-invalid-regexp',
        'new RegExp(x, "ggx");',
        [
            "1:1 Duplicate flags ('g') supplied to RegExp constructor."
        ]
    ],
    [
        'no-invalid-regexp',
        'new RegExp(x, "gxx");',
        [
            "1:1 Invalid flags supplied to RegExp constructor 'xx'."
        ]
    ],
    [
        'no-invalid-regexp',
        'new RegExp("[", x);',
        [
            '1:1 Invalid regular expression: /[/: Unterminated character class.'
        ]
    ],
    [
        'no-invalid-regexp',
        'new RegExp("(", x);',
        [
            '1:1 Invalid regular expression: /(/: Unterminated group.'
        ]
    ],
    [
        'no-invalid-regexp',
        'new RegExp("\\\\p{L}", x);',
        []
    ],
    [
        'no-invalid-regexp',
        'new RegExp("[a&&b]", x);',
        []
    ],
    [
        'no-invalid-regexp',
        'new RegExp("[", "g");',
        [
            '1:1 Invalid regular expression: /[/: Unterminated character class.'
        ]
    ],
    [
        'no-invalid-regexp',
        'new RegExp("[", "v");',
        [
            '1:1 Invalid regular expression: /[/v: Invalid character in character class.'
        ]
    ],
    [
        'no-invalid-regexp',
        'new RegExp("[a", "v");',
        [
            '1:1 Invalid regular expression: /[a/v: Unterminated character class.'
        ]
    ],
    [
        'no-invalid-regexp',
        'new RegExp("[\\\\d-z]", "v");',
        [
            '1:1 Invalid regular expression: /[\\d-z]/v: Invalid character in character class.'
        ]
    ],
    [
        'no-invalid-regexp',
        'new RegExp("\\\\", "u");',
        [
            '1:1 Invalid regular expression: /\\/u: Invalid escape.'
        ]
    ],
    [
        'no-invalid-regexp',
        'new RegExp("\\\\u{110000}", "u");',
        [
            '1:1 Invalid regular expression: /\\u{110000}/u: Invalid unicode escape.'
        ]
    ],
    [
        'no-invalid-regexp',
        'new RegExp("\\\\c", "u");',
        [
            '1:1 Invalid regular expression: /\\c/u: Invalid escape.'
        ]
    ],
    [
        'no-invalid-regexp',
        'new RegExp("(?=a)*", "u");',
        [
            '1:1 Invalid regular expression: /(?=a)*/u: Nothing to repeat.'
        ]
    ],
    [
        'no-invalid-regexp',
        'new RegExp("a", "dgimsy");',
        []
    ],
    [
        'no-invalid-regexp',
        'new RegExp("a", "");',
        []
    ],
    [
        'no-invalid-regexp',
        'new RegExp("a");',
        []
    ],
    [
        'no-invalid-regexp',
        'new RegExp(1, "z");',
        [
            "1:1 Invalid flags supplied to RegExp constructor 'z'."
        ]
    ],
    [
        'no-invalid-regexp',
        'window.RegExp("[");',
        []
    ],
    [
        'no-invalid-regexp',
        'export function f(RegExp) { return new RegExp("["); }',
        []
    ],
    [
        'no-invalid-regexp',
        'new RegExp("(", 1);',
        [
            '1:1 Invalid regular expression: /(/: Unterminated group.'
        ]
    ],
    [
        'no-invalid-regexp',
        'new RegExp("(-", "v");',
        [
            '1:1 Invalid regular expression: /(-/v: Unterminated group.'
        ]
    ],
    [
        'no-invalid-regexp',
        'new RegExp("\\\\");',
        [
            '1:1 Invalid regular expression: /\\/: \\ at end of pattern.'
        ]
    ],
    [
        'no-invalid-regexp',
        'new RegExp("[\\\\u{1F600}-\\\\u{1F64F}]");',
        [
            '1:1 Invalid regular expression: /[\\u{1F600}-\\u{1F64F}]/: Range out of order in character class.'
        ]
    ],
    [
        'no-invalid-regexp',
        'new RegExp("(", "z");',
        [
            "1:1 Invalid flags supplied to RegExp constructor 'z'."
        ]
    ],
    [
        'no-invalid-regexp',
        'new RegExp("[\\\\u{61}-\\\\u{7a}(]", x);',
        []
    ],
    [
        'no-invalid-regexp',
        'new RegExp("[\\\\p{L}--\\\\p{Lu}]", x);',
        []
    ],
    [
        'no-invalid-sort-comparator',
        'arr.sort((a, b) => a > b);',
        [
            '1:10 Sort comparator returns a boolean - it must return a negative, zero, or positive number.'
        ]
    ],
    [
        'no-invalid-sort-comparator',
        'arr.sort((a, b) => a - b);',
        []
    ],
    [
        'no-invalid-sort-comparator',
        'arr.toSorted((a, b) => { return a < b; });',
        [
            '1:14 Sort comparator returns a boolean - it must return a negative, zero, or positive number.'
        ]
    ],
    [
        'no-invalid-sort-comparator',
        'arr.sort(function (a, b) { if (a) { return 1; } return a < b; });',
        []
    ],
    [
        'no-invalid-sort-comparator',
        'arr.sort((a, b) => a <= b);\narr.toSorted((a, b) => a >= b);',
        [
            '1:10 Sort comparator returns a boolean - it must return a negative, zero, or positive number.',
            '2:14 Sort comparator returns a boolean - it must return a negative, zero, or positive number.'
        ]
    ],
    [
        'no-invalid-sort-comparator',
        'arr.sort((a, b) => { if (!a) { return; } return a < b; });',
        []
    ],
    [
        'no-invalid-sort-comparator',
        'sort((a, b) => a > b);',
        []
    ],
    [
        'no-invalid-sort-comparator',
        'arr.some((a, b) => a > b);',
        []
    ],
    [
        'no-invalid-sort-comparator',
        'arr.sort();',
        []
    ],
    [
        'no-invalid-sort-comparator',
        'arr.sort(compare);',
        []
    ],
    [
        'no-invalid-sort-comparator',
        'arr.sort((a, b) => { compare(a, b); });',
        []
    ],
    [
        'no-invalid-this',
        'this.a = 1;',
        [
            "1:1 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export function f() { return this; }',
        [
            "1:30 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export function F() { return this; }',
        []
    ],
    [
        'no-invalid-this',
        'export const o = {f() { return this; }, g: function () { return this; }};',
        []
    ],
    [
        'no-invalid-this',
        'export class A { f() { return this; } x = this; static { this.y = 1; } }',
        []
    ],
    [
        'no-invalid-this',
        'export const f = () => this;',
        [
            "1:24 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const f = function () { return this; };',
        [
            "1:39 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'x.y = function () { return this; };',
        []
    ],
    [
        'no-invalid-this',
        '[1].map(function () { return this; }, {});',
        []
    ],
    [
        'no-invalid-this',
        '[1].map(function () { return this; });',
        [
            "1:30 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const f = function () { return this; }.bind({});',
        []
    ],
    [
        'no-invalid-this',
        '/** @this {Object} */\nexport function f() { return this; }',
        []
    ],
    [
        'no-invalid-this',
        'export const F = function () { return this; };',
        []
    ],
    [
        'no-invalid-this',
        'x.y = x.y || function () { return this; };',
        []
    ],
    [
        'no-invalid-this',
        'export function f() { return function () { return this; }; }',
        [
            "1:51 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export function f() { return () => this; }',
        [
            "1:36 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export class A { static m() { return this; } }',
        []
    ],
    [
        'no-invalid-this',
        'export class A { static x = this; }',
        []
    ],
    [
        'no-invalid-this',
        'export const o = {get a() { return this; }};',
        []
    ],
    [
        'no-invalid-this',
        'export const o = {a: () => this};',
        [
            "1:28 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export function F() { return () => this; }',
        []
    ],
    [
        'no-invalid-this',
        'x.y = () => this;',
        [
            "1:13 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        '[1].forEach(function () { return this; }, x);',
        []
    ],
    [
        'no-invalid-this',
        'Array.from(x, function () { return this; }, y);',
        []
    ],
    [
        'no-invalid-this',
        'Array.from(x, function () { return this; });',
        [
            "1:36 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'Reflect.apply(function () { return this; }, x, []);',
        []
    ],
    [
        'no-invalid-this',
        'export const f = function () { return this; }.call(x);',
        []
    ],
    [
        'no-invalid-this',
        'export const f = function () { return this; }.apply(x);',
        []
    ],
    [
        'no-invalid-this',
        'x.y = x.y ?? function () { return this; };',
        []
    ],
    [
        'no-invalid-this',
        'X = function () { return this; };',
        []
    ],
    [
        'no-invalid-this',
        'x = function () { return this; };',
        [
            "1:26 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export default function () { return this; }',
        [
            "1:37 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        '/** @this Foo */\nexport default function () { return this; }',
        []
    ],
    [
        'no-invalid-this',
        'export const f = /** @this Foo */ function () { return this; };',
        []
    ],
    [
        'no-invalid-this',
        '[1].every(function () { return this; }, x);',
        []
    ],
    [
        'no-invalid-this',
        'x.forEach(function () { return this; }, x);',
        []
    ],
    [
        'no-invalid-this',
        'export const f = function g() { return this; }.bind(x);',
        []
    ],
    [
        'no-invalid-this',
        'export const f = function F() { return this; };',
        []
    ],
    [
        'no-invalid-this',
        'x.y(function () { return this; });',
        [
            "1:26 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        '(function () { return this; })();',
        [
            "1:23 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'f(function () { return this; }, x);',
        [
            "1:24 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        '[1].map(function () { return this; }.bind(x));',
        []
    ],
    [
        'no-invalid-this',
        'export const f = x ? function () { return this; } : null;',
        [
            "1:43 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export class A { [this.x] = 1; }',
        [
            "1:19 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const a = (function () { return this; }?.bind)(x);',
        []
    ],
    [
        'no-invalid-this',
        'export const a = (function () { return this; }?.bind)();',
        [
            "1:40 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const a = function () { return this; }?.bind(x);',
        []
    ],
    [
        'no-invalid-this',
        'export const a = (function () { return this; })?.call(x);',
        []
    ],
    [
        'no-invalid-this',
        'export const a = x[y](function () { return this; }, z);',
        [
            "1:44 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const a = f()(function () { return this; }, z);',
        [
            "1:43 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const a = x.map(function () { return this; }, z, w);',
        [
            "1:45 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const a = {m: c ? d : function () { return this; }};',
        []
    ],
    [
        'no-invalid-this',
        'export const a = {m: c || function () { return this; }};',
        []
    ],
    [
        'no-invalid-this',
        'export const a = {m: c?.d ?? function () { return this; }};',
        []
    ],
    [
        'no-invalid-this',
        'x.y = (function () { return function () { return this; }; })();',
        []
    ],
    [
        'no-invalid-this',
        'x.y = (() => function () { return this; })();',
        []
    ],
    [
        'no-invalid-this',
        'x.y = (() => { return function () { return this; }; })();',
        []
    ],
    [
        'no-invalid-this',
        'x.y = f(function () { return function () { return this; }; });',
        [
            "1:51 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'x.y = (() => function () { return this; });',
        [
            "1:35 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        '[x.y = function () { return this; }] = a;',
        []
    ],
    [
        'no-invalid-this',
        '[Foo = function () { return this; }] = a;',
        []
    ],
    [
        'no-invalid-this',
        '[foo = function () { return this; }] = a;',
        [
            "1:29 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'Foo = function () { return this; };',
        []
    ],
    [
        'no-invalid-this',
        'Foo = function foo() { return this; };',
        [
            "1:31 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const Foo = function foo() { return this; };',
        [
            "1:44 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const Foo = function () { return this; };',
        []
    ],
    [
        'no-invalid-this',
        'export function \u00c9t() { return this; }',
        []
    ],
    [
        'no-invalid-this',
        'export const a = function () { return this; }.bind(x);',
        []
    ],
    [
        'no-invalid-this',
        'export const a = function () { return this; }.bind(null);',
        [
            "1:39 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const a = function () { return this; }.bind();',
        [
            "1:39 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const a = function () { return this; }?.call(x);',
        []
    ],
    [
        'no-invalid-this',
        'export const a = function () { return this; }.bind;',
        [
            "1:39 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const a = function () { return this; }.foo(x);',
        [
            "1:39 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const a = Reflect.apply(function () { return this; }, x, []);',
        []
    ],
    [
        'no-invalid-this',
        'export const a = Reflect.apply(function () { return this; }, null, []);',
        [
            "1:53 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const a = Reflect.apply(function () { return this; }, x);',
        [
            "1:53 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const a = Array.from(x, function () { return this; }, y);',
        []
    ],
    [
        'no-invalid-this',
        'export const a = Int8Array.from(x, function () { return this; }, y);',
        []
    ],
    [
        'no-invalid-this',
        'export const a = Array.from(x, function () { return this; }, undefined);',
        [
            "1:53 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const a = Array.fromAsync(x, function () { return this; }, y);',
        []
    ],
    [
        'no-invalid-this',
        'export const a = x.forEach(function () { return this; }, y);',
        []
    ],
    [
        'no-invalid-this',
        'export const a = x.findLastIndex(function () { return this; }, y);',
        []
    ],
    [
        'no-invalid-this',
        'export const a = x.forEach(function () { return this; }, void 0);',
        [
            "1:49 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const a = x.forEach(function () { return this; });',
        [
            "1:49 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const a = x.reduce(function () { return this; }, y);',
        [
            "1:48 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const a = f(function () { return this; }, y);',
        [
            "1:41 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        '/** @this Foo */\nexport function f() { return this; }',
        []
    ],
    [
        'no-invalid-this',
        '/**\n * @this Foo\n */\nfunction f() { return this; }\nexport {f};',
        []
    ],
    [
        'no-invalid-this',
        '/** @this Foo */\n\nfunction f() { return this; }\nexport {f};',
        []
    ],
    [
        'no-invalid-this',
        '/* @this Foo */\nfunction f() { return this; }\nexport {f};',
        []
    ],
    [
        'no-invalid-this',
        '/** @this Foo */\nexport const f = function () { return this; };',
        []
    ],
    [
        'no-invalid-this',
        '/** @this Foo */\nexport const f = [function () { return this; }];',
        []
    ],
    [
        'no-invalid-this',
        'foo(/* @this Foo */ function () { return this; });',
        []
    ],
    [
        'no-invalid-this',
        'foo(/** @this Foo */ function () { return this; });',
        []
    ],
    [
        'no-invalid-this',
        'foo(function () { /** @this Foo */ return this; });',
        [
            "1:43 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export class A { static x = this; static { this.y = 1; } }',
        []
    ],
    [
        'no-invalid-this',
        '/** @this {A} */function f() { this.a = 1; }\nf();',
        []
    ],
    [
        'no-invalid-this',
        '/** @this {A} */\n// comment\nfunction f() { this.a = 1; }\nf();',
        []
    ],
    [
        'no-invalid-this',
        'export const a = function () { return this; }.call(0);',
        []
    ],
    [
        'no-invalid-this',
        'export const a = function () { return this; }.call(-1);',
        []
    ],
    [
        'no-invalid-this',
        '/** @this Foo */\n{\n    function f() { return this; }\n}',
        [
            "3:27 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        '/** @this Foo */\nfoo(function () { return this; });',
        [
            "2:26 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        '/** @this Foo */\nnew Foo(function () { return this; });',
        [
            "2:30 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        '/** @this Foo */\nexport function f() {\n    return function () { return this; };\n}',
        [
            "3:33 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        '/** @this Foo */\nfunction f() {\n    return function () { return this; };\n}\nexport {f};',
        [
            "3:33 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        '/** @this Foo */\nexport const a = {\n    b: [function () { return this; }]\n};',
        [
            "3:30 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        '/** @this Foo */\nexport class A {\n    [function () { return this; }]() { return 1; }\n}',
        [
            "3:27 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        '//* @this Foo\nexport function f() { return this; }',
        [
            "2:30 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        '/* @this Foo */\nexport function f() { return this; }',
        [
            "2:30 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        '/** @this Foo */\n\nexport function f() { return this; }',
        [
            "3:30 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        '/** @returns {Foo} */\nexport function f() { return this; }',
        [
            "2:30 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'x.y = f(() => function () { return this; });',
        [
            "1:36 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        '({a} = function () { return this; });',
        [
            "1:29 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const {a} = function () { return this; };',
        [
            "1:41 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const a = x.apply(function () { return this; }, y, []);',
        [
            "1:47 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        "export const a = Reflect.defineProperty(function () { return this; }, 'b', {});",
        [
            "1:62 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const a = Reflect.apply(f, function () { return this; }, []);',
        [
            "1:56 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const a = Observable.from(x, function () { return this; }, y);',
        [
            "1:58 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const a = Array.of(x, function () { return this; }, y);',
        [
            "1:51 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const a = Int8Array.fromAsync(x, function () { return this; }, y);',
        [
            "1:62 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const a = Array.from(x, y, function () { return this; });',
        [
            "1:56 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export const a = x.forEach(y, function () { return this; });',
        [
            "1:52 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export class A { m() { return this.items[0]; } }',
        []
    ],
    [
        'no-invalid-this',
        'export class A { [this.x]() { return 1; } }',
        [
            "1:19 Unexpected 'this'."
        ]
    ],
    [
        'no-invalid-this',
        'export class A { [x] = this.y; }',
        []
    ],
    [
        'no-irregular-whitespace',
        'export const a = 1;\u00a0',
        [
            '1:20 Irregular whitespace not allowed.'
        ]
    ],
    [
        'no-irregular-whitespace',
        'export const a = "\u00a0";',
        []
    ],
    [
        'no-irregular-whitespace',
        'export const a = `\u00a0`;',
        [
            '1:19 Irregular whitespace not allowed.'
        ]
    ],
    [
        'no-irregular-whitespace',
        '// \u2003 comment\nexport const a = 1;',
        [
            '1:4 Irregular whitespace not allowed.'
        ]
    ],
    [
        'no-irregular-whitespace',
        'export const a = /\u3000/;',
        [
            '1:19 Irregular whitespace not allowed.'
        ]
    ],
    [
        'no-irregular-whitespace',
        'export const a = 1;\u000b',
        [
            '1:20 Irregular whitespace not allowed.'
        ]
    ],
    [
        'no-irregular-whitespace',
        'export const a = 1;\u2028',
        [
            '1:20 Irregular whitespace not allowed.'
        ]
    ],
    [
        'no-irregular-whitespace',
        '/* \u3000 */',
        [
            '1:4 Irregular whitespace not allowed.'
        ]
    ],
    [
        'no-irregular-whitespace',
        '// \ufeff',
        [
            '1:4 Irregular whitespace not allowed.'
        ]
    ],
    [
        'no-irregular-whitespace',
        `export const a = \`\${b}\u00a0\`;`,
        [
            '1:23 Irregular whitespace not allowed.'
        ]
    ],
    [
        'no-irregular-whitespace',
        'export const a = 1; //\u00a0\nexport const b = 2;\u00a0',
        [
            '1:23 Irregular whitespace not allowed.',
            '2:20 Irregular whitespace not allowed.'
        ]
    ],
    [
        'no-irregular-whitespace',
        '\ufeffexport const a = 1;',
        []
    ],
    [
        'no-irregular-whitespace',
        '\ufeffexport const a = 1;\u00a0',
        [
            '1:20 Irregular whitespace not allowed.'
        ]
    ],
    [
        'no-irregular-whitespace',
        "export const a =\u00a0'b';",
        [
            '1:17 Irregular whitespace not allowed.'
        ]
    ],
    [
        'no-irregular-whitespace',
        "export const a = 'b'\u00a0;",
        [
            '1:21 Irregular whitespace not allowed.'
        ]
    ],
    [
        'no-labels',
        'label: for (;;) { break label; }',
        [
            '1:1 Unexpected labeled statement.',
            '1:19 Unexpected label in break statement.'
        ]
    ],
    [
        'no-labels',
        'label: for (;;) { continue label; }',
        [
            '1:1 Unexpected labeled statement.',
            '1:19 Unexpected label in continue statement.'
        ]
    ],
    [
        'no-labels',
        'label: while (a) { break; }',
        [
            '1:1 Unexpected labeled statement.'
        ]
    ],
    [
        'no-labels',
        'label: { break label; }',
        [
            '1:1 Unexpected labeled statement.',
            '1:10 Unexpected label in break statement.'
        ]
    ],
    [
        'no-labels',
        'label: switch (a) { case 1: break label; }',
        [
            '1:1 Unexpected labeled statement.',
            '1:29 Unexpected label in break statement.'
        ]
    ],
    [
        'no-labels',
        'for (;;) { break; }',
        []
    ],
    [
        'no-labels',
        'for (;;) { continue; }',
        []
    ],
    [
        'no-labels',
        'switch (a) { case 1: break; }',
        []
    ],
    [
        'no-labels',
        'outer: for (;;) { inner: for (;;) { continue outer; break inner; } }',
        [
            '1:1 Unexpected labeled statement.',
            '1:19 Unexpected labeled statement.',
            '1:37 Unexpected label in continue statement.',
            '1:53 Unexpected label in break statement.'
        ]
    ],
    [
        'no-labels',
        'label: a();',
        [
            '1:1 Unexpected labeled statement.'
        ]
    ],
    [
        'no-labels',
        'a: b: c();',
        [
            '1:1 Unexpected labeled statement.',
            '1:4 Unexpected labeled statement.'
        ]
    ],
    [
        'no-labels',
        'label: { a(); }',
        [
            '1:1 Unexpected labeled statement.'
        ]
    ],
    [
        'no-labels',
        'label: for (;;) { const f = () => { for (;;) { break; } }; }',
        [
            '1:1 Unexpected labeled statement.'
        ]
    ],
    [
        'no-lone-blocks',
        '{}',
        [
            '1:1 Block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        '{ a(); }',
        [
            '1:1 Block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        '{ let a = 1; }',
        []
    ],
    [
        'no-lone-blocks',
        '{ const a = 1; }',
        []
    ],
    [
        'no-lone-blocks',
        '{ var a = 1; }',
        [
            '1:1 Block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        '{ class A {} }',
        []
    ],
    [
        'no-lone-blocks',
        '{ function f() {} }',
        []
    ],
    [
        'no-lone-blocks',
        'if (a) { b(); }',
        []
    ],
    [
        'no-lone-blocks',
        'if (a) { { b(); } }',
        [
            '1:10 Nested block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        'if (a) { { let b = 1; } }',
        [
            '1:10 Nested block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        'if (a) { c(); { b(); } }',
        [
            '1:15 Nested block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        'if (a) { c(); { let b; } }',
        []
    ],
    [
        'no-lone-blocks',
        'function f() { { a(); } }',
        [
            '1:16 Nested block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        'function f() { a(); { b(); } }',
        [
            '1:21 Nested block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        'function f() { { let a; } }',
        [
            '1:16 Nested block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        'function f() { a(); { let b; } }',
        []
    ],
    [
        'no-lone-blocks',
        'class A { static { { a(); } } }',
        [
            '1:20 Nested block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        'class A { static { b(); { a(); } } }',
        [
            '1:25 Nested block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        'class A { static { { let a; } } }',
        [
            '1:20 Nested block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        'class A { static { b(); { let a; } } }',
        []
    ],
    [
        'no-lone-blocks',
        'switch (a) { case 1: { b(); } }',
        []
    ],
    [
        'no-lone-blocks',
        'switch (a) { case 1: { b(); } break; }',
        [
            '1:22 Block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        'switch (a) { case 1: b(); { c(); } }',
        [
            '1:27 Block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        'switch (a) { case 1: { let b; } break; }',
        []
    ],
    [
        'no-lone-blocks',
        'switch (a) { default: {} }',
        []
    ],
    [
        'no-lone-blocks',
        '{ { a(); } }',
        [
            '1:1 Block is redundant.',
            '1:3 Nested block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        '{ { let a; } }',
        [
            '1:1 Block is redundant.',
            '1:3 Nested block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        '{ let a; { b(); } }',
        [
            '1:10 Nested block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        '{ { b(); } let a; }',
        [
            '1:3 Nested block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        '{ a(); { let b; } c(); }',
        [
            '1:1 Block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        'for (;;) { { a(); } }',
        [
            '1:12 Nested block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        'try { a(); } catch { { b(); } }',
        [
            '1:22 Nested block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        '{ var a; let b; }',
        []
    ],
    [
        'no-lone-blocks',
        '{ label: { let a; } }',
        [
            '1:1 Block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        '{ for (let i = 0; ;) {} }',
        [
            '1:1 Block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        '{ function f() { "use strict"; } }',
        []
    ],
    [
        'no-lone-blocks',
        '"use strict";\n{ function f() {} }',
        []
    ],
    [
        'no-lone-blocks',
        'function g() { "use strict"; { function f() {} } }',
        []
    ],
    [
        'no-lone-blocks',
        'function g() { { function f() {} } }',
        [
            '1:16 Nested block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        'class A { m() { { function f() {} } } }',
        [
            '1:17 Nested block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        'const g = () => { "use strict"; { function f() {} } };',
        []
    ],
    [
        'no-lone-blocks',
        'const g = () => { { function f() {} } };',
        [
            '1:19 Nested block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        'const g = () => { a(); { function f() {} } };',
        []
    ],
    [
        'no-lone-blocks',
        'class A extends (() => { { function f() {} } return B; })() {}',
        []
    ],
    [
        'no-lone-blocks',
        'export function g() { if (a) { { function f() {} } } }',
        [
            '1:32 Nested block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres.go();',
        []
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();',
        []
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\n{ using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nfunction f() { { using res = acquire(); res.go(); } }\nf();',
        [
            '2:16 Nested block is redundant.'
        ]
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres = 1;',
        []
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres++;',
        []
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res = 1; }',
        []
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res.go(); }',
        []
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nfor (using res = acquire(); ;) { res.go(); break; }',
        []
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nusing res = obj.res;\nres.go();',
        []
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nusing res = arr[0];\nres.go();',
        []
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { await using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { for (await using res of list) { res.go(); } }',
        []
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nawait using res = acquire();\nres.go();',
        []
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nfor (const item of list) { using res = acquire(item); fns.push(() => res); }',
        []
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { fns.push(() => res); }',
        []
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nlet count = 0;\nfor (const item of list) { using res = acquire(item);' +
            ' fns.push(() => res.go(count)); count += 1; }',
        []
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nusing res = undefined;\nres?.go();',
        []
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nexport function f() { using res = acquire(); ' +
            'return res; }\nres.go();',
        []
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nexport function f(a) { if (a) { return 1; } else { using res = acquir' +
            'e(); return res.go(); } }',
        []
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { return 1; using res = acquire(); }',
        []
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nusing fn = function () {};\nfn();',
        []
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nres.go();\nusing res = acquire();',
        []
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { let res; { using inner = acquire(); res = inner' +
            '.go(); } return res; }',
        []
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nexport class C { static { using res = acquire(); res.go(); } }',
        []
    ],
    [
        'no-lone-blocks',
        '/* global acquire, list, fns, obj, arr */\nexport const f = async () => { await using res = acquire(); return re' +
            's.go(); };',
        []
    ],
    [
        'no-loop-func',
        'for (var i = 0; i < 10; i++) { arr.push(function () { return i; }); }',
        [
            "1:41 Function declared in a loop contains unsafe references to variable(s) 'i'."
        ]
    ],
    [
        'no-loop-func',
        'for (let i = 0; i < 10; i++) { arr.push(() => i); }',
        []
    ],
    [
        'no-loop-func',
        'let x = 0; for (let i = 0; i < 10; i++) { arr.push(() => x); } x = 5;',
        [
            "1:52 Function declared in a loop contains unsafe references to variable(s) 'x'."
        ]
    ],
    [
        'no-loop-func',
        'let x = 0; x = 1; for (let i = 0; i < 10; i++) { arr.push(() => x); }',
        []
    ],
    [
        'no-loop-func',
        'for (let i = 0; i < 10; i++) { let x = i; arr.push(() => x); x++; }',
        []
    ],
    [
        'no-loop-func',
        'const c = 1; while (a) { arr.push(() => c); }',
        []
    ],
    [
        'no-loop-func',
        'var a = 0; while (a < 10) { arr.push(function () { return a; }); a++; }',
        [
            "1:38 Function declared in a loop contains unsafe references to variable(s) 'a'."
        ]
    ],
    [
        'no-loop-func',
        'var a = 0; do { arr.push(function () { return a; }); a++; } while (a < 10);',
        [
            "1:26 Function declared in a loop contains unsafe references to variable(s) 'a'."
        ]
    ],
    [
        'no-loop-func',
        'var a = 0; for (const k in obj) { arr.push(() => a + k); a++; }',
        [
            "1:44 Function declared in a loop contains unsafe references to variable(s) 'a'."
        ]
    ],
    [
        'no-loop-func',
        'var a = 0; for (const k of list) { arr.push(() => a + k); a++; }',
        [
            "1:45 Function declared in a loop contains unsafe references to variable(s) 'a'."
        ]
    ],
    [
        'no-loop-func',
        'for (var i = 0; i < 10; i++) { (function () { return i; })(); }',
        []
    ],
    [
        'no-loop-func',
        'for (var i = 0; i < 10; i++) { (() => i)(); }',
        []
    ],
    [
        'no-loop-func',
        'for (var i = 0; i < 10; i++) { (function f() { return i + f; })(); }',
        [
            "1:33 Function declared in a loop contains unsafe references to variable(s) 'i'."
        ]
    ],
    [
        'no-loop-func',
        'for (var i = 0; i < 10; i++) { (async function () { return i; })(); }',
        [
            "1:33 Function declared in a loop contains unsafe references to variable(s) 'i'."
        ]
    ],
    [
        'no-loop-func',
        'for (var i = 0; i < 10; i++) { (function () { arr.push(() => i); })(); }',
        [
            "1:56 Function declared in a loop contains unsafe references to variable(s) 'i'."
        ]
    ],
    [
        'no-loop-func',
        'for (var i = 0; i < 10; i++) { function g() { return i; } }',
        [
            "1:32 Function declared in a loop contains unsafe references to variable(s) 'i'."
        ]
    ],
    [
        'no-loop-func',
        'for (var i = 0; i < 10; i++) { arr.push(function* () { yield i; }); }',
        [
            "1:41 Function declared in a loop contains unsafe references to variable(s) 'i'."
        ]
    ],
    [
        'no-loop-func',
        'for (var i = (() => 1)(); i < 10; i++) { foo(); }',
        []
    ],
    [
        'no-loop-func',
        'for (var i = 0; i < (() => 10)(); i++) { foo(); }',
        []
    ],
    [
        'no-loop-func',
        'let x = 0; for (const k of (() => list)()) { x++; }',
        []
    ],
    [
        'no-loop-func',
        'for (let i = 0; i < 10; i++) { for (var j = 0; j < 10; j++) { arr.push(() => i + j); } }',
        [
            "1:72 Function declared in a loop contains unsafe references to variable(s) 'j'."
        ]
    ],
    [
        'no-loop-func',
        'var a = 0, b = 0; for (;;) { arr.push(() => a + b + a); a++; b++; }',
        [
            "1:39 Function declared in a loop contains unsafe references to variable(s) 'a', 'b'."
        ]
    ],
    [
        'no-loop-func',
        'let y = 0; for (;;) { arr.push(() => y); } function g() { y = 1; }',
        [
            "1:32 Function declared in a loop contains unsafe references to variable(s) 'y'."
        ]
    ],
    [
        'no-loop-func',
        'for (;;) { arr.push(() => Math.max(1, 2)); }',
        []
    ],
    [
        'no-loop-func',
        'for (;;) { arr.push(() => undefinedVar); }',
        []
    ],
    [
        'no-loop-func',
        'let x; for (;;) { x = 1; arr.push(() => x); }',
        [
            "1:35 Function declared in a loop contains unsafe references to variable(s) 'x'."
        ]
    ],
    [
        'no-loop-func',
        'for (;;) { let x; arr.push(() => x); x = 2; }',
        []
    ],
    [
        'no-loop-func',
        'for (;;) { for (;;) { let x = 0; arr.push(() => x); x = 1; } }',
        []
    ],
    [
        'no-loop-func',
        'let z = 0; for (;;) { for (;;) { arr.push(() => z); } } z = 1;',
        [
            "1:43 Function declared in a loop contains unsafe references to variable(s) 'z'."
        ]
    ],
    [
        'no-loop-func',
        'function outer() { let v = 0; for (;;) { arr.push(() => v); v++; } }',
        [
            "1:51 Function declared in a loop contains unsafe references to variable(s) 'v'."
        ]
    ],
    [
        'no-loop-func',
        'for (var i = 0; i < 1; i++) { class A { m() { return i; } } }',
        [
            "1:42 Function declared in a loop contains unsafe references to variable(s) 'i'."
        ]
    ],
    [
        'no-loop-func',
        'let w = 0; for (;;) { arr.push(() => w); } w = 1; for (;;) { arr.push(() => w); }',
        [
            "1:32 Function declared in a loop contains unsafe references to variable(s) 'w'."
        ]
    ],
    [
        'no-loop-func',
        'for (;;) { const fn = (p) => p + 1; }',
        []
    ],
    [
        'no-loop-func',
        'for (;;) { let q = 0; for (;;) { arr.push(() => q); } q = 1; }',
        [
            "1:43 Function declared in a loop contains unsafe references to variable(s) 'q'."
        ]
    ],
    [
        'no-loop-func',
        'for (var i = 0; i < 1; i++) { arr.push(() => { { use(b); } return a + i; }); var a, b; }',
        [
            "1:40 Function declared in a loop contains unsafe references to variable(s) 'i'."
        ]
    ],
    [
        'no-loop-func',
        'var x = 0; label: for (;;) { arr.push(() => x); x++; }',
        [
            "1:39 Function declared in a loop contains unsafe references to variable(s) 'x'."
        ]
    ],
    [
        'no-loop-func',
        'for (var i in obj) { arr.push(() => i); }',
        [
            "1:31 Function declared in a loop contains unsafe references to variable(s) 'i'."
        ]
    ],
    [
        'no-loop-func',
        'for (var i of list) { arr.push(() => i); }',
        [
            "1:32 Function declared in a loop contains unsafe references to variable(s) 'i'."
        ]
    ],
    [
        'no-loop-func',
        'for (let i of list) { arr.push(() => i); }',
        []
    ],
    [
        'no-loop-func',
        'while (a) { const fn = function named() { return a; }; }',
        []
    ],
    [
        'no-loop-func',
        'for (var i = 0; i < 1; i++) { (function f() { return i; })(); }',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres.go();',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\n{ using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nfunction f() { { using res = acquire(); res.go(); } }\nf();',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres = 1;',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres++;',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res = 1; }',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res.go(); }',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nfor (using res = acquire(); ;) { res.go(); break; }',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nusing res = obj.res;\nres.go();',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nusing res = arr[0];\nres.go();',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { await using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { for (await using res of list) { res.go(); } }',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nawait using res = acquire();\nres.go();',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nfor (const item of list) { using res = acquire(item); fns.push(() => res); }',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { fns.push(() => res); }',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nlet count = 0;\nfor (const item of list) { using res = acquire(item);' +
            ' fns.push(() => res.go(count)); count += 1; }',
        [
            "3:64 Function declared in a loop contains unsafe references to variable(s) 'count'."
        ]
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nusing res = undefined;\nres?.go();',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nexport function f() { using res = acquire(); ' +
            'return res; }\nres.go();',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nexport function f(a) { if (a) { return 1; } else { using res = acquir' +
            'e(); return res.go(); } }',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { return 1; using res = acquire(); }',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nusing fn = function () {};\nfn();',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nres.go();\nusing res = acquire();',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { let res; { using inner = acquire(); res = inner' +
            '.go(); } return res; }',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nexport class C { static { using res = acquire(); res.go(); } }',
        []
    ],
    [
        'no-loop-func',
        '/* global acquire, list, fns, obj, arr */\nexport const f = async () => { await using res = acquire(); return re' +
            's.go(); };',
        []
    ],
    [
        'no-loop-func',
        'for (var i = 0, fn = () => i; i < 10; i++) { fn(); }',
        []
    ],
    [
        'no-loop-func',
        'let x = 0; for (const k of list.filter((item) => item > x)) { x += k; }',
        []
    ],
    [
        'no-loop-func',
        'for (var i = 0; i < 10; i++) { arr.push(function () { return () => i; }); }',
        [
            "1:41 Function declared in a loop contains unsafe references to variable(s) 'i'."
        ]
    ],
    [
        'no-loop-func',
        'for (;;) { arr.push(() => x); } let x = 0; x = 1;',
        [
            "1:21 Function declared in a loop contains unsafe references to variable(s) 'x'."
        ]
    ],
    [
        'no-loop-func',
        'for (const item of list) { var x = item; for (;;) { arr.push(() => x); } }',
        [
            "1:62 Function declared in a loop contains unsafe references to variable(s) 'x'."
        ]
    ],
    [
        'no-loop-func',
        'let x;for (;;) { x = 1; for (;;) { arr.push(() => x); } }',
        [
            "1:45 Function declared in a loop contains unsafe references to variable(s) 'x'."
        ]
    ],
    [
        'no-loop-func',
        'let x = 0; function reset() { x = 0; } for (;;) { arr.push(() => x); }',
        [
            "1:60 Function declared in a loop contains unsafe references to variable(s) 'x'."
        ]
    ],
    [
        'no-loop-func',
        'for (var i = 0; i < 10; i++) { arr.push((function* () { yield i; })()); }',
        [
            "1:42 Function declared in a loop contains unsafe references to variable(s) 'i'."
        ]
    ],
    [
        'no-loss-of-precision',
        'export const a = 10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000001;',
        [
            '1:18 This number literal will lose precision at runtime.'
        ]
    ],
    [
        'no-loss-of-precision',
        'export const a = 9007199254740993;',
        [
            '1:18 This number literal will lose precision at runtime.'
        ]
    ],
    [
        'no-loss-of-precision',
        'export const a = 9007199254740992;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = 5123000000000000000000000000001;',
        [
            '1:18 This number literal will lose precision at runtime.'
        ]
    ],
    [
        'no-loss-of-precision',
        'export const a = 0.1;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = 1.0000000000000001;',
        [
            '1:18 This number literal will lose precision at runtime.'
        ]
    ],
    [
        'no-loss-of-precision',
        'export const a = 0;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = 0.0;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = 0e5;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = 0x20000000000001;',
        [
            '1:18 This number literal will lose precision at runtime.'
        ]
    ],
    [
        'no-loss-of-precision',
        'export const a = 0x1F;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = 0b11111111111111111111111111111111111111111111111111111;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = 0B1;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = 0o377777777777777777777;',
        [
            '1:18 This number literal will lose precision at runtime.'
        ]
    ],
    [
        'no-loss-of-precision',
        'export const a = 0o17;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = 1_000_000;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = 9_007_199_254_740_993;',
        [
            '1:18 This number literal will lose precision at runtime.'
        ]
    ],
    [
        'no-loss-of-precision',
        'export const a = 12300000000000000000000000;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = 1e500;',
        [
            '1:18 This number literal will lose precision at runtime.'
        ]
    ],
    [
        'no-loss-of-precision',
        'export const a = 2e-500;',
        [
            '1:18 This number literal will lose precision at runtime.'
        ]
    ],
    [
        'no-loss-of-precision',
        'export const a = 5.;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = 5.e3;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = .5;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = .000000000000000000000000000000000001;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = 123.456e10;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = 1.23456789012345678e5;',
        [
            '1:18 This number literal will lose precision at runtime.'
        ]
    ],
    [
        'no-loss-of-precision',
        'export const a = 900719925474099.3;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = 1n;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = 0.00001;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = 1.5E-7;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = 100;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = 100000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000;',
        []
    ],
    [
        'no-loss-of-precision',
        "export const a = '9007199254740993';",
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = 0x1fffffffffffff;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = 4.9406564584124654e-324;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = 0.0000;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = 1.50e2;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = 0.25e2;',
        []
    ],
    [
        'no-loss-of-precision',
        'export const a = 2187250724783011924372502227117621365353169430893212436425770606409952999199375923223513177023053824;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /^[\u{1f44d}]$/;',
        [
            "1:21 Unexpected surrogate pair in character class. Use 'u' flag."
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /^[\u{1f44d}]$/u;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /^[\u00c1]$/u;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /^[\u2747\ufe0f]$/u;',
        [
            '1:21 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /^[\u{1f476}\u{1f3fb}]$/u;',
        [
            '1:21 Unexpected modified Emoji in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /^[\u{1f1ef}\u{1f1f5}]$/u;',
        [
            '1:21 Unexpected national flag in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /^[\u{1f468}\u200d\u{1f469}\u200d\u{1f466}]$/u;',
        [
            '1:21 Unexpected joined character sequence in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /^[\\uD83D\\uDC4D]$/;',
        [
            "1:21 Unexpected surrogate pair in character class. Use 'u' flag."
        ]
    ],
    [
        'no-misleading-character-class',
        "export const a = new RegExp('^[\u{1f44d}]$');",
        [
            "1:32 Unexpected surrogate pair in character class. Use 'u' flag."
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\u0300-\\u036f]/;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[a-z]/;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\u{1F44D}]/u;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\u{1F44D}]/;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\x41\\u0301]/u;',
        [
            '1:20 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\uD83D\\uDC4D]/u;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[a\\-b]/;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\d\\u0301]/u;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\]\\u0301]/u;',
        [
            '1:20 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[\\u0041\\u0301]", "u");',
        [
            '1:31 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        "export const a = RegExp('[\u{1f44d}]', 'u');",
        []
    ],
    [
        'no-misleading-character-class',
        "export const a = RegExp('[\u{1f44d}]', x);",
        []
    ],
    [
        'no-misleading-character-class',
        "export const a = RegExp(x, 'u');",
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /\\[\u{1f44d}]/;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[^\u{1f44d}]/;',
        [
            "1:21 Unexpected surrogate pair in character class. Use 'u' flag."
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\u{1f44d}-\u{1f44d}]/u;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\q{\u{1f44d}}]/v;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[[\u{1f44d}]]/v;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /(?<a>[\u{1f44d}])/u;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\n\\u0301]/u;',
        [
            '1:20 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\t]/;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\p{L}\\u0301]/u;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301]" + (1 != 2));',
        [
            '1:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp(("[A\\u0301]" || x) + (0 && x) + (1 ?? x) + (x || 1) + (1 && x));',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\1\\u0301]/;',
        [
            '1:20 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\377\\u0301\\48]/;',
        [
            '1:20 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\\u{1f44d}\\u{1F3FB}]/;',
        [
            "1:20 Unexpected surrogate pair in character class. Use 'u' flag."
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\u0041&&\\u0301]/v;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\u0041--\\u0301]/v;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301]" + (1 + 1n));',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301]" + (null ?? 1) + (x ?? 1));',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301]" + ("a" ? 1 : 2) + (0 ? 1 : 2));',
        [
            '1:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301]" + x.y);',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301");',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301]", "uv");',
        []
    ],
    [
        'no-misleading-character-class',
        'const r = /[A\\u0301]/;\nexport const a = new RegExp(r);',
        [
            '1:13 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301]" + `x`);',
        [
            '1:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[A\u0301]/;',
        [
            '1:20 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[A\u0301][A\u0301]/;',
        [
            '1:20 Unexpected combined character in character class.',
            '1:24 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[A\u0301B\u0301]/;',
        [
            '1:20 Unexpected combined character in character class.',
            '1:22 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\u0041\\u0301]/;',
        [
            '1:20 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\x41\\u0301]/;',
        [
            '1:20 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\cA\\u0301]/;',
        [
            '1:20 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\n\\u0301]/;',
        [
            '1:20 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\0\\u0301]/;',
        [
            '1:20 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\d\\u0301]/;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\u0300-\\u0301]/;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\u0041-\\u0042\\u0301]/;',
        [
            '1:27 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\u0041\\u0301-\\u0302]/;',
        [
            '1:20 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[a\\u0301-]/;',
        [
            '1:20 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\u{1F44D}\\u{1F3FB}]/u;',
        [
            '1:20 Unexpected modified Emoji in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\u{1F3FB}\\u{1F3FB}]/u;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\u{1F1EF}\\u{1F1F5}]/u;',
        [
            '1:20 Unexpected national flag in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\u{1F1EF}\\u{1F1F5}\\u{1F1EF}]/u;',
        [
            '1:20 Unexpected national flag in character class.',
            '1:29 Unexpected national flag in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\uD83D\\uDC4D]/;',
        [
            "1:20 Unexpected surrogate pair in character class. Use 'u' flag."
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\u{D83D}\\u{DC4D}]/u;',
        [
            '1:20 Unexpected surrogate pair in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\u{D83D}\\uDC4D]/u;',
        [
            '1:20 Unexpected surrogate pair in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\u{1F468}\\u200D\\u{1F469}\\u200D\\u{1F466}]/u;',
        [
            '1:20 Unexpected joined character sequence in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\u{1F468}\\u200D\\u{1F469}x\\u{1F468}\\u200D\\u{1F469}]/u;',
        [
            '1:20 Unexpected joined character sequence in character class.',
            '1:45 Unexpected joined character sequence in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\u200D\\u200D\\u200D]/u;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[a\\u200D]/u;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\P{L}\\u0301]/u;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\q{abc}\\u0301]/v;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[[a]\\u0301]/v;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\u0301\\u0301]/;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\]\\u0301]/;',
        [
            '1:20 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /\\[a\\u0301]/;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\x\\u0301]/;',
        [
            '1:20 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\u{41}\\u0301]/;',
        [
            '1:25 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\8\\u0301]/;',
        [
            '1:20 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[\\u0041\\u0301]");',
        [
            '1:31 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301]", "u");',
        [
            '1:31 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\u0301]");',
        [
            '1:31 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[\\x41\\u0301]");',
        [
            '1:31 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[\\u{1F44D}\\u{1F3FB}]", "u");',
        [
            '1:31 Unexpected modified Emoji in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[\\\n\\u0041\\u0301]");',
        [
            '2:1 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp(`[\\u0041\\u0301]`);',
        [
            '1:31 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp(`[A\r\n\\u0301]`);',
        [
            '1:32 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        `export const a = new RegExp(\`[\\u0041\\u0301\${x}]\`);`,
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp(/[A\\u0301]/, "u");',
        [
            '1:31 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp(/[A\\u0301]/);',
        [
            '1:31 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp(/[A\\u0301]/, x);',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp(/[A\\u0301]/, /x/);',
        [
            '1:31 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301]", 1);',
        [
            '1:31 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'const s = "[A\\u0301]";\nexport const a = new RegExp(s);',
        [
            '2:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'let s = "[A\\u0301]";\nexport const a = new RegExp(s);',
        [
            '2:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'let s = "[A\\u0301]";\ns = "";\nexport const a = new RegExp(s);',
        []
    ],
    [
        'no-misleading-character-class',
        'var s = "[A\\u0301]", t = s + "x";\nexport const a = new RegExp("(" + t + ")");',
        [
            '2:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'const {s} = x;\nexport const a = new RegExp(s);',
        []
    ],
    [
        'no-misleading-character-class',
        'export function f(s) { return new RegExp(s); }',
        []
    ],
    [
        'no-misleading-character-class',
        'var s = s + "[A\\u0301]";\nexport const a = new RegExp(s);',
        []
    ],
    [
        'no-misleading-character-class',
        `const s = "A\\u0301";\nexport const a = new RegExp(\`[\${s}]\`);`,
        [
            '2:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        `export const a = new RegExp(\`[\${x}]\`);`,
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp(x ? "[A\\u0301]" : "");',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp(1 ? "[A\\u0301]" : "");',
        [
            '1:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp(x || "[A\\u0301]");',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("" || "[A\\u0301]");',
        [
            '1:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("x" && "[A\\u0301]");',
        [
            '1:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp(null ?? "[A\\u0301]");',
        [
            '1:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp((x, "[A\\u0301]"));',
        [
            '1:30 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp(x = "[A\\u0301]");',
        [
            '1:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp(x += "[A\\u0301]");',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301]" + undefined);',
        [
            '1:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301]" + NaN + Infinity);',
        [
            '1:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301]" + window);',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301]" + void 0 + typeof 1 + -1 + +1 + !1 + ~1);',
        [
            '1:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301]" + -x);',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301]" + (1 - 1) + (2 * 3) + (1 / 2) + (5 % 3) + (2 ** 3));',
        [
            '1:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301]" + (1 === 1) + (1 !== 1) + (1 < 2) + (1 <= 2) + (1 > 2) + (1 >= 2));',
        [
            '1:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301]" + (1 << 2) + (8 >> 1) + (8 >>> 1) + (1 | 2) + (1 ^ 3) + (1 & 3));',
        [
            '1:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301]" + (1 == 1));',
        [
            '1:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301]" + (x in y));',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301]" + 1n);',
        [
            '1:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301]" + -1n);',
        [
            '1:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301]" + +1n);',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301]" + delete x.y);',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301]" + /x/);',
        [
            '1:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        `export const a = new RegExp(\`[A\\u0301]\${1}\`);`,
        [
            '1:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        `export const a = new RegExp(\`[A\\u0301]\${x}\`);`,
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = window.RegExp("[A\\u0301]");',
        [
            '1:34 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = globalThis.RegExp("[A\\u0301]");',
        [
            '1:38 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp();',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = f("[A\\u0301]");',
        []
    ],
    [
        'no-misleading-character-class',
        'export function f(RegExp) { return new RegExp("[A\\u0301]"); }',
        []
    ],
    [
        'no-misleading-character-class',
        'RegExp(1 - 1 ? "" : "[A\\u0301]");\nRegExp(1 == 1 ? "[A\\u0301]" : "");\nRegExp(1 != 1 ? "" : "[A\\u0301]");\nRe' +
            'gExp(1 === 1 ? "[A\\u0301]" : "");\nRegExp(1 !== 1 ? "" : "[A\\u0301]");\nRegExp(1 < 1 ? "" : "[A\\u0301]");\nRe' +
            'gExp(1 <= 1 ? "[A\\u0301]" : "");\nRegExp(1 > 1 ? "" : "[A\\u0301]");\nRegExp(1 >= 1 ? "[A\\u0301]" : "");',
        [
            '1:8 Unexpected combined character in character class.',
            '2:8 Unexpected combined character in character class.',
            '3:8 Unexpected combined character in character class.',
            '4:8 Unexpected combined character in character class.',
            '5:8 Unexpected combined character in character class.',
            '6:8 Unexpected combined character in character class.',
            '7:8 Unexpected combined character in character class.',
            '8:8 Unexpected combined character in character class.',
            '9:8 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp(void 0 ?? "[A\\u0301]");',
        [
            '1:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp(!1 ? "" : "[A\\u0301]");',
        [
            '1:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[A\\u0301]" || "");',
        [
            '1:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[\\uD83D\\uDC4D]", "" && "u");',
        [
            "1:31 Unexpected surrogate pair in character class. Use 'u' flag."
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[\\uD83D\\uDC4D]", "" ?? "u");',
        [
            "1:31 Unexpected surrogate pair in character class. Use 'u' flag."
        ]
    ],
    [
        'no-misleading-character-class',
        'var s = "[A\\u0301]";\nvar s;\nexport const a = new RegExp(s);',
        []
    ],
    [
        'no-misleading-character-class',
        'const {length} = "[A\\u0301]";\nexport const a = new RegExp(length);',
        []
    ],
    [
        'no-misleading-character-class',
        'for (const s of x) { f(new RegExp(s)); }',
        []
    ],
    [
        'no-misleading-character-class',
        'const s = "[A\\u0301]";\nexport const a = new RegExp(s + s);',
        [
            '2:29 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\uffffA\\u0301]/;',
        [
            '1:21 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /^A\\u0301[a-z]/;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\uD83D\\u0301]/u;',
        [
            '1:20 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\u0041\\uDC00\\u0301]/u;',
        [
            '1:26 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\uE000\\uDC00\\u0301]/u;',
        [
            '1:26 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\uD800\\uDC00\\uDBFF\\uDFFF]/u;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\uD83D\\uDC4D\\uD83C\\uDFFB]/u;',
        [
            '1:20 Unexpected modified Emoji in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\p{L}\\u0301]/;',
        [
            '1:24 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\q{a}\\u0301]/;',
        [
            '1:24 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\n\\u0301]{2}/v;',
        [
            '1:20 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\0\\u0301]/u;',
        [
            '1:20 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\01\\u0301]/;',
        [
            '1:20 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[[a]A\\u0301]/v;',
        [
            '1:23 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[A[\\u0301]/;',
        [
            '1:21 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[A[b]\\u0301]/v;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[[A\\u0301]]/v;',
        [
            '1:21 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[[\\u0301]]/v;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[a&&\\u0301]/;',
        [
            '1:22 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[-\\u0301]/;',
        [
            '1:20 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[a-z\\d-\\u0301]/;',
        [
            '1:25 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[a-z-\\u0301]/;',
        [
            '1:23 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[a-][A-\\u0301]/;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\uD800\\uDC00]/;',
        [
            "1:20 Unexpected surrogate pair in character class. Use 'u' flag."
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\uDBFF\\uDFFF]/;',
        [
            "1:20 Unexpected surrogate pair in character class. Use 'u' flag."
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\uD7FF\\uDC00]/;\nexport const b = /[\\uDC00\\uDC00]/;\nexport const c = /[\\uD800\\uDBFF]/;' +
            '\nexport const d = /[\\uD800\\uE000]/;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\uD83D\\u{DC4D}]/u;',
        [
            '1:20 Unexpected surrogate pair in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\u{1F476}\\u{1F3FF}]/u;',
        [
            '1:20 Unexpected modified Emoji in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\u{1F1E6}\\u{1F1FF}]/u;',
        [
            '1:20 Unexpected national flag in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[a\\u{1F1EF}b]/u;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[a\\u200D\\u200Db]/u;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("\\u{1F44D}[A\\u0301]");',
        [
            '1:40 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("\\u{FFFF}[A\\u0301]");',
        [
            '1:39 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp(`\r\n[A\\u0301]`);',
        [
            '2:2 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[A\\u0301]/v;',
        [
            '1:20 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[A\\u0301\\u{1F600}-\\u{1F64F}]/u;',
        [
            '1:20 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[A\\u0301\\u{1F600}-\\u{1F64F}]/v;',
        [
            '1:20 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp(/[\u{1f44d}]/, /u/);',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[a\\u{0000000301}]/u;',
        [
            '1:20 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\p{Script_Extensions=Greek}\\u{1F44D}]/u;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\p{Script_Extensions=Greek}a\\u0301]/u;',
        [
            '1:47 Unexpected combined character in character class.'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\p{Alphabetic}\\u0300-\\u036f]/u;',
        []
    ],
    [
        'no-misleading-character-class',
        'export const a = /[\\p{Script=Greek}\\u0301]/u;',
        []
    ],
    [
        'no-misleading-indentation',
        'if (x)\n    a();\nelse if (y)\n    b();\n    c();',
        [
            "5:5 Statement is indented as part of the 'if' body, but is outside it."
        ]
    ],
    [
        'no-misleading-indentation',
        'if (x)\n    a();\n    b();',
        [
            "3:5 Statement is indented as part of the 'if' body, but is outside it."
        ]
    ],
    [
        'no-misleading-indentation',
        'if (x)\n    a();\nb();',
        []
    ],
    [
        'no-misleading-indentation',
        'if (x) a(); b();',
        []
    ],
    [
        'no-misleading-indentation',
        'for (;;)\n    a();\n    b();',
        [
            "3:5 Statement is indented as part of the 'for' body, but is outside it."
        ]
    ],
    [
        'no-misleading-indentation',
        'if (x) {\n    a();\n}\n    b();',
        []
    ],
    [
        'no-misleading-indentation',
        'if (x)\n    a();\nelse\n    c();\n    d();',
        [
            "5:5 Statement is indented as part of the 'if' body, but is outside it."
        ]
    ],
    [
        'no-misleading-indentation',
        'while (x)\n    a();\n    b();',
        [
            "3:5 Statement is indented as part of the 'while' body, but is outside it."
        ]
    ],
    [
        'no-misleading-indentation',
        'if (x) {\n    a();\n} else\n    b();\n    c();',
        [
            "5:5 Statement is indented as part of the 'if' body, but is outside it."
        ]
    ],
    [
        'no-misleading-indentation',
        'a();\nif (x)\n    b();',
        []
    ],
    [
        'no-misleading-indentation',
        'if (x)\n    {\n        a();\n    }\n    b();',
        []
    ],
    [
        'no-misleading-indentation',
        'if (x) a();\n       b();',
        []
    ],
    [
        'no-misleading-indentation',
        'if (x)\n    a(b,\nc); d();',
        []
    ],
    [
        'no-misleading-indentation',
        'if (x)\na();\nb();',
        []
    ],
    [
        'no-misleading-indentation',
        'while (x)\n    ;\n    a();',
        []
    ],
    [
        'no-misleading-indentation',
        'label:\nfor (;;)\n    foo();\n    bar();',
        [
            "4:5 Statement is indented as part of the 'for' body, but is outside it."
        ]
    ],
    [
        'no-misleading-indentation',
        'for (const a of b)\n    for (const c of d)\n        foo();\n        bar();',
        [
            "4:9 Statement is indented as part of the 'for' body, but is outside it."
        ]
    ],
    [
        'no-misleading-indentation',
        'if (a)\n    if (b)\n        foo();\n    else\n        bar();\n        baz();',
        [
            "6:9 Statement is indented as part of the 'if' body, but is outside it."
        ]
    ],
    [
        'no-misleading-indentation',
        'for (const a of b)\n    for (const c of d)\n        foo();\nbar();',
        []
    ],
    [
        'no-misleading-indentation',
        'for (const a of b)\n    for (const c of d)\n        foo();\n    bar();',
        [
            "4:5 Statement is indented as part of the 'for' body, but is outside it."
        ]
    ],
    [
        'no-multi-assign',
        'a = b = c;',
        [
            '1:5 Unexpected chained assignment.'
        ]
    ],
    [
        'no-multi-assign',
        'a = b = c = d;',
        [
            '1:5 Unexpected chained assignment.',
            '1:9 Unexpected chained assignment.'
        ]
    ],
    [
        'no-multi-assign',
        'a = b;',
        []
    ],
    [
        'no-multi-assign',
        'let a = b = c;',
        [
            '1:9 Unexpected chained assignment.'
        ]
    ],
    [
        'no-multi-assign',
        'const a = (b = c);',
        [
            '1:12 Unexpected chained assignment.'
        ]
    ],
    [
        'no-multi-assign',
        'var a = b, c = d;',
        []
    ],
    [
        'no-multi-assign',
        'a += b = c;',
        [
            '1:6 Unexpected chained assignment.'
        ]
    ],
    [
        'no-multi-assign',
        'a = b += c;',
        [
            '1:5 Unexpected chained assignment.'
        ]
    ],
    [
        'no-multi-assign',
        'class A { x = y = 1; }',
        [
            '1:15 Unexpected chained assignment.'
        ]
    ],
    [
        'no-multi-assign',
        'class A { static x = y = 1; }',
        [
            '1:22 Unexpected chained assignment.'
        ]
    ],
    [
        'no-multi-assign',
        'class A { [a = b] = 1; }',
        []
    ],
    [
        'no-multi-assign',
        'f(a = b);',
        []
    ],
    [
        'no-multi-assign',
        'a = f(b = c);',
        []
    ],
    [
        'no-multi-assign',
        'for (let i = j = 0; ;) {}',
        [
            '1:14 Unexpected chained assignment.'
        ]
    ],
    [
        'no-multi-assign',
        'a.b = c.d = e;',
        [
            '1:7 Unexpected chained assignment.'
        ]
    ],
    [
        'no-multi-assign',
        '[a] = [b] = c;',
        [
            '1:7 Unexpected chained assignment.'
        ]
    ],
    [
        'no-multi-assign',
        'a = (b, c = d);',
        []
    ],
    [
        'no-multi-assign',
        'a ??= b ||= c;',
        [
            '1:7 Unexpected chained assignment.'
        ]
    ],
    [
        'no-multi-assign',
        'const {x} = y = z;',
        [
            '1:13 Unexpected chained assignment.'
        ]
    ],
    [
        'no-multi-assign',
        'for (i = 0; i < n; i++) { f(i); }',
        []
    ],
    [
        'no-multi-assign',
        'f({a: b = c});',
        []
    ],
    [
        'no-multi-assign',
        'a || (b = c);',
        []
    ],
    [
        'no-multi-str',
        "const a = 'line one \\\n line two';",
        [
            '1:11 Multiline support is limited to browsers supporting ES5 only.'
        ]
    ],
    [
        'no-multi-str',
        "const a = 'line one \\n line two';",
        []
    ],
    [
        'no-multi-str',
        "const a = 'abc';",
        []
    ],
    [
        'no-multi-str',
        'const a = `line one\nline two`;',
        []
    ],
    [
        'no-multi-str',
        "const a = 'a\\\r\nb';",
        [
            '1:11 Multiline support is limited to browsers supporting ES5 only.'
        ]
    ],
    [
        'no-multi-str',
        "const a = 'a\\\rb';",
        [
            '1:11 Multiline support is limited to browsers supporting ES5 only.'
        ]
    ],
    [
        'no-multi-str',
        "const a = 'a\u2028b';",
        [
            '1:11 Multiline support is limited to browsers supporting ES5 only.'
        ]
    ],
    [
        'no-multi-str',
        "const a = 'a\u2029b';",
        [
            '1:11 Multiline support is limited to browsers supporting ES5 only.'
        ]
    ],
    [
        'no-multi-str',
        'const a = "a\\\nb";',
        [
            '1:11 Multiline support is limited to browsers supporting ES5 only.'
        ]
    ],
    [
        'no-multi-str',
        'const a = /a\\nb/;',
        []
    ],
    [
        'no-multi-str',
        'const a = 1;',
        []
    ],
    [
        'no-multi-str',
        "f('a\\\nb', 'c\\\nd');",
        [
            '1:3 Multiline support is limited to browsers supporting ES5 only.',
            '2:5 Multiline support is limited to browsers supporting ES5 only.'
        ]
    ],
    [
        'no-multi-str',
        "const a = {'a\\\nb': 1};",
        [
            '1:12 Multiline support is limited to browsers supporting ES5 only.'
        ]
    ],
    [
        'no-new',
        'new Foo();',
        [
            "1:1 Do not use 'new' for side effects."
        ]
    ],
    [
        'no-new',
        'new Foo;',
        [
            "1:1 Do not use 'new' for side effects."
        ]
    ],
    [
        'no-new',
        '(new Foo());',
        [
            "1:1 Do not use 'new' for side effects."
        ]
    ],
    [
        'no-new',
        'const a = new Foo();',
        []
    ],
    [
        'no-new',
        'a = new Foo();',
        []
    ],
    [
        'no-new',
        'new Foo(), b();',
        []
    ],
    [
        'no-new',
        'if (new Foo()) {}',
        []
    ],
    [
        'no-new',
        'f(new Foo());',
        []
    ],
    [
        'no-new',
        'new new Foo()();',
        [
            "1:1 Do not use 'new' for side effects."
        ]
    ],
    [
        'no-new',
        'new Foo().bar();',
        []
    ],
    [
        'no-new',
        'new Foo().bar;',
        []
    ],
    [
        'no-new',
        'function f() { new Foo(); }',
        [
            "1:16 Do not use 'new' for side effects."
        ]
    ],
    [
        'no-new',
        'new (class {})();',
        [
            "1:1 Do not use 'new' for side effects."
        ]
    ],
    [
        'no-new',
        'new Foo()\nnew Bar()',
        [
            "1:1 Do not use 'new' for side effects.",
            "2:1 Do not use 'new' for side effects."
        ]
    ],
    [
        'no-new',
        'void new Foo();',
        []
    ],
    [
        'no-new-func',
        'new Function("x");',
        [
            '1:1 The Function constructor is eval.'
        ]
    ],
    [
        'no-new-func',
        'Function("x");',
        [
            '1:1 The Function constructor is eval.'
        ]
    ],
    [
        'no-new-func',
        'Function.call(null, "x");',
        [
            '1:1 The Function constructor is eval.'
        ]
    ],
    [
        'no-new-func',
        'Function.apply(null, ["x"]);',
        [
            '1:1 The Function constructor is eval.'
        ]
    ],
    [
        'no-new-func',
        'Function.bind(null, "x");',
        [
            '1:1 The Function constructor is eval.'
        ]
    ],
    [
        'no-new-func',
        'new window.Function("x");',
        []
    ],
    [
        'no-new-func',
        'globalThis.Function("x");',
        []
    ],
    [
        'no-new-func',
        'Function?.("x");',
        [
            '1:1 The Function constructor is eval.'
        ]
    ],
    [
        'no-new-func',
        'Function.call?.(null, "x");',
        [
            '1:1 The Function constructor is eval.'
        ]
    ],
    [
        'no-new-func',
        'const Function = 1; new Function("x");',
        []
    ],
    [
        'no-new-func',
        'Function.toString();',
        []
    ],
    [
        'no-new-func',
        'fn.call(null, "x");',
        []
    ],
    [
        'no-new-native-nonconstructor',
        'new Symbol("x");',
        [
            '1:5 `Symbol` cannot be called as a constructor.'
        ]
    ],
    [
        'no-new-native-nonconstructor',
        'new BigInt(1);',
        [
            '1:5 `BigInt` cannot be called as a constructor.'
        ]
    ],
    [
        'no-new-native-nonconstructor',
        'Symbol("x");',
        []
    ],
    [
        'no-new-native-nonconstructor',
        'new window.Symbol("x");',
        []
    ],
    [
        'no-new-native-nonconstructor',
        'const Symbol = 1; new Symbol();',
        []
    ],
    [
        'no-new-native-nonconstructor',
        'new X();',
        []
    ],
    [
        'no-new-wrappers',
        'new String("x");',
        [
            '1:1 Do not use String as a constructor.'
        ]
    ],
    [
        'no-new-wrappers',
        'new Number(1);',
        [
            '1:1 Do not use Number as a constructor.'
        ]
    ],
    [
        'no-new-wrappers',
        'new Boolean(true);',
        [
            '1:1 Do not use Boolean as a constructor.'
        ]
    ],
    [
        'no-new-wrappers',
        'String("x");',
        []
    ],
    [
        'no-new-wrappers',
        'new window.String("x");',
        []
    ],
    [
        'no-new-wrappers',
        'const String = 1; new String("x");',
        []
    ],
    [
        'no-obj-calls',
        'Math();',
        [
            "1:1 'Math' is not a function."
        ]
    ],
    [
        'no-obj-calls',
        'JSON();',
        [
            "1:1 'JSON' is not a function."
        ]
    ],
    [
        'no-obj-calls',
        'new Reflect();',
        [
            "1:1 'Reflect' is not a function."
        ]
    ],
    [
        'no-obj-calls',
        'Atomics();',
        [
            "1:1 'Atomics' is not a function."
        ]
    ],
    [
        'no-obj-calls',
        'Intl();',
        [
            "1:1 'Intl' is not a function."
        ]
    ],
    [
        'no-obj-calls',
        'globalThis.Math();',
        [
            "1:1 'Math' is not a function."
        ]
    ],
    [
        'no-obj-calls',
        'Math.max();',
        []
    ],
    [
        'no-obj-calls',
        'new Math();',
        [
            "1:1 'Math' is not a function."
        ]
    ],
    [
        'no-obj-calls',
        'new JSON();',
        [
            "1:1 'JSON' is not a function."
        ]
    ],
    [
        'no-obj-calls',
        'Reflect();',
        [
            "1:1 'Reflect' is not a function."
        ]
    ],
    [
        'no-obj-calls',
        'window.JSON();',
        [
            "1:1 'JSON' is not a function."
        ]
    ],
    [
        'no-obj-calls',
        'new globalThis.Atomics();',
        [
            "1:1 'Atomics' is not a function."
        ]
    ],
    [
        'no-obj-calls',
        'const Math = 1; Math();',
        []
    ],
    [
        'no-obj-calls',
        'Math?.();',
        [
            "1:1 'Math' is not a function."
        ]
    ],
    [
        'no-obj-calls',
        '(() => 1)();',
        []
    ],
    [
        'no-obj-calls',
        'x.Math();',
        []
    ],
    [
        'no-obj-calls',
        'parseInt("1");',
        []
    ],
    [
        'no-object-constructor',
        'const a = new Object();',
        [
            '1:11 The object literal notation {} is preferable.'
        ]
    ],
    [
        'no-object-constructor',
        'const a = new Object;',
        [
            '1:11 The object literal notation {} is preferable.'
        ]
    ],
    [
        'no-object-constructor',
        'const a = Object();',
        [
            '1:11 The object literal notation {} is preferable.'
        ]
    ],
    [
        'no-object-constructor',
        'const a = new Object(b);',
        []
    ],
    [
        'no-object-constructor',
        'const a = Object(b);',
        []
    ],
    [
        'no-object-constructor',
        'const a = Object(...b);',
        []
    ],
    [
        'no-object-constructor',
        'const a = Object?.();',
        [
            '1:11 The object literal notation {} is preferable.'
        ]
    ],
    [
        'no-object-constructor',
        'const a = window.Object();',
        []
    ],
    [
        'no-object-constructor',
        'const a = Object.create(null);',
        []
    ],
    [
        'no-object-constructor',
        'function f(Object) { return new Object(); }',
        []
    ],
    [
        'no-object-constructor',
        'const Object = class {};\nconst a = new Object();',
        []
    ],
    [
        'no-object-constructor',
        'new Object();',
        [
            '1:1 The object literal notation {} is preferable.'
        ]
    ],
    [
        'no-object-constructor',
        'Object();',
        [
            '1:1 The object literal notation {} is preferable.'
        ]
    ],
    [
        'no-object-constructor',
        'const f = () => new Object();',
        [
            '1:17 The object literal notation {} is preferable.'
        ]
    ],
    [
        'no-object-constructor',
        'const a = new (Object)();',
        [
            '1:11 The object literal notation {} is preferable.'
        ]
    ],
    [
        'no-param-reassign',
        'export function f(a) { a = 1; }',
        [
            "1:24 Assignment to function parameter 'a'."
        ]
    ],
    [
        'no-param-reassign',
        'export function f(a) { a++; }',
        [
            "1:24 Assignment to function parameter 'a'."
        ]
    ],
    [
        'no-param-reassign',
        'export function f(a) { a += 1; }',
        [
            "1:24 Assignment to function parameter 'a'."
        ]
    ],
    [
        'no-param-reassign',
        'export function f(a) { a.b = 1; }',
        []
    ],
    [
        'no-param-reassign',
        'export function f({a}) { a = 1; }',
        [
            "1:26 Assignment to function parameter 'a'."
        ]
    ],
    [
        'no-param-reassign',
        'export function f([a]) { a = 1; }',
        [
            "1:26 Assignment to function parameter 'a'."
        ]
    ],
    [
        'no-param-reassign',
        'export function f(...a) { a = 1; }',
        [
            "1:27 Assignment to function parameter 'a'."
        ]
    ],
    [
        'no-param-reassign',
        'export function f(a = 1) { a = 2; }',
        [
            "1:28 Assignment to function parameter 'a'."
        ]
    ],
    [
        'no-param-reassign',
        'export const f = (a) => { a = 1; };',
        [
            "1:27 Assignment to function parameter 'a'."
        ]
    ],
    [
        'no-param-reassign',
        'export const f = function (a) { a = 1; };',
        [
            "1:33 Assignment to function parameter 'a'."
        ]
    ],
    [
        'no-param-reassign',
        'export function f(a) { [a] = [1]; }',
        [
            "1:25 Assignment to function parameter 'a'."
        ]
    ],
    [
        'no-param-reassign',
        'export function f(a) { ({a} = {}); }',
        [
            "1:26 Assignment to function parameter 'a'."
        ]
    ],
    [
        'no-param-reassign',
        'export function f(a) { for (a in b) {} }',
        [
            "1:29 Assignment to function parameter 'a'."
        ]
    ],
    [
        'no-param-reassign',
        'export function f(a) { for (a of b) {} }',
        [
            "1:29 Assignment to function parameter 'a'."
        ]
    ],
    [
        'no-param-reassign',
        'export function f(a) { var a = 1; return a; }',
        []
    ],
    [
        'no-param-reassign',
        'export function f(a) { let b = a; b = 2; return b; }',
        []
    ],
    [
        'no-param-reassign',
        'export function f(a) { return () => { a = 1; }; }',
        [
            "1:39 Assignment to function parameter 'a'."
        ]
    ],
    [
        'no-param-reassign',
        'export class A { m(a) { a = 1; } }',
        [
            "1:25 Assignment to function parameter 'a'."
        ]
    ],
    [
        'no-param-reassign',
        'export function f(a) { try {} catch (a) { a = 1; } }',
        []
    ],
    [
        'no-param-reassign',
        'export function f(a) { a ??= 1; return a; }',
        [
            "1:24 Assignment to function parameter 'a'."
        ]
    ],
    [
        'no-promise-executor-return',
        'new Promise((resolve) => resolve(1));',
        [
            '1:26 Return values from promise executor functions cannot be read.'
        ]
    ],
    [
        'no-promise-executor-return',
        'new Promise((resolve) => { resolve(1); });',
        []
    ],
    [
        'no-promise-executor-return',
        'new Promise((resolve) => { return resolve(1); });',
        [
            '1:28 Return values from promise executor functions cannot be read.'
        ]
    ],
    [
        'no-promise-executor-return',
        'new Promise(function (resolve) { return 1; });',
        [
            '1:34 Return values from promise executor functions cannot be read.'
        ]
    ],
    [
        'no-promise-executor-return',
        'new Promise(function (resolve) { return; });',
        []
    ],
    [
        'no-promise-executor-return',
        'new Promise((resolve) => void resolve(1));',
        [
            '1:26 Return values from promise executor functions cannot be read.'
        ]
    ],
    [
        'no-promise-executor-return',
        'new Promise(async (resolve) => resolve(1));',
        [
            '1:32 Return values from promise executor functions cannot be read.'
        ]
    ],
    [
        'no-promise-executor-return',
        'new Promise((resolve) => { function g() { return 1; } });',
        []
    ],
    [
        'no-promise-executor-return',
        'new Promise((resolve) => { arr.map((x) => x); });',
        []
    ],
    [
        'no-promise-executor-return',
        'function Promise() {} new Promise((resolve) => resolve(1));',
        []
    ],
    [
        'no-promise-executor-return',
        'new Foo((resolve) => resolve(1));',
        []
    ],
    [
        'no-promise-executor-return',
        'new Promise(executor, (resolve) => resolve(1));',
        []
    ],
    [
        'no-promise-executor-return',
        'Promise((resolve) => resolve(1));',
        []
    ],
    [
        'no-promise-executor-return',
        'new Promise((resolve) => (resolve(1)));',
        [
            '1:27 Return values from promise executor functions cannot be read.'
        ]
    ],
    [
        'no-promise-executor-return',
        'new Promise(function (resolve) { if (a) { return resolve(1); } resolve(2); });',
        [
            '1:43 Return values from promise executor functions cannot be read.'
        ]
    ],
    [
        'no-promise-executor-return',
        'new window.Promise((resolve) => resolve(1));',
        []
    ],
    [
        'no-promise-executor-return',
        'new Promise((resolve) => { class A { m() { return 1; } } });',
        []
    ],
    [
        'no-proto',
        'const a = obj.__proto__;',
        [
            "1:11 The '__proto__' property is deprecated."
        ]
    ],
    [
        'no-proto',
        'const a = obj["__proto__"];',
        [
            "1:11 The '__proto__' property is deprecated."
        ]
    ],
    [
        'no-proto',
        'const a = obj[`__proto__`];',
        [
            "1:11 The '__proto__' property is deprecated."
        ]
    ],
    [
        'no-proto',
        'obj.__proto__ = b;',
        [
            "1:1 The '__proto__' property is deprecated."
        ]
    ],
    [
        'no-proto',
        'const a = obj?.__proto__;',
        [
            "1:11 The '__proto__' property is deprecated."
        ]
    ],
    [
        'no-proto',
        'const a = obj[__proto__];',
        []
    ],
    [
        'no-proto',
        'const a = obj.__proto;',
        []
    ],
    [
        'no-proto',
        'const a = {__proto__: b};',
        []
    ],
    [
        'no-proto',
        'const a = Object.getPrototypeOf(obj);',
        []
    ],
    [
        'no-proto',
        'const a = obj.__proto__.__proto__;',
        [
            "1:11 The '__proto__' property is deprecated.",
            "1:11 The '__proto__' property is deprecated."
        ]
    ],
    [
        'no-proto',
        'class A { #__proto__; m() { return this.#__proto__; } }',
        []
    ],
    [
        'no-prototype-builtins',
        'x.hasOwnProperty("a");',
        [
            "1:3 Do not access Object.prototype method 'hasOwnProperty' from target object."
        ]
    ],
    [
        'no-prototype-builtins',
        'x.isPrototypeOf(y);',
        [
            "1:3 Do not access Object.prototype method 'isPrototypeOf' from target object."
        ]
    ],
    [
        'no-prototype-builtins',
        'x.propertyIsEnumerable("a");',
        [
            "1:3 Do not access Object.prototype method 'propertyIsEnumerable' from target object."
        ]
    ],
    [
        'no-prototype-builtins',
        'Object.prototype.hasOwnProperty.call(x, "a");',
        []
    ],
    [
        'no-prototype-builtins',
        'x?.hasOwnProperty("a");',
        [
            "1:4 Do not access Object.prototype method 'hasOwnProperty' from target object."
        ]
    ],
    [
        'no-prototype-builtins',
        'x["hasOwnProperty"]("a");',
        [
            "1:3 Do not access Object.prototype method 'hasOwnProperty' from target object."
        ]
    ],
    [
        'no-prototype-builtins',
        'x.hasOwnProperty?.("a");',
        [
            "1:3 Do not access Object.prototype method 'hasOwnProperty' from target object."
        ]
    ],
    [
        'no-prototype-builtins',
        'x?.y.hasOwnProperty("a");',
        [
            "1:6 Do not access Object.prototype method 'hasOwnProperty' from target object."
        ]
    ],
    [
        'no-prototype-builtins',
        'x.hasOwnProperty;',
        []
    ],
    [
        'no-prototype-builtins',
        'x[a]("a");',
        []
    ],
    [
        'no-prototype-builtins',
        'hasOwnProperty("a");',
        []
    ],
    [
        'no-redeclare',
        'var a = 1; var a = 2;',
        [
            "1:16 'a' is already defined."
        ]
    ],
    [
        'no-redeclare',
        'function f() {} var f;',
        [
            "1:21 (parse) Parsing error: Identifier 'f' has already been declared"
        ]
    ],
    [
        'no-redeclare',
        'export function f(a) { var a; return a; }',
        [
            "1:28 'a' is already defined."
        ]
    ],
    [
        'no-redeclare',
        'var a; { var a; }',
        [
            "1:14 'a' is already defined."
        ]
    ],
    [
        'no-redeclare',
        'var Object;',
        []
    ],
    [
        'no-redeclare',
        'var top;',
        []
    ],
    [
        'no-redeclare',
        'var a; var a; var a;',
        [
            "1:12 'a' is already defined.",
            "1:19 'a' is already defined."
        ]
    ],
    [
        'no-redeclare',
        'export function f() { var a; var a; }',
        [
            "1:34 'a' is already defined."
        ]
    ],
    [
        'no-redeclare',
        'for (var a;;) { var a; }',
        [
            "1:21 'a' is already defined."
        ]
    ],
    [
        'no-redeclare',
        '/* global Promise */\nexport const a = Promise;',
        [
            "1:11 'Promise' is already defined as a built-in global variable."
        ]
    ],
    [
        'no-redeclare',
        '/* globals self, window */\nexport const a = [self, window];',
        [
            "1:12 'self' is already defined as a built-in global variable.",
            "1:18 'window' is already defined as a built-in global variable."
        ]
    ],
    [
        'no-redeclare',
        '/*global foo, foo*/\nexport const a = foo;',
        []
    ],
    [
        'no-redeclare',
        '/* global foo */\n/* global foo:writable */\nexport const a = foo;',
        [
            "2:11 'foo' is already defined."
        ]
    ],
    [
        'no-redeclare',
        '/* global foo */ /* global bar, foo */\nexport const a = [foo, bar];',
        [
            "1:33 'foo' is already defined."
        ]
    ],
    [
        'no-redeclare',
        '/* global Promise:off */\nexport const a = 1;',
        []
    ],
    [
        'no-redeclare',
        '/* global URL -- description */\nexport const a = URL;',
        [
            "1:11 'URL' is already defined as a built-in global variable."
        ]
    ],
    [
        'no-redeclare',
        '/* global foo */\nvar foo = 1;\nexport {foo};',
        []
    ],
    [
        'no-redeclare',
        '// global Promise\nexport const a = Promise;',
        []
    ],
    [
        'no-redeclare',
        '/* globalfoo */\nexport const a = 1;',
        []
    ],
    [
        'no-redeclare',
        'export function g() { function f() {} var f = 1; return f; }',
        [
            "1:43 'f' is already defined."
        ]
    ],
    [
        'no-regex-spaces',
        'const re = /a  b/;',
        [
            '1:12 Spaces are hard to count. Use {2}.'
        ]
    ],
    [
        'no-regex-spaces',
        'const re = /a   b/;',
        [
            '1:12 Spaces are hard to count. Use {3}.'
        ]
    ],
    [
        'no-regex-spaces',
        'const re = /a b/;',
        []
    ],
    [
        'no-regex-spaces',
        'const re = /a  +/;',
        []
    ],
    [
        'no-regex-spaces',
        'const re = /a   +/;',
        [
            '1:12 Spaces are hard to count. Use {2}.'
        ]
    ],
    [
        'no-regex-spaces',
        'const re = /a  */;',
        []
    ],
    [
        'no-regex-spaces',
        'const re = /a  {2}/;',
        []
    ],
    [
        'no-regex-spaces',
        'const re = /a  ?/;',
        []
    ],
    [
        'no-regex-spaces',
        'const re = /a  $/;',
        [
            '1:12 Spaces are hard to count. Use {2}.'
        ]
    ],
    [
        'no-regex-spaces',
        'const re = /a  /;',
        [
            '1:12 Spaces are hard to count. Use {2}.'
        ]
    ],
    [
        'no-regex-spaces',
        'const re = /[a  b]/;',
        []
    ],
    [
        'no-regex-spaces',
        'const re = /[  ]  a/;',
        [
            '1:12 Spaces are hard to count. Use {2}.'
        ]
    ],
    [
        'no-regex-spaces',
        'const re = /[ ]  [  ]/;',
        [
            '1:12 Spaces are hard to count. Use {2}.'
        ]
    ],
    [
        'no-regex-spaces',
        'const re = /a  b   c/;',
        [
            '1:12 Spaces are hard to count. Use {2}.'
        ]
    ],
    [
        'no-regex-spaces',
        'const re = /\\  a/;',
        [
            '1:12 Spaces are hard to count. Use {2}.'
        ]
    ],
    [
        'no-regex-spaces',
        'const re = /[[  ]a]  /v;',
        [
            '1:12 Spaces are hard to count. Use {2}.'
        ]
    ],
    [
        'no-regex-spaces',
        'const re = /[\\q{a  b}]/v;',
        []
    ],
    [
        'no-regex-spaces',
        'const re = /[\\q{a  b}&&\\q{a  b}]/v;',
        [
            '1:12 Spaces are hard to count. Use {2}.'
        ]
    ],
    [
        'no-regex-spaces',
        'const re = /[[a  b]--[b]]/v;',
        []
    ],
    [
        'no-regex-spaces',
        'const re = new RegExp("a  b");',
        [
            '1:12 Spaces are hard to count. Use {2}.'
        ]
    ],
    [
        'no-regex-spaces',
        'const re = RegExp("a   b", "g");',
        [
            '1:12 Spaces are hard to count. Use {3}.'
        ]
    ],
    [
        'no-regex-spaces',
        'const re = new RegExp("a  b", flags);',
        []
    ],
    [
        'no-regex-spaces',
        'const re = new RegExp("[  ]");',
        []
    ],
    [
        'no-regex-spaces',
        'const re = new RegExp("a\\x20\\x20b");',
        []
    ],
    [
        'no-regex-spaces',
        'const re = new RegExp("a \\x20b");',
        []
    ],
    [
        'no-regex-spaces',
        'const re = new RegExp("a  (");',
        []
    ],
    [
        'no-regex-spaces',
        'const RegExp = Foo; const re = new RegExp("a  b");',
        []
    ],
    [
        'no-regex-spaces',
        'function f(RegExp) { return new RegExp("a  b"); }',
        []
    ],
    [
        'no-regex-spaces',
        'const re = new RegExp(`a  b`);',
        []
    ],
    [
        'no-regex-spaces',
        'const re = new window.RegExp("a  b");',
        []
    ],
    [
        'no-regex-spaces',
        'const re = /(?<a>  )/u;',
        [
            '1:12 Spaces are hard to count. Use {2}.'
        ]
    ],
    [
        'no-regex-spaces',
        'const re = new RegExp();',
        []
    ],
    [
        'no-regex-spaces',
        'const re = new RegExp(/a  b/);',
        [
            '1:23 Spaces are hard to count. Use {2}.'
        ]
    ],
    [
        'no-regex-spaces',
        'const re = new RegExp("a  b", 0);',
        []
    ],
    [
        'no-regex-spaces',
        'const re = new RegExp("[[a-z]  ]", "v");',
        []
    ],
    [
        'no-regex-spaces',
        'const re = /[[a-z]  ]/;',
        [
            '1:12 Spaces are hard to count. Use {2}.'
        ]
    ],
    [
        'no-regex-spaces',
        'const re = /[a&&b  ]/;',
        []
    ],
    [
        'no-regex-spaces',
        'const re = new RegExp("  ");',
        [
            '1:12 Spaces are hard to count. Use {2}.'
        ]
    ],
    [
        'no-regex-spaces',
        'const re = /[\\q{a  b}--\\q{b}]/v;',
        [
            '1:12 Spaces are hard to count. Use {2}.'
        ]
    ],
    [
        'no-return-assign',
        'export function f(a) { return a = 1; }',
        [
            '1:24 Return statement should not contain assignment.'
        ]
    ],
    [
        'no-return-assign',
        'export function f(a) { return (a = 1); }',
        []
    ],
    [
        'no-return-assign',
        'export const f = (a) => a = 1;',
        [
            '1:18 Arrow function should not return assignment.'
        ]
    ],
    [
        'no-return-assign',
        'export const f = (a) => (a = 1);',
        []
    ],
    [
        'no-return-assign',
        'export function f(a) { return a === 1; }',
        []
    ],
    [
        'no-return-assign',
        'export function f(a) { return a += 1; }',
        [
            '1:24 Return statement should not contain assignment.'
        ]
    ],
    [
        'no-return-assign',
        'export function f(a) { return x(a = 1); }',
        []
    ],
    [
        'no-return-assign',
        'export function f(a) { return (a = 1, 2); }',
        [
            '1:24 Return statement should not contain assignment.'
        ]
    ],
    [
        'no-return-assign',
        'export function f(a) { return a ? a = 1 : 2; }',
        [
            '1:24 Return statement should not contain assignment.'
        ]
    ],
    [
        'no-return-assign',
        'export const f = (a) => a += 1;',
        [
            '1:18 Arrow function should not return assignment.'
        ]
    ],
    [
        'no-return-assign',
        'export const f = (a) => { a = 1; };',
        []
    ],
    [
        'no-return-assign',
        'export function f(a) { return; }',
        []
    ],
    [
        'no-return-assign',
        'var a = b = 1;',
        []
    ],
    [
        'no-return-assign',
        'export default a = 1;',
        []
    ],
    [
        'no-return-assign',
        'export class A { x = a = 1; }',
        []
    ],
    [
        'no-return-assign',
        'export const f = () => { var c = a = 1; return c; };',
        []
    ],
    [
        'no-return-assign',
        'export function f(a) { return g( a = 1 ); }',
        []
    ],
    [
        'no-return-assign',
        'export function f(a) { return g(\n    a = 1\n); }',
        []
    ],
    [
        'no-return-assign',
        'export function f(a) { return (a = 1 /* reset */); }',
        []
    ],
    [
        'no-return-assign',
        'export function f(a) { return g(x, a = 1); }',
        [
            '1:24 Return statement should not contain assignment.'
        ]
    ],
    [
        'no-return-assign',
        'export const f = (a) => a ? a = 1 : 2;',
        [
            '1:18 Arrow function should not return assignment.'
        ]
    ],
    [
        'no-return-assign',
        'export const f = (a = b = 1) => a;',
        []
    ],
    [
        'no-script-url',
        "location.href = 'javascript:void(0)';",
        [
            '1:17 Script URL is a form of eval.'
        ]
    ],
    [
        'no-script-url',
        "location.href = 'JavaScript:void(0)';",
        [
            '1:17 Script URL is a form of eval.'
        ]
    ],
    [
        'no-script-url',
        "location.href = '  javascript:void(0)';",
        []
    ],
    [
        'no-script-url',
        "location.href = 'javascript';",
        []
    ],
    [
        'no-script-url',
        'location.href = `javascript:void(0)`;',
        [
            '1:17 Script URL is a form of eval.'
        ]
    ],
    [
        'no-script-url',
        `location.href = \`javascript:\${code}\`;`,
        []
    ],
    [
        'no-script-url',
        'location.href = tag`javascript:void(0)`;',
        []
    ],
    [
        'no-script-url',
        "const s = '';",
        []
    ],
    [
        'no-script-url',
        'const re = /javascript:/;',
        []
    ],
    [
        'no-script-url',
        "const url = 'http://example.com';",
        []
    ],
    [
        'no-script-url',
        "const obj = {'javascript:': 1};",
        [
            '1:14 Script URL is a form of eval.'
        ]
    ],
    [
        'no-self-assign',
        'let a = 1; a = a;',
        [
            "1:16 'a' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'let a = 1; [a] = [a];',
        [
            "1:19 'a' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'let a = 1, b = 2; ({a, b} = {a, b});',
        [
            "1:30 'a' is assigned to itself.",
            "1:33 'b' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'x.y = x.y;',
        [
            "1:7 'x.y' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'x[0] = x[0];',
        [
            "1:8 'x[0]' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'x.y.z = x.y.z;',
        [
            "1:9 'x.y.z' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'this.x = this.x;',
        [
            "1:10 'this.x' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'x[y] = x[y];',
        [
            "1:8 'x[y]' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'x.y = x.z;',
        []
    ],
    [
        'no-self-assign',
        'let a; a &&= a;',
        [
            "1:14 'a' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'let a; a += a;',
        []
    ],
    [
        'no-self-assign',
        'x[a()] = x[a()];',
        []
    ],
    [
        'no-self-assign',
        'let a = 1; [a, b] = [a, c];',
        [
            "1:22 'a' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'let a = 1; [...a] = [...a];',
        [
            "1:25 'a' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'let a = 1; ({a: b, c} = {a: b, c});',
        [
            "1:29 'b' is assigned to itself.",
            "1:32 'c' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'let a = 1; ({a} = {a: a});',
        [
            "1:23 'a' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'let a = 1; ({...a} = {...a});',
        []
    ],
    [
        'no-self-assign',
        'let a = 1; ({[a]: a} = {[a]: a});',
        []
    ],
    [
        'no-self-assign',
        'let a = 1; [a, ...b] = [a];',
        [
            "1:25 'a' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'let a = 1; a ||= a;',
        [
            "1:18 'a' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'let a = 1; a ??= a;',
        [
            "1:18 'a' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'x?.y = x?.y;',
        [
            '1:1 (parse) Parsing error: Optional chaining cannot appear in left-hand side'
        ]
    ],
    [
        'no-self-assign',
        'x.#y = x.#y;',
        [
            "1:3 (parse) Parsing error: Private field '#y' must be declared in an enclosing class"
        ]
    ],
    [
        'no-self-assign',
        'class A { #y; m() { this.#y = this.#y; } } A;',
        [
            "1:31 'this.#y' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'x["a"] = x.a;',
        [
            "1:10 'x.a' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'x[1] = x[1];',
        [
            "1:8 'x[1]' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'x.y = x?.y;',
        [
            "1:7 'x?.y' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'super.x = super.x;',
        [
            "1:1 (parse) Parsing error: 'super' keyword outside a method"
        ]
    ],
    [
        'no-self-assign',
        'class B extends A { m() { super.x = super.x; } } B;',
        [
            "1:37 'super.x' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'x[`a`] = x[`a`];',
        [
            "1:10 'x[`a`]' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'let a; ({a = 1} = {a});',
        []
    ],
    [
        'no-self-assign',
        'let a; [a = 1] = [a];',
        []
    ],
    [
        'no-self-assign',
        'let a; [, a] = [, a];',
        [
            "1:19 'a' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        '(x?.y).z = (x?.y).z;',
        [
            "1:12 '(x?.y).z' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        '[a, b] = [a, ...c];',
        [
            "1:11 'a' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'x[a] = x[a];',
        [
            "1:8 'x[a]' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'x[a + 1] = x[a + 1];',
        []
    ],
    [
        'no-self-assign',
        'x[0].y = x[0].y;',
        [
            "1:10 'x[0].y' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'export class A extends B { m() { this.a = super.a; } }',
        []
    ],
    [
        'no-self-assign',
        'a[b] = a.b;',
        []
    ],
    [
        'no-self-assign',
        'a[c] = b[c];',
        []
    ],
    [
        'no-self-assign',
        'let a = 1; a = [a];',
        []
    ],
    [
        'no-self-assign',
        'let a = 1; [a] = a;',
        []
    ],
    [
        'no-self-assign',
        'let a = 1; [, a] = [b, a];',
        [
            "1:24 'a' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'let a = 1; [b, a] = [, a];',
        [
            "1:24 'a' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'let a = 1; [...a] = [a];',
        []
    ],
    [
        'no-self-assign',
        '[a, b] = [...c, b];',
        []
    ],
    [
        'no-self-assign',
        'let a = 1; a = {a};',
        []
    ],
    [
        'no-self-assign',
        'let a = 1; ({a} = a);',
        []
    ],
    [
        'no-self-assign',
        'let a = 1; ({...a} = {a});',
        []
    ],
    [
        'no-self-assign',
        'let a = 1, b = 2; ({a, b} = {a: b, b: a});',
        []
    ],
    [
        'no-self-assign',
        'let a = 1; ({a} = {a, ...b});',
        []
    ],
    [
        'no-self-assign',
        'let a = 1; let b = 2; ({a, b} = {a, ...x, b});',
        [
            "1:43 'b' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'let a = 1; ({a} = {...b, a});',
        [
            "1:26 'a' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'let a = []; [...a] = [...a, 1];',
        []
    ],
    [
        'no-self-assign',
        'let a = []; [...a] = [...a];',
        [
            "1:26 'a' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'let a = 1; let b = []; [a, ...b] = [a, ...b];',
        [
            "1:37 'a' is assigned to itself.",
            "1:43 'b' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'let a = 1; let b = 2; [a, b] = [...x, b];',
        []
    ],
    [
        'no-self-assign',
        'let a = 1; let b = 2; [a, b] = [a, ...x];',
        [
            "1:33 'a' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'let a = 1; [, a] = [, a];',
        [
            "1:23 'a' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'let a = 1; [a] = [, a];',
        []
    ],
    [
        'no-self-assign',
        '({a: x.y} = {a: x.y});',
        [
            "1:17 'x.y' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'let b; let d; ({a: {b}, c: [d]} = {a: {b}, c: [d]});',
        [
            "1:40 'b' is assigned to itself.",
            "1:48 'd' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        "let a; ({a} = {['a']: a});",
        [
            "1:23 'a' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        "let a; ({['a']: a} = {a});",
        [
            "1:23 'a' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'let a; ({[k]: a} = {[k]: a});',
        []
    ],
    [
        'no-self-assign',
        'let a; let rest; ({a, ...rest} = {a, rest});',
        [
            "1:35 'a' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        'let a; ({a} = {a() {}});',
        []
    ],
    [
        'no-self-assign',
        'let a; ({a} = {get a() { return a; }});',
        []
    ],
    [
        'no-self-assign',
        'let a; ({a} = {b: a});',
        []
    ],
    [
        'no-self-assign',
        'let a; let b; ({a, b} = {b, a});',
        [
            "1:26 'b' is assigned to itself.",
            "1:29 'a' is assigned to itself."
        ]
    ],
    [
        'no-self-assign',
        '[x.y, x[0]] = [x.y, x[1]];',
        [
            "1:16 'x.y' is assigned to itself."
        ]
    ],
    [
        'no-self-compare',
        'export const a = (x) => x === x;',
        [
            '1:25 Comparing to itself is potentially pointless.'
        ]
    ],
    [
        'no-self-compare',
        'export const a = (x) => x.y > x.y;',
        [
            '1:25 Comparing to itself is potentially pointless.'
        ]
    ],
    [
        'no-self-compare',
        'export const a = (x) => x === y;',
        []
    ],
    [
        'no-self-compare',
        'export const a = (x) => x + x;',
        []
    ],
    [
        'no-self-compare',
        'export const a = (x) => x.y === x["y"];',
        []
    ],
    [
        'no-self-compare',
        'export const a = (x) => x[0] !== x[1];',
        []
    ],
    [
        'no-self-compare',
        'export const a = (x) => x() === x();',
        [
            '1:25 Comparing to itself is potentially pointless.'
        ]
    ],
    [
        'no-self-compare',
        'export const a = (x) => this.x === this.x;',
        [
            '1:25 Comparing to itself is potentially pointless.'
        ]
    ],
    [
        'no-self-compare',
        'if (x.y === x . y) { f(); }',
        [
            '1:5 Comparing to itself is potentially pointless.'
        ]
    ],
    [
        'no-self-compare',
        'if (x.y === x /* c */ . y) { f(); }',
        [
            '1:5 Comparing to itself is potentially pointless.'
        ]
    ],
    [
        'no-self-compare',
        'if ("a b" === "ab") { f(); }',
        []
    ],
    [
        'no-self-compare',
        `if (\`a \${b} c\` === \`a \${ b } c\`) { f(); }`,
        [
            '1:5 Comparing to itself is potentially pointless.'
        ]
    ],
    [
        'no-self-compare',
        `if (\`a \${b} c\` === \`a \${b}  c\`) { f(); }`,
        []
    ],
    [
        'no-self-compare',
        'if (/a b/ === /a b/) { f(); }',
        [
            '1:5 Comparing to itself is potentially pointless.'
        ]
    ],
    [
        'no-self-compare',
        'if (/a b/ === /a  b/) { f(); }',
        []
    ],
    [
        'no-self-compare',
        'if ((a) === a) { f(); }',
        [
            '1:5 Comparing to itself is potentially pointless.'
        ]
    ],
    [
        'no-self-compare',
        'if ((a).b === a.b) { f(); }',
        []
    ],
    [
        'no-self-compare',
        'if (a - -b === a - - b) { f(); }',
        [
            '1:5 Comparing to itself is potentially pointless.'
        ]
    ],
    [
        'no-self-compare',
        'if (a - -b === a- -b) { f(); }',
        [
            '1:5 Comparing to itself is potentially pointless.'
        ]
    ],
    [
        'no-self-compare',
        'if (typeof a === typeof  a) { f(); }',
        [
            '1:5 Comparing to itself is potentially pointless.'
        ]
    ],
    [
        'no-self-compare',
        'if (a[0] === a[ 0 ]) { f(); }',
        [
            '1:5 Comparing to itself is potentially pointless.'
        ]
    ],
    [
        'no-self-compare',
        'if ("a" === \'a\') { f(); }',
        []
    ],
    [
        'no-self-compare',
        'if (f(a,) === f(a)) { f(); }',
        []
    ],
    [
        'no-self-compare',
        'if (1 === 1.0) { f(); }',
        []
    ],
    [
        'no-self-compare',
        'if (a < a) { f(); }',
        [
            '1:5 Comparing to itself is potentially pointless.'
        ]
    ],
    [
        'no-self-compare',
        'if (a + b === a + c) { f(); }',
        []
    ],
    [
        'no-self-compare',
        'if (a/* x */ === a) { f(); }',
        [
            '1:5 Comparing to itself is potentially pointless.'
        ]
    ],
    [
        'no-self-compare',
        'if ("a, b" === "a,b") { f(); }',
        []
    ],
    [
        'no-self-compare',
        '// c\nif (x.y === x . y) { f(); }',
        [
            '2:5 Comparing to itself is potentially pointless.'
        ]
    ],
    [
        'no-self-compare',
        'if (a /* c */ + "b" === a + "b") { f(); }',
        [
            '1:5 Comparing to itself is potentially pointless.'
        ]
    ],
    [
        'no-self-compare',
        'if (typeof a === typeofa) { f(); }',
        []
    ],
    [
        'no-self-compare',
        'if (a - --b === a-- - b) { f(); }',
        []
    ],
    [
        'no-self-compare',
        `if (b + \`x\${a}\` === b + \`x \${a}\`) { f(); }`,
        []
    ],
    [
        'no-self-compare',
        'if (x /* c */ . y === x.z) { f(); }',
        []
    ],
    [
        'no-self-compare',
        'if (typeof/* c */a === typeofa) { f(); }',
        []
    ],
    [
        'no-self-compare',
        'if (x /* c */ . y === x.y) { f(); }',
        [
            '1:5 Comparing to itself is potentially pointless.'
        ]
    ],
    [
        'no-sequences',
        'x(), y();',
        [
            '1:4 Unexpected use of comma operator.'
        ]
    ],
    [
        'no-sequences',
        'export const a = (x(), y());',
        []
    ],
    [
        'no-sequences',
        'if (x(), y) { x(); }',
        [
            '1:8 Unexpected use of comma operator.'
        ]
    ],
    [
        'no-sequences',
        'if ((x(), y)) { x(); }',
        []
    ],
    [
        'no-sequences',
        'for (x(), y(); ; x(), y()) { x(); }',
        []
    ],
    [
        'no-sequences',
        'export const f = () => (x(), y());',
        [
            '1:28 Unexpected use of comma operator.'
        ]
    ],
    [
        'no-sequences',
        'export const f = () => ((x(), y()));',
        []
    ],
    [
        'no-sequences',
        'while ((x(), y)) { x(); }',
        []
    ],
    [
        'no-sequences',
        'switch (x(), y) { default: }',
        [
            '1:12 Unexpected use of comma operator.'
        ]
    ],
    [
        'no-sequences',
        'for (x(), y();;) { x(); }',
        []
    ],
    [
        'no-sequences',
        'export const f = () => (((x(), y())));',
        []
    ],
    [
        'no-sequences',
        'do { x(); } while ((x(), y));',
        []
    ],
    [
        'no-sequences',
        'export const a = [(x(), y())];',
        []
    ],
    [
        'no-sequences',
        'x((y(), z()));',
        []
    ],
    [
        'no-sequences',
        'with1((y(), z()));',
        []
    ],
    [
        'no-sequences',
        'if ((x(), y) && z) { x(); }',
        []
    ],
    [
        'no-sequences',
        'export const a = (x(), y) ? 1 : 2;',
        []
    ],
    [
        'no-sequences',
        'for (; x(), y; ) { z(); }',
        [
            '1:11 Unexpected use of comma operator.'
        ]
    ],
    [
        'no-sequences',
        'a /* , */, b;',
        [
            '1:10 Unexpected use of comma operator.'
        ]
    ],
    [
        'no-setter-return',
        'export const a = {set x(v) { return v; }};',
        [
            '1:30 Setter cannot return a value.'
        ]
    ],
    [
        'no-setter-return',
        'export class A { set x(v) { return; } }',
        []
    ],
    [
        'no-setter-return',
        'export const a = {set [function() { return 1; }](v) { b = v; }};\nlet b;',
        []
    ],
    [
        'no-setter-return',
        'export class A { static set x(v) { if (v) { return 1; } } }',
        [
            '1:45 Setter cannot return a value.'
        ]
    ],
    [
        'no-setter-return',
        'export const a = [function (v) { return v; }];',
        []
    ],
    [
        'no-setter-return',
        'export const a = {set: function (v) { return v; }};',
        []
    ],
    [
        'no-setter-return',
        'Object.defineProperty(o, "x", {set: function (v) { return v; }}, y);',
        [
            '1:52 Setter cannot return a value.'
        ]
    ],
    [
        'no-setter-return',
        'Object.defineProperty(o, "x", {set(v) { return v; }});',
        [
            '1:41 Setter cannot return a value.'
        ]
    ],
    [
        'no-setter-return',
        'Object.defineProperty(o, "x", {set: (v) => v});',
        [
            '1:44 Setter cannot return a value.'
        ]
    ],
    [
        'no-setter-return',
        'Object.defineProperty(o, "x", {set: function (v) { return v; }});',
        [
            '1:52 Setter cannot return a value.'
        ]
    ],
    [
        'no-setter-return',
        'Reflect.defineProperty(o, "x", {set(v) { return v; }});',
        [
            '1:42 Setter cannot return a value.'
        ]
    ],
    [
        'no-setter-return',
        'Object.create(null, {x: {set(v) { return v; }}});',
        [
            '1:35 Setter cannot return a value.'
        ]
    ],
    [
        'no-setter-return',
        'Object.defineProperties(o, {x: {set(v) { return v; }}});',
        [
            '1:42 Setter cannot return a value.'
        ]
    ],
    [
        'no-setter-return',
        'Object.defineProperties(o, {x: {"set": (v) => { return v; }}});',
        [
            '1:49 Setter cannot return a value.'
        ]
    ],
    [
        'no-setter-return',
        'Object.defineProperties(o, {...{set(v) { return v; }}});',
        []
    ],
    [
        'no-setter-return',
        'foo(o, "x", {set(v) { return v; }});',
        []
    ],
    [
        'no-setter-return',
        'Object.defineProperty(o, "x", {get(v) { return v; }});',
        []
    ],
    [
        'no-setter-return',
        'export const o = {set x(v) { return v; }};',
        [
            '1:30 Setter cannot return a value.'
        ]
    ],
    [
        'no-setter-return',
        'export class A { set x(v) { return v; } static set y(v) { return; } }',
        [
            '1:29 Setter cannot return a value.'
        ]
    ],
    [
        'no-setter-return',
        'Object?.defineProperty(o, "x", {set(v) { return v; }});',
        [
            '1:42 Setter cannot return a value.'
        ]
    ],
    [
        'no-setter-return',
        'export function f(Object) { Object.defineProperty(o, "x", {set(v) { return v; }}); }',
        []
    ],
    [
        'no-setter-return',
        'Object.defineProperty(o, "x", {[set]: (v) => v});',
        []
    ],
    [
        'no-setter-return',
        'Object.defineProperty(o, "x", {set: (v) => { function g() { return 1; } return; }});',
        []
    ],
    [
        'no-setter-return',
        'export function f(v) { return v; }',
        []
    ],
    [
        'no-setter-return',
        'Object.defineProperty({set(v) { return v; }}, "x", d);',
        []
    ],
    [
        'no-setter-return',
        'export const a = {x: {set(v) { return v; }}};',
        []
    ],
    [
        'no-setter-return',
        'Object.defineProperties(o, {[{set(v) { return v; }}]: x});',
        []
    ],
    [
        'no-shadow',
        'const a = 1; export function f() { const a = 2; return a; }',
        [
            "1:42 'a' is already declared in the upper scope on line 1 column 7."
        ]
    ],
    [
        'no-shadow',
        'export function f(a) { return function (a) { return a; }; }',
        [
            "1:41 'a' is already declared in the upper scope on line 1 column 19."
        ]
    ],
    [
        'no-shadow',
        'export function f() { const a = 1; return a; } const a = 2; a;',
        []
    ],
    [
        'no-shadow',
        'export function f() { return g; } function g() { const f = 1; return f; }',
        [
            "1:56 'f' is already declared in the upper scope on line 1 column 17."
        ]
    ],
    [
        'no-shadow',
        'export function f() { function g() {} return g; } function g() {}',
        [
            "1:32 'g' is already declared in the upper scope on line 1 column 60."
        ]
    ],
    [
        'no-shadow',
        'export const a = function a() {};',
        []
    ],
    [
        'no-shadow',
        'export class A { m() { const A = 1; return A; } }',
        [
            "1:30 'A' is already declared in the upper scope on line 1 column 14."
        ]
    ],
    [
        'no-shadow',
        'const e = 1; try { x(); } catch (e) { x(e); } e;',
        [
            "1:34 'e' is already declared in the upper scope on line 1 column 7."
        ]
    ],
    [
        'no-shadow',
        'export function f(x) { for (const x of y) { x(); } }',
        [
            "1:35 'x' is already declared in the upper scope on line 1 column 19."
        ]
    ],
    [
        'no-shadow',
        'export function f() { let a; { let a; a; } return a; }',
        [
            "1:36 'a' is already declared in the upper scope on line 1 column 27."
        ]
    ],
    [
        'no-shadow',
        'const Object = 1; Object;',
        []
    ],
    [
        'no-shadow',
        'export function f() { const name = 1; return name; }',
        []
    ],
    [
        'no-shadow',
        'export function f() { const g = 1; return g; } function g() {}',
        [
            "1:29 'g' is already declared in the upper scope on line 1 column 57."
        ]
    ],
    [
        'no-shadow',
        'export function f() { const a = 1; return a; } var a;',
        []
    ],
    [
        'no-shadow',
        'export function f() { return () => { const b = 1; return b; }; } const b = 2; b;',
        []
    ],
    [
        'no-shadow',
        'export class A { m(A) { return A; } }',
        [
            "1:20 'A' is already declared in the upper scope on line 1 column 14."
        ]
    ],
    [
        'no-shadow',
        'export const f = (x) => { const g = (x) => x; return g; };',
        [
            "1:38 'x' is already declared in the upper scope on line 1 column 19."
        ]
    ],
    [
        'no-shadow',
        'export function f() { const a = 1; return a; } let a; a = 1;',
        []
    ],
    [
        'no-shadow',
        'export function f() { class B {} return B; } class B {} B;',
        []
    ],
    [
        'no-shadow',
        'export function f() { const a = 1; return a; } import a from "x"; a;',
        []
    ],
    [
        'no-shadow',
        'export const a = class A {};',
        []
    ],
    [
        'no-shadow',
        'let a = function () { let a; return a; }; a();',
        [
            "1:27 'a' is already declared in the upper scope on line 1 column 5."
        ]
    ],
    [
        'no-shadow',
        'let a = () => { let a; return a; }; a();',
        [
            "1:21 'a' is already declared in the upper scope on line 1 column 5."
        ]
    ],
    [
        'no-shadow',
        'export function f() { const a = 1; return a; } export const a = 2;',
        []
    ],
    [
        'no-shadow',
        'const a = (() => { const a = 1; return a; })(); a;',
        [
            "1:26 'a' is already declared in the upper scope on line 1 column 7."
        ]
    ],
    [
        'no-shadow',
        'export function f() { for (let i = 0; i < 1; i++) { for (let i = 0; i < 1; i++) { x(i); } } }',
        [
            "1:62 'i' is already declared in the upper scope on line 1 column 32."
        ]
    ],
    [
        'no-shadow',
        'var a = b ? function a() {} : function a() {};\nexport {a};',
        []
    ],
    [
        'no-shadow',
        'var a = b || function a() {};\nexport {a};',
        []
    ],
    [
        'no-shadow',
        'var a = b ? (c && function a() {}) : null;\nexport {a};',
        []
    ],
    [
        'no-shadow',
        'var a = function a() {} ? b : c;\nexport {a};',
        [
            "1:18 'a' is already declared in the upper scope on line 1 column 5."
        ]
    ],
    [
        'no-shadow',
        'var A = class A extends B {};\nexport {A};',
        []
    ],
    [
        'no-shadow',
        'export function f(a = function a() {}) { return a; }',
        []
    ],
    [
        'no-shadow',
        'export function f(a = class a {}) { return a; }',
        []
    ],
    [
        'no-shadow',
        'var a = [function a() {}];\nexport {a};',
        [
            "1:19 'a' is already declared in the upper scope on line 1 column 5."
        ]
    ],
    [
        'no-shadow',
        'var a;\na = function a() {};\nexport {a};',
        [
            "2:14 'a' is already declared in the upper scope on line 1 column 5."
        ]
    ],
    [
        'no-shadow',
        'export function f(a) { return function a() {}; }',
        [
            "1:40 'a' is already declared in the upper scope on line 1 column 19."
        ]
    ],
    [
        'no-shadow',
        'var a = function a() {}, b = function a() {};\nexport {a, b};',
        [
            "1:39 'a' is already declared in the upper scope on line 1 column 5."
        ]
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres.go();',
        []
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();',
        []
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\n{ using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nfunction f() { { using res = acquire(); res.go(); } }\nf();',
        []
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres = 1;',
        []
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres++;',
        []
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res = 1; }',
        []
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res.go(); }',
        []
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nfor (using res = acquire(); ;) { res.go(); break; }',
        []
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nusing res = obj.res;\nres.go();',
        []
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nusing res = arr[0];\nres.go();',
        []
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { await using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { for (await using res of list) { res.go(); } }',
        []
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nawait using res = acquire();\nres.go();',
        []
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nfor (const item of list) { using res = acquire(item); fns.push(() => res); }',
        []
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { fns.push(() => res); }',
        []
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nlet count = 0;\nfor (const item of list) { using res = acquire(item);' +
            ' fns.push(() => res.go(count)); count += 1; }',
        []
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nusing res = undefined;\nres?.go();',
        []
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nexport function f() { using res = acquire(); ' +
            'return res; }\nres.go();',
        [
            "3:29 'res' is already declared in the upper scope on line 2 column 7."
        ]
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nexport function f(a) { if (a) { return 1; } else { using res = acquir' +
            'e(); return res.go(); } }',
        []
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { return 1; using res = acquire(); }',
        []
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nusing fn = function () {};\nfn();',
        []
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nres.go();\nusing res = acquire();',
        []
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { let res; { using inner = acquire(); res = inner' +
            '.go(); } return res; }',
        []
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nexport class C { static { using res = acquire(); res.go(); } }',
        []
    ],
    [
        'no-shadow',
        '/* global acquire, list, fns, obj, arr */\nexport const f = async () => { await using res = acquire(); return re' +
            's.go(); };',
        []
    ],
    [
        'no-shadow',
        'const a = 1; export const b = class a {}; a;',
        [
            "1:37 'a' is already declared in the upper scope on line 1 column 7."
        ]
    ],
    [
        'no-shadow',
        'Object.keys(x); export function f(Object) { return Object; }',
        []
    ],
    [
        'no-shadow',
        'export const a = function (a) { return a; };',
        [
            "1:28 'a' is already declared in the upper scope on line 1 column 14."
        ]
    ],
    [
        'no-shadow',
        'const limit = 10;\nexport function g(n = limit) {\n    const limit = n * 2;\n    return limit;\n}',
        [
            "3:11 'limit' is already declared in the upper scope on line 1 column 7."
        ]
    ],
    [
        'no-shadow-restricted-names',
        'export function f(undefined) { return 1; }',
        [
            "1:19 Shadowing of global property 'undefined'."
        ]
    ],
    [
        'no-shadow-restricted-names',
        'const NaN = 1;',
        [
            "1:7 Shadowing of global property 'NaN'."
        ]
    ],
    [
        'no-shadow-restricted-names',
        'let Infinity;',
        [
            "1:5 Shadowing of global property 'Infinity'."
        ]
    ],
    [
        'no-shadow-restricted-names',
        'export function f(eval) {}',
        [
            "1:19 (parse) Parsing error: Binding 'eval' in strict mode"
        ]
    ],
    [
        'no-shadow-restricted-names',
        'try { x(); } catch (undefined) { x(); }',
        [
            "1:21 Shadowing of global property 'undefined'."
        ]
    ],
    [
        'no-shadow-restricted-names',
        'let undefined; undefined;',
        []
    ],
    [
        'no-shadow-restricted-names',
        'const globalThis = 1;',
        [
            "1:7 Shadowing of global property 'globalThis'."
        ]
    ],
    [
        'no-shadow-restricted-names',
        "import {arguments as a, NaN} from 'x';",
        [
            "1:25 Shadowing of global property 'NaN'."
        ]
    ],
    [
        'no-shadow-restricted-names',
        'export function undefined() {}',
        [
            "1:17 Shadowing of global property 'undefined'."
        ]
    ],
    [
        'no-shadow-restricted-names',
        'export class NaN {}',
        [
            "1:14 Shadowing of global property 'NaN'."
        ]
    ],
    [
        'no-shadow-restricted-names',
        'export const f = function Infinity() {};',
        [
            "1:27 Shadowing of global property 'Infinity'."
        ]
    ],
    [
        'no-shadow-restricted-names',
        'const {undefined: u} = x; u;',
        []
    ],
    [
        'no-shadow-restricted-names',
        'const [eval2, arguments2] = x; eval2(arguments2);',
        []
    ],
    [
        'no-shadow-restricted-names',
        'let undefined; undefined = 1;',
        [
            "1:5 Shadowing of global property 'undefined'."
        ]
    ],
    [
        'no-shadow-restricted-names',
        'const x = class NaN {}; (class Infinity {}); x;',
        [
            "1:17 Shadowing of global property 'NaN'.",
            "1:32 Shadowing of global property 'Infinity'."
        ]
    ],
    [
        'no-shadow-restricted-names',
        'export class NaN {}',
        [
            "1:14 Shadowing of global property 'NaN'."
        ]
    ],
    [
        'no-sparse-arrays',
        'export const a = [1, , 2];',
        [
            '1:22 Unexpected comma in middle of array.'
        ]
    ],
    [
        'no-sparse-arrays',
        'export const a = [, 1];',
        [
            '1:19 Unexpected comma in middle of array.'
        ]
    ],
    [
        'no-sparse-arrays',
        'export const a = [1, 2,];',
        []
    ],
    [
        'no-sparse-arrays',
        'export const a = [,];',
        [
            '1:19 Unexpected comma in middle of array.'
        ]
    ],
    [
        'no-sparse-arrays',
        'export const a = [1, /* x */ , 2];',
        [
            '1:30 Unexpected comma in middle of array.'
        ]
    ],
    [
        'no-sparse-arrays',
        'export const a = [1,[, 2]];',
        [
            '1:22 Unexpected comma in middle of array.'
        ]
    ],
    [
        'no-sparse-arrays',
        'export const a = [x(1, 2), , 3];',
        [
            '1:28 Unexpected comma in middle of array.'
        ]
    ],
    [
        'no-sparse-arrays',
        'export const a = [, , 1];',
        [
            '1:19 Unexpected comma in middle of array.',
            '1:21 Unexpected comma in middle of array.'
        ]
    ],
    [
        'no-sparse-arrays',
        'export const a = [1,,2];',
        [
            '1:21 Unexpected comma in middle of array.'
        ]
    ],
    [
        'no-sparse-arrays',
        'export const a = [1, , , 2, ,];',
        [
            '1:22 Unexpected comma in middle of array.',
            '1:24 Unexpected comma in middle of array.',
            '1:29 Unexpected comma in middle of array.'
        ]
    ],
    [
        'no-sparse-arrays',
        'export const f = [1, /* , */ , 2];',
        [
            '1:30 Unexpected comma in middle of array.'
        ]
    ],
    [
        'no-sparse-arrays',
        'export const h = [a /* , */, , b];',
        [
            '1:30 Unexpected comma in middle of array.'
        ]
    ],
    [
        'no-sparse-arrays',
        'export const h = [, , a, // ,\n, , b, c, ,];',
        [
            '1:19 Unexpected comma in middle of array.',
            '1:21 Unexpected comma in middle of array.',
            '2:1 Unexpected comma in middle of array.',
            '2:3 Unexpected comma in middle of array.',
            '2:11 Unexpected comma in middle of array.'
        ]
    ],
    [
        'no-sparse-arrays',
        'export const h = [(a), , (b)];',
        [
            '1:24 Unexpected comma in middle of array.'
        ]
    ],
    [
        'no-tdz',
        'var a = 1; var a = 2; export {a};',
        []
    ],
    [
        'no-tdz',
        'const [a, b = a] = x; export {a, b};',
        []
    ],
    [
        'no-tdz',
        'const [a = a] = x; export {a};',
        [
            "1:12 'a' is used before its declaration (temporal dead zone)."
        ]
    ],
    [
        'no-tdz',
        'const [{a} = a] = x; export {a};',
        [
            "1:14 'a' is used before its declaration (temporal dead zone)."
        ]
    ],
    [
        'no-tdz',
        'const {a, [a]: b} = x; export {a, b};',
        []
    ],
    [
        'no-tdz',
        'const {[b]: a, b} = x; export {a, b};',
        [
            "1:9 'b' is used before its declaration (temporal dead zone)."
        ]
    ],
    [
        'no-tdz',
        'const {a = 1, b = a, c = () => d, d = c} = x; export {a, b, c, d};',
        []
    ],
    [
        'no-tdz',
        'for (const a of a) { x(a); }',
        [
            "1:17 'a' is used before its declaration (temporal dead zone)."
        ]
    ],
    [
        'no-tdz',
        'for (const a in a.b) { x(a); }',
        [
            "1:17 'a' is used before its declaration (temporal dead zone)."
        ]
    ],
    [
        'no-tdz',
        'for (const a of b) { x(a); }',
        []
    ],
    [
        'no-tdz',
        'for (const a of [() => a]) { x(a); }',
        []
    ],
    [
        'no-tdz',
        'for (const [a, b = a] of x) { y(a, b); }',
        []
    ],
    [
        'no-tdz',
        'for (let a = 0, b = a; a < b; a++) { x(a); }',
        []
    ],
    [
        'no-tdz',
        'for (var a of a) { x(a); }',
        []
    ],
    [
        'no-tdz',
        'class A extends A {} export {A};',
        [
            "1:17 'A' is used before its declaration (temporal dead zone)."
        ]
    ],
    [
        'no-tdz',
        'class A { static b = A; } export {A};',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres.go();',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\n{ using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nfunction f() { { using res = acquire(); res.go(); } }\nf();',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres = 1;',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres++;',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res = 1; }',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res.go(); }',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nfor (using res = acquire(); ;) { res.go(); break; }',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nusing res = obj.res;\nres.go();',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nusing res = arr[0];\nres.go();',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { await using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { for (await using res of list) { res.go(); } }',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nawait using res = acquire();\nres.go();',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nfor (const item of list) { using res = acquire(item); fns.push(() => res); }',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { fns.push(() => res); }',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nlet count = 0;\nfor (const item of list) { using res = acquire(item);' +
            ' fns.push(() => res.go(count)); count += 1; }',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nusing res = undefined;\nres?.go();',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nexport function f() { using res = acquire(); ' +
            'return res; }\nres.go();',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nexport function f(a) { if (a) { return 1; } else { using res = acquir' +
            'e(); return res.go(); } }',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { return 1; using res = acquire(); }',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nusing fn = function () {};\nfn();',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nres.go();\nusing res = acquire();',
        [
            "2:1 'res' is used before its declaration (temporal dead zone)."
        ]
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { let res; { using inner = acquire(); res = inner' +
            '.go(); } return res; }',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nexport class C { static { using res = acquire(); res.go(); } }',
        []
    ],
    [
        'no-tdz',
        '/* global acquire, list, fns, obj, arr */\nexport const f = async () => { await using res = acquire(); return re' +
            's.go(); };',
        []
    ],
    [
        'no-tdz',
        'x(); let x = () => 1;',
        [
            "1:1 'x' is used before its declaration (temporal dead zone)."
        ]
    ],
    [
        'no-tdz',
        'const a = a + 1; export {a};',
        [
            "1:11 'a' is used before its declaration (temporal dead zone)."
        ]
    ],
    [
        'no-tdz',
        'export function f() { return y; } const y = 1;',
        []
    ],
    [
        'no-tdz',
        'class A extends A {}',
        [
            "1:17 'A' is used before its declaration (temporal dead zone)."
        ]
    ],
    [
        'no-tdz',
        'export const b = () => c; const c = 1;',
        []
    ],
    [
        'no-tdz',
        'for (let i = 0; i < 3; i++) { if (i) { j; } let j = i; j; }',
        [
            "1:40 'j' is used before its declaration (temporal dead zone)."
        ]
    ],
    [
        'no-tdz',
        'export {d}; const d = 1;',
        []
    ],
    [
        'no-tdz',
        'typeof e; let e = 1; e;',
        [
            "1:8 'e' is used before its declaration (temporal dead zone)."
        ]
    ],
    [
        'no-tdz',
        'class B { static x = B; } B;',
        []
    ],
    [
        'no-tdz',
        'function g() { return h; } let h = 1; g();',
        []
    ],
    [
        'no-tdz',
        'export class A { b = c; }\nconst c = 1;',
        []
    ],
    [
        'no-tdz',
        'class A { static b = B; }\nconst B = 1;\nexport {A, B};',
        [
            "1:22 'B' is used before its declaration (temporal dead zone)."
        ]
    ],
    [
        'no-tdz',
        'class A { static { x(B); } }\nconst B = 1;\nexport {A, B};',
        [
            "1:22 'B' is used before its declaration (temporal dead zone)."
        ]
    ],
    [
        'no-tdz',
        'class A { static b = C; }\nclass C {}\nexport {A, C};',
        [
            "1:22 'C' is used before its declaration (temporal dead zone)."
        ]
    ],
    [
        'no-tdz',
        'class A { [A.b]() {} }\nexport {A};',
        [
            "1:12 'A' is used before its declaration (temporal dead zone)."
        ]
    ],
    [
        'no-tdz',
        'class A { static [A.b] = 1; }\nexport {A};',
        [
            "1:19 'A' is used before its declaration (temporal dead zone)."
        ]
    ],
    [
        'no-tdz',
        'const A = class { [A.b]() {} static c = A; };\nexport {A};',
        [
            "1:20 'A' is used before its declaration (temporal dead zone).",
            "1:41 'A' is used before its declaration (temporal dead zone)."
        ]
    ],
    [
        'no-tdz',
        'class A extends (class { [A]() {} }) {}\nexport {A};',
        [
            "1:27 'A' is used before its declaration (temporal dead zone)."
        ]
    ],
    [
        'no-tdz',
        'class A { b = B; m() { return B; } static s() { return B; } }\nconst B = 1;\nexport {A, B};',
        []
    ],
    [
        'no-tdz',
        'class A { static b = A.c; static { A.d = 1; } static [1 + 2]() { return A; } }\nexport {A};',
        []
    ],
    [
        'no-tdz',
        'class A { static { class B { [A.x]() {} } x(B); } }\nexport {A};',
        []
    ],
    [
        'no-tdz',
        'class A { static b = () => B; static { const f = () => B; f.x = 1; } }\nconst B = 1;\nexport {A, B};',
        []
    ],
    [
        'no-tdz',
        'const B = 1;\nclass A { static b = B; static { x(B); } [B]() {} }\nexport {A};',
        []
    ],
    [
        'no-tdz',
        'export function f() { return class { static b = B; }; }\nconst B = 1;',
        []
    ],
    [
        'no-tdz',
        'class A { static b = f(); }\nfunction f() { return 1; }\nexport {A};',
        []
    ],
    [
        'no-tdz',
        'const limit = 10;\nexport function g(n = limit) {\n    const limit = n * 2;\n    return limit;\n}',
        []
    ],
    [
        'no-tdz',
        'export function g(n = () => m, m = n) {\n    return [n, m];\n}',
        []
    ],
    [
        'no-template-curly-in-string',
        `export const a = "\${x}";`,
        [
            '1:18 Unexpected template string expression.'
        ]
    ],
    [
        'no-template-curly-in-string',
        `export const a = 'a\${x}b';`,
        [
            '1:18 Unexpected template string expression.'
        ]
    ],
    [
        'no-template-curly-in-string',
        `export const a = \`\${x}\`;`,
        []
    ],
    [
        'no-template-curly-in-string',
        `export const a = "\${}";`,
        []
    ],
    [
        'no-template-curly-in-string',
        "export const a = '$x';",
        []
    ],
    [
        'no-template-curly-in-string',
        `export const a = '\${x';`,
        []
    ],
    [
        'no-template-curly-in-string',
        "export const a = '$\\{x}';",
        [
            '1:18 Unexpected template string expression.'
        ]
    ],
    [
        'no-template-curly-in-string',
        'export const a = "{x}";',
        []
    ],
    [
        'no-template-curly-in-string',
        `export const a = /[\${,}]/;`,
        []
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor() { this.a = 1; super(); } }',
        [
            "1:44 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor() { super(this.a); } }',
        [
            "1:50 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor() { super.a(); super(); } }',
        [
            "1:44 'super' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { if (x) { super(); } this.a = 1; } }',
        [
            "1:65 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { if (x) { super(); } else { super(); } this.a = 1; } }',
        []
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor() { const f = () => this; super(); f(); } }',
        []
    ],
    [
        'no-this-before-super',
        'export class A { constructor() { this.a = 1; } }',
        []
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor() { super(); this.a = 1; } }',
        []
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor() { super.x(); } } class B {}',
        [
            "1:44 'super' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { x || super(); this.x = 1; } } class B {}',
        [
            "1:59 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { super(x ? this : 1); } } class B {}',
        [
            "1:55 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { for (;;) { this.x = 1; } } } class B {}',
        [
            "1:56 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends null { constructor() { this.x = 1; } }',
        []
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor() { class C { m() { return this; } } super(C); } } class B {}',
        []
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor() { super(); const f = function () { return this; }; f(); } } class B {}',
        []
    ],
    [
        'no-this-before-super',
        'export class A extends B { m() { return this; } } class B {}',
        []
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor() { super(this); } } class B {}',
        [
            "1:50 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { const C = class extends this.b {}; super(C); } }',
        [
            "1:69 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { this.a || super(); } }',
        [
            "1:45 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { this.a ? super() : super(); } }',
        [
            "1:45 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { if (this.a) { x(); } super(); } }',
        [
            "1:49 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { return this.a; } }',
        [
            "1:52 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { throw new Error(this.a); } }',
        [
            "1:61 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { do { x(); } while (this.a); super(); } }',
        [
            "1:64 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { for (const y of this) { x(y); } super(); } }',
        [
            "1:61 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { for (let i = this.a; i < x; i++) { x(i); } super(); } }',
        [
            "1:58 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { switch (this.a) { default: super(); } } }',
        [
            "1:53 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { class C extends this.b {} super(C); } }',
        [
            "1:61 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends 0 { constructor() { this.a = 1; super(); } }',
        [
            "1:44 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { switch (x) { case 1: super(); default: this.a = 1; } } }',
        [
            "1:84 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { switch (x) { case 1: super(); break; default: super(); } this.a = 1; } }',
        []
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { for (let i = 0; i < this.a; i++) { x(i); } super(); } }',
        [
            "1:65 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { for (let i = 0; i < x; this.a++) { x(i); } super(); } }',
        [
            "1:68 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { for (let i = 0; i < x; this.a++) { super(); } } }',
        []
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { for (this.a of x) { x(); } super(); } }',
        [
            "1:50 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { for (const item of this.a) { x(item); } super(); } }',
        [
            "1:64 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { for (const {a = this.b} of x) { x(a); } super(); } }',
        [
            "1:61 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { super(); for (let i = 0; i < this.a; this.a--) { x(i); } } }',
        []
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { for (this.a in x) { x(); } super(); } }',
        [
            "1:50 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(x) { while (this.a) { x(); } super(); } }',
        [
            "1:52 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor() { while (true) { if (x) { super(); break; } } this.x = 1; } }',
        []
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor() { label: { if (a) { break label; } super(); } this.x = 1; } }',
        [
            "1:88 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor() { while (true) { if (a) { break; } super(); break; } this.x = 1; } }',
        [
            "1:95 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(a = this.b) { super(); this.x = a; } }',
        [
            "1:44 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor(a = super()) { this.a = a; } }',
        []
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor() { try { super(); } finally { this.x = 1; } } }',
        [
            "1:71 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor() { super(); try { foo(); } finally { this.x = 1; } } }',
        []
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor() { try { foo(); } finally { super(); } this.x = 1; } }',
        []
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor() { switch (a) { case 1: if (b) { break; } super(); break; default: super(); } this.x ' +
            '= 1; } }',
        [
            "1:119 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor() { switch (a) { case 1: super(); break; default: super(); } this.x = 1; } }',
        []
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor() { for (const a of b) { if (a) { continue; } super(); this.x = 1; break; } } }',
        []
    ],
    [
        'no-this-before-super',
        'class B {}\nexport class A extends B {\n    constructor() {\n        const C = class { [this.x]() {} };\n        super();\n' +
            '        this.c = C;\n    }\n}',
        [
            "4:28 'this' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'class B {}\nexport class A extends B {\n    constructor() {\n        class C { static [super.x] = 1; }\n        super();\n' +
            '        this.c = C;\n    }\n}',
        [
            "4:27 'super' is not allowed before 'super()'."
        ]
    ],
    [
        'no-this-before-super',
        'class B {}\nexport class A extends B {\n    constructor() {\n' +
            '        class C extends B { static { this.x = 1; } static y = this.x; z = this; [name]() { return this; } }\n' +
            '        super();\n        this.c = C;\n    }\n}',
        []
    ],
    [
        'no-throw-literal',
        'throw "x";',
        [
            '1:1 Expected an error object to be thrown.'
        ]
    ],
    [
        'no-throw-literal',
        'throw 1;',
        [
            '1:1 Expected an error object to be thrown.'
        ]
    ],
    [
        'no-throw-literal',
        'throw undefined;',
        [
            '1:1 Do not throw undefined.'
        ]
    ],
    [
        'no-throw-literal',
        'throw new Error();',
        []
    ],
    [
        'no-throw-literal',
        'throw x;',
        []
    ],
    [
        'no-throw-literal',
        'throw `x`;',
        [
            '1:1 Expected an error object to be thrown.'
        ]
    ],
    [
        'no-throw-literal',
        'throw x + 1;',
        [
            '1:1 Expected an error object to be thrown.'
        ]
    ],
    [
        'no-throw-literal',
        'throw {a: 1};',
        [
            '1:1 Expected an error object to be thrown.'
        ]
    ],
    [
        'no-throw-literal',
        'throw x || "y";',
        []
    ],
    [
        'no-throw-literal',
        'throw (x, "y");',
        [
            '1:1 Expected an error object to be thrown.'
        ]
    ],
    [
        'no-throw-literal',
        'throw x ? y : 1;',
        []
    ],
    [
        'no-throw-literal',
        'throw x = 1;',
        [
            '1:1 Expected an error object to be thrown.'
        ]
    ],
    [
        'no-throw-literal',
        'throw x.y;',
        []
    ],
    [
        'no-throw-literal',
        'throw void 0;',
        [
            '1:1 Expected an error object to be thrown.'
        ]
    ],
    [
        'no-throw-literal',
        'throw null;',
        [
            '1:1 Expected an error object to be thrown.'
        ]
    ],
    [
        'no-throw-literal',
        'throw x ?? "y";',
        []
    ],
    [
        'no-throw-literal',
        'throw x && "y";',
        [
            '1:1 Expected an error object to be thrown.'
        ]
    ],
    [
        'no-throw-literal',
        'throw (x, new Error());',
        []
    ],
    [
        'no-throw-literal',
        'throw x ||= 1;',
        []
    ],
    [
        'no-throw-literal',
        'throw x &&= 1;',
        [
            '1:1 Expected an error object to be thrown.'
        ]
    ],
    [
        'no-throw-literal',
        'throw x += 1;',
        [
            '1:1 Expected an error object to be thrown.'
        ]
    ],
    [
        'no-throw-literal',
        'throw x ??= "y";',
        []
    ],
    [
        'no-throw-literal',
        'throw x?.y;',
        []
    ],
    [
        'no-throw-literal',
        'throw import("x");',
        [
            '1:1 Expected an error object to be thrown.'
        ]
    ],
    [
        'no-throw-literal',
        'throw await x;',
        []
    ],
    [
        'no-throw-literal',
        'throw x`y`;',
        []
    ],
    [
        'no-throw-literal',
        'throw new.target;',
        [
            "1:7 (parse) Parsing error: 'new.target' can only be used in functions and class static block"
        ]
    ],
    [
        'no-throw-literal',
        'throw this;',
        [
            '1:1 Expected an error object to be thrown.'
        ]
    ],
    [
        'no-throw-literal',
        'throw x || y;',
        []
    ],
    [
        'no-throw-literal',
        'throw x ||= "a";',
        []
    ],
    [
        'no-throw-literal',
        'throw "a" || "b";',
        [
            '1:1 Expected an error object to be thrown.'
        ]
    ],
    [
        'no-throw-literal',
        'throw "a" ?? x;',
        []
    ],
    [
        'no-throw-literal',
        'throw x ? "a" : "b";',
        [
            '1:1 Expected an error object to be thrown.'
        ]
    ],
    [
        'no-throw-literal',
        'throw x ? y : "b";',
        []
    ],
    [
        'no-throw-literal',
        'throw x && y;',
        []
    ],
    [
        'no-throw-literal',
        'throw "a" && x;',
        []
    ],
    [
        'no-throw-literal',
        'throw x ??= "a";',
        []
    ],
    [
        'no-throw-literal',
        'throw x ||= y;',
        []
    ],
    [
        'no-throw-literal',
        'throw x.y ||= "a";',
        []
    ],
    [
        'no-throw-literal',
        'throw x ??= y;',
        []
    ],
    [
        'no-throw-literal',
        'throw x += "a";',
        [
            '1:1 Expected an error object to be thrown.'
        ]
    ],
    [
        'no-throw-literal',
        'throw (x = new Error());',
        []
    ],
    [
        'no-throw-literal',
        'throw (x &&= new Error());',
        []
    ],
    [
        'no-throw-literal',
        'throw (x ? 1 : y);',
        []
    ],
    [
        'no-unassigned-vars',
        'let a; export const b = a;',
        [
            "1:5 'a' is always 'undefined' because it's never assigned."
        ]
    ],
    [
        'no-unassigned-vars',
        'let a; a = 1; export const b = a;',
        []
    ],
    [
        'no-unassigned-vars',
        'let a; export {a};',
        [
            "1:5 'a' is always 'undefined' because it's never assigned."
        ]
    ],
    [
        'no-unassigned-vars',
        'for (let a in x) { a(); }',
        []
    ],
    [
        'no-unassigned-vars',
        'var a; export const b = a;',
        [
            "1:5 'a' is always 'undefined' because it's never assigned."
        ]
    ],
    [
        'no-unassigned-vars',
        'let a;',
        []
    ],
    [
        'no-unassigned-vars',
        'let a; a++;',
        []
    ],
    [
        'no-unassigned-vars',
        'let a; [a] = []; a;',
        []
    ],
    [
        'no-unassigned-vars',
        'let a; ({a} = {}); a;',
        []
    ],
    [
        'no-unassigned-vars',
        'let a; for (a of x) { a(); }',
        []
    ],
    [
        'no-unassigned-vars',
        'let a; export default a;',
        [
            "1:5 'a' is always 'undefined' because it's never assigned."
        ]
    ],
    [
        'no-unassigned-vars',
        'let a; a ||= 1; a;',
        []
    ],
    [
        'no-unassigned-vars',
        'declare(); let a; typeof a;',
        [
            "1:16 'a' is always 'undefined' because it's never assigned."
        ]
    ],
    [
        'no-unassigned-vars',
        'export function f() { let a; return () => a; }',
        [
            "1:27 'a' is always 'undefined' because it's never assigned."
        ]
    ],
    [
        'no-unassigned-vars',
        'var a; var a; export {a};',
        [
            "1:5 'a' is always 'undefined' because it's never assigned.",
            "1:12 'a' is always 'undefined' because it's never assigned."
        ]
    ],
    [
        'no-unassigned-vars',
        'var a; var a = 1; export {a};',
        []
    ],
    [
        'no-unassigned-vars',
        'var a; function a() {} export {a};',
        [
            "1:17 (parse) Parsing error: Identifier 'a' has already been declared"
        ]
    ],
    [
        'no-unassigned-vars',
        'export function f(a) { return a; }',
        []
    ],
    [
        'no-undef',
        'x();',
        [
            "1:1 'x' is not defined."
        ]
    ],
    [
        'no-undef',
        'typeof x;',
        []
    ],
    [
        'no-undef',
        'export const a = typeof x === "undefined";',
        []
    ],
    [
        'no-undef',
        'x = 1;',
        [
            "1:1 'x' is not defined."
        ]
    ],
    [
        'no-undef',
        'window.x();',
        []
    ],
    [
        'no-undef',
        'Math.max();',
        []
    ],
    [
        'no-undef',
        'export class A { m() { return foo; } foo() {} }',
        [
            "1:31 'foo' is not defined - did you mean 'this.foo'."
        ]
    ],
    [
        'no-undef',
        'document.body;',
        []
    ],
    [
        'no-undef',
        'export function f() { return name; }',
        [
            "1:30 'name' is a confusing browser global - use 'window.name' if that is intended, otherwise declare it."
        ]
    ],
    [
        'no-undef',
        'process.exit();',
        [
            "1:1 'process' is not defined."
        ]
    ],
    [
        'no-undef',
        'console.log(1);',
        []
    ],
    [
        'no-undef',
        'export {zz};',
        [
            "1:9 (parse) Parsing error: Export 'zz' is not defined"
        ]
    ],
    [
        'no-undef',
        'typeof x === "undefined" && x;',
        [
            "1:29 'x' is not defined."
        ]
    ],
    [
        'no-undef',
        'export class A { static m() { return foo; } static foo() {} }',
        [
            "1:38 'foo' is not defined - did you mean 'this.foo'."
        ]
    ],
    [
        'no-undef',
        'export class A { foo = 1; m() { return foo; } }',
        [
            "1:40 'foo' is not defined - did you mean 'this.foo'."
        ]
    ],
    [
        'no-undef',
        'export class A { #foo; m() { return foo; } }',
        [
            "1:37 'foo' is not defined."
        ]
    ],
    [
        'no-undef',
        'export class A { "foo"() {} m() { return foo; } }',
        [
            "1:42 'foo' is not defined - did you mean 'this.foo'."
        ]
    ],
    [
        'no-undef',
        'export class A { m() { return () => foo; } foo() {} }',
        [
            "1:37 'foo' is not defined - did you mean 'this.foo'."
        ]
    ],
    [
        'no-undef',
        'export class A { m() { function g() { return foo; } return g; } foo() {} }',
        [
            "1:46 'foo' is not defined."
        ]
    ],
    [
        'no-undef',
        'export class A { static { foo; } foo() {} }',
        [
            "1:27 'foo' is not defined - did you mean 'this.foo'."
        ]
    ],
    [
        'no-undef',
        'export class A { x = foo; foo() {} }',
        [
            "1:22 'foo' is not defined - did you mean 'this.foo'."
        ]
    ],
    [
        'no-undef',
        'export const o = {m() { return foo; }, foo() {}};',
        [
            "1:32 'foo' is not defined."
        ]
    ],
    [
        'no-undef',
        'export class A { m() { const C = class { n() { return foo; } }; return C; } foo() {} }',
        [
            "1:55 'foo' is not defined."
        ]
    ],
    [
        'no-undef',
        'export const a = [hasOwnProperty, isPrototypeOf, toString, constructor, valueOf, toLocaleString, propertyIsEnumerable];',
        []
    ],
    [
        'no-undef',
        'export const a = Temporal.Now;',
        []
    ],
    [
        'no-undef',
        'export const a = __defineGetter__;',
        [
            "1:18 '__defineGetter__' is not defined."
        ]
    ],
    [
        'no-undef',
        '/* global foo */\nexport const a = foo;',
        []
    ],
    [
        'no-undef',
        '/*global foo bar:writable*/\nexport const a = [foo, bar];',
        []
    ],
    [
        'no-undef',
        '/* globals foo, bar */\nexport const a = [foo, bar, baz];',
        [
            "2:29 'baz' is not defined."
        ]
    ],
    [
        'no-undef',
        '/* global foo -- bar */\nexport const a = [foo, bar];',
        [
            "2:24 'bar' is not defined."
        ]
    ],
    [
        'no-undef',
        '/* global Promise:off */\nexport const a = Promise;',
        [
            "2:18 'Promise' is not defined."
        ]
    ],
    [
        'no-undef',
        '/* global foo:readonly */\nexport const a = foo;',
        []
    ],
    [
        'no-undef',
        '// global foo\nexport const a = foo;',
        [
            "2:18 'foo' is not defined."
        ]
    ],
    [
        'no-undef',
        'export function f() { return window.name; }',
        []
    ],
    [
        'no-undef',
        'export function f() { return event.target; }',
        [
            "1:30 'event' is a confusing browser global - use 'window.event' if that is intended, otherwise declare it."
        ]
    ],
    [
        'no-undef',
        'export function f(name) { return name; }',
        []
    ],
    [
        'no-undef',
        'export function f() { return location.href; }',
        []
    ],
    [
        'no-undef',
        'export function f() { return self.x; }',
        []
    ],
    [
        'no-undef',
        'export const a = !x;',
        [
            "1:19 'x' is not defined."
        ]
    ],
    [
        'no-undef',
        'blur();\nclose();\nclosed;\nexternal;\nfind();\nfocus();\nframeElement;\nframes;\nlength;\nonblur;\nonerror;\non' +
            'focus;\nonload;\nonresize;\nonunload;\nopen();\nopener;\norigin;\nparent;\nprint();\nstatus;\nstop();\ntop;',
        [
            "1:1 'blur' is a confusing browser global - use 'window.blur' if that is intended, otherwise declare it.",
            "2:1 'close' is a confusing browser global - use 'window.close' if that is intended, otherwise declare it.",
            "3:1 'closed' is a confusing browser global - use 'window.closed' if that is intended, otherwise declare it.",
            "4:1 'external' is a confusing browser global - use 'window.external' if that is intended, otherwise declare it.",
            "5:1 'find' is a confusing browser global - use 'window.find' if that is intended, otherwise declare it.",
            "6:1 'focus' is a confusing browser global - use 'window.focus' if that is intended, otherwise declare it.",
            "7:1 'frameElement' is a confusing browser global - use 'window.frameElement' if that is intended, otherwise " +
                'declare it.',
            "8:1 'frames' is a confusing browser global - use 'window.frames' if that is intended, otherwise declare it.",
            "9:1 'length' is a confusing browser global - use 'window.length' if that is intended, otherwise declare it.",
            "10:1 'onblur' is a confusing browser global - use 'window.onblur' if that is intended, otherwise declare it.",
            "11:1 'onerror' is a confusing browser global - use 'window.onerror' if that is intended, otherwise declare it.",
            "12:1 'onfocus' is a confusing browser global - use 'window.onfocus' if that is intended, otherwise declare it.",
            "13:1 'onload' is a confusing browser global - use 'window.onload' if that is intended, otherwise declare it.",
            "14:1 'onresize' is a confusing browser global - use 'window.onresize' if that is intended, otherwise declare it.",
            "15:1 'onunload' is a confusing browser global - use 'window.onunload' if that is intended, otherwise declare it.",
            "16:1 'open' is a confusing browser global - use 'window.open' if that is intended, otherwise declare it.",
            "17:1 'opener' is a confusing browser global - use 'window.opener' if that is intended, otherwise declare it.",
            "18:1 'origin' is a confusing browser global - use 'window.origin' if that is intended, otherwise declare it.",
            "19:1 'parent' is a confusing browser global - use 'window.parent' if that is intended, otherwise declare it.",
            "20:1 'print' is a confusing browser global - use 'window.print' if that is intended, otherwise declare it.",
            "21:1 'status' is a confusing browser global - use 'window.status' if that is intended, otherwise declare it.",
            "22:1 'stop' is a confusing browser global - use 'window.stop' if that is intended, otherwise declare it.",
            "23:1 'top' is a confusing browser global - use 'window.top' if that is intended, otherwise declare it."
        ]
    ],
    [
        'no-undef',
        'export const a = defaultStatus;',
        [
            "1:18 'defaultStatus' is not defined."
        ]
    ],
    [
        'no-undef',
        '/* global name */\nexport const a = name;',
        []
    ],
    [
        'no-undef',
        '/* global status:writable */\nstatus = 1;',
        []
    ],
    [
        'no-undef',
        '/* global name:off */\nexport const a = name;',
        [
            "2:18 'name' is not defined."
        ]
    ],
    [
        'no-undef',
        '/* global process */\nexport const a = [process, name];',
        [
            "2:28 'name' is a confusing browser global - use 'window.name' if that is intended, otherwise declare it."
        ]
    ],
    [
        'no-undef',
        'export function g(n = limit, m = () => limit) {\n    const limit = n * 2;\n    return limit + m();\n}',
        [
            "1:23 'limit' is not defined.",
            "1:40 'limit' is not defined."
        ]
    ],
    [
        'no-undef',
        'export function g(n = m, m = arguments, k = g) {\n    var n;\n    return [n, m, k];\n}',
        []
    ],
    [
        'no-undef-init',
        'let a = undefined;',
        [
            "1:5 It's not necessary to initialize 'a' to undefined."
        ]
    ],
    [
        'no-undef-init',
        'var a = undefined;',
        [
            "1:5 It's not necessary to initialize 'a' to undefined."
        ]
    ],
    [
        'no-undef-init',
        'const a = undefined;',
        []
    ],
    [
        'no-undef-init',
        'let a;',
        []
    ],
    [
        'no-undef-init',
        'let a = null;',
        []
    ],
    [
        'no-undef-init',
        'let a = void 0;',
        []
    ],
    [
        'no-undef-init',
        'let a = 1, b = undefined, c = undefined;',
        [
            "1:12 It's not necessary to initialize 'b' to undefined.",
            "1:27 It's not necessary to initialize 'c' to undefined."
        ]
    ],
    [
        'no-undef-init',
        'let [a] = undefined;',
        [
            "1:5 It's not necessary to initialize '[a]' to undefined."
        ]
    ],
    [
        'no-undef-init',
        'let {a} = undefined;',
        [
            "1:5 It's not necessary to initialize '{a}' to undefined."
        ]
    ],
    [
        'no-undef-init',
        'let {a, b: [c]} = undefined;',
        [
            "1:5 It's not necessary to initialize '{a, b: [c]}' to undefined."
        ]
    ],
    [
        'no-undef-init',
        'function f(undefined) { let a = undefined; }',
        []
    ],
    [
        'no-undef-init',
        'function f() { var undefined; let a = undefined; }',
        []
    ],
    [
        'no-undef-init',
        'function f() { let a = undefined; var undefined; }',
        []
    ],
    [
        'no-undef-init',
        'function f() { let a = undefined; } function g() { var undefined; }',
        [
            "1:20 It's not necessary to initialize 'a' to undefined."
        ]
    ],
    [
        'no-undef-init',
        'let a = window.undefined;',
        []
    ],
    [
        'no-undef-init',
        'let a = (undefined);',
        [
            "1:5 It's not necessary to initialize 'a' to undefined."
        ]
    ],
    [
        'no-undef-init',
        'for (let i = undefined; i < 10; i++) {}',
        [
            "1:10 It's not necessary to initialize 'i' to undefined."
        ]
    ],
    [
        'no-undef-init',
        'for (var i = undefined; ;) {}',
        [
            "1:10 It's not necessary to initialize 'i' to undefined."
        ]
    ],
    [
        'no-undef-init',
        'let a = undefined.b;',
        []
    ],
    [
        'no-undef-init',
        'let a = /* c */ undefined;',
        [
            "1:5 It's not necessary to initialize 'a' to undefined."
        ]
    ],
    [
        'no-undef-init',
        'let {a,\n    b} = undefined;',
        [
            "1:5 It's not necessary to initialize '{a,\n    b}' to undefined."
        ]
    ],
    [
        'no-undef-init',
        'let undefinedValue = undefined;',
        [
            "1:5 It's not necessary to initialize 'undefinedValue' to undefined."
        ]
    ],
    [
        'no-undef-init',
        'let a = Undefined;',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres.go();',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\n{ using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nfunction f() { { using res = acquire(); res.go(); } }\nf();',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres = 1;',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres++;',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res = 1; }',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res.go(); }',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nfor (using res = acquire(); ;) { res.go(); break; }',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nusing res = obj.res;\nres.go();',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nusing res = arr[0];\nres.go();',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { await using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { for (await using res of list) { res.go(); } }',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nawait using res = acquire();\nres.go();',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nfor (const item of list) { using res = acquire(item); fns.push(() => res); }',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { fns.push(() => res); }',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nlet count = 0;\nfor (const item of list) { using res = acquire(item);' +
            ' fns.push(() => res.go(count)); count += 1; }',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nusing res = undefined;\nres?.go();',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nexport function f() { using res = acquire(); ' +
            'return res; }\nres.go();',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nexport function f(a) { if (a) { return 1; } else { using res = acquir' +
            'e(); return res.go(); } }',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { return 1; using res = acquire(); }',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nusing fn = function () {};\nfn();',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nres.go();\nusing res = acquire();',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { let res; { using inner = acquire(); res = inner' +
            '.go(); } return res; }',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nexport class C { static { using res = acquire(); res.go(); } }',
        []
    ],
    [
        'no-undef-init',
        '/* global acquire, list, fns, obj, arr */\nexport const f = async () => { await using res = acquire(); return re' +
            's.go(); };',
        []
    ],
    [
        'no-unexpected-multiline',
        'export const a = x\n(y);',
        [
            '2:1 Unexpected newline between function and ( of function call.'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = x\n[y];',
        [
            '2:1 Unexpected newline between object and [ of property access.'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = x\n`y`;',
        [
            '2:1 Unexpected newline between template tag and template literal.'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = x(\ny);',
        []
    ],
    [
        'no-unexpected-multiline',
        'export const a = x\n.y;',
        []
    ],
    [
        'no-unexpected-multiline',
        'export const a = (x)\n(y);',
        [
            '2:1 Unexpected newline between function and ( of function call.'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = x\n/* c */(y);',
        [
            '2:8 Unexpected newline between function and ( of function call.'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = x /* c\n */(y);',
        [
            '2:4 Unexpected newline between function and ( of function call.'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = x\n?.(y);',
        []
    ],
    [
        'no-unexpected-multiline',
        'export const a = (x\n)(y);',
        []
    ],
    [
        'no-unexpected-multiline',
        `export const a = x\n\`\${y}\`;`,
        [
            '2:1 Unexpected newline between template tag and template literal.'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = x.y\n`z`;',
        [
            '2:1 Unexpected newline between template tag and template literal.'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = x\n?.[y];',
        []
    ],
    [
        'no-unexpected-multiline',
        'export const a = x\n[y]\n[z];',
        [
            '2:1 Unexpected newline between object and [ of property access.',
            '3:1 Unexpected newline between object and [ of property access.'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = x\n/b/g;',
        [
            '2:1 Unexpected newline between numerator and division operator.'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = 1\n/b/g.test(c);',
        [
            '2:1 Unexpected newline between numerator and division operator.'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = x\n// c\n(y);',
        [
            '3:1 Unexpected newline between function and ( of function call.'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = new X\n(y);',
        []
    ],
    [
        'no-unexpected-multiline',
        'export const a = x // (c)\n(y);',
        [
            '2:1 Unexpected newline between function and ( of function call.'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = x /* ( */\n(y);',
        [
            '2:1 Unexpected newline between function and ( of function call.'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = x[y];',
        []
    ],
    [
        'no-unexpected-multiline',
        'export const a = x`y`;',
        []
    ],
    [
        'no-unexpected-multiline',
        'export const a = x\n/ y / z;',
        []
    ],
    [
        'no-unexpected-multiline',
        'export const a = x\n* y/g;',
        []
    ],
    [
        'no-unexpected-multiline',
        'export const a = x / y/g;',
        []
    ],
    [
        'no-unexpected-multiline',
        'export const a = (x\n/y)/g;',
        [
            '2:1 Unexpected newline between numerator and division operator.'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = (x / y)/g;',
        []
    ],
    [
        'no-unexpected-multiline',
        'export const a = (x\n/y)/2;',
        []
    ],
    [
        'no-unexpected-multiline',
        'export const a = x\n/y /g;',
        [
            '2:1 Unexpected newline between numerator and division operator.'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = ((x\n/y)) /g.z;',
        [
            '2:1 Unexpected newline between numerator and division operator.'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = (x\n/y) / (g);',
        []
    ],
    [
        'no-unexpected-multiline',
        'export const a = x\n/y /gx2;',
        []
    ],
    [
        'no-unexpected-multiline',
        'export const a = x // c\r(y);\r',
        [
            '2:1 Unexpected newline between function and ( of function call.'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = x // c\u2028[y];',
        [
            '2:1 Unexpected newline between object and [ of property access.'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = x // c\r(y);\nz(b);\n',
        [
            '2:1 Unexpected newline between function and ( of function call.'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = x(y); // c\rz(b); // d',
        []
    ],
    [
        'no-unexpected-multiline',
        'export const a = x /* c */\n/y/g;',
        [
            '2:1 Unexpected newline between numerator and division operator.'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = x // c\n/y/g;',
        [
            '2:1 Unexpected newline between numerator and division operator.'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = x /* c */ / y / g;',
        []
    ],
    [
        'no-unexpected-multiline',
        'export const a = x /* (\n */ (y);',
        [
            '2:5 Unexpected newline between function and ( of function call.'
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (a) { x(); }',
        [
            "1:19 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (a) { a = x(); }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1, b = 2; while (a < b) { a++; }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (a && x.y) { x(); }',
        [
            "1:19 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (a) { f(); } function f() { a = 0; }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1, b = 2; while (a || b) { a = 0; }',
        [
            "1:31 'b' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'for (let i = 0, n = 5; i < n;) { x(); }',
        [
            "1:24 'i' is not modified in this loop.",
            "1:28 'n' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'const a = 1; do { x(); } while (a);',
        [
            "1:33 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (a) { a.b = 1; }',
        [
            "1:19 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (a) { x(a); }',
        [
            "1:19 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (a()) { x(); }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (a.b) { x(); }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (a ? 1 : 0) { x(); }',
        [
            "1:19 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1, b = 1; while (a ? b : 0) { x(); }',
        [
            "1:26 'a' is not modified in this loop.",
            "1:30 'b' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; do { a--; } while (a);',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; for (; a;) { a = 0; }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; for (; a; a--) { x(); }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (a < (b = 1)) { x(); }',
        [
            "1:19 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (new X(a)) { x(); }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (a < x.y) { a.y++; }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (a) { [a] = [0]; }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (a) { ({a} = {}); }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (a) { for (a of x) { x(); } }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (a) { a += 1; }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'while (b) { x(); }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (a && a) { x(); }',
        [
            "1:19 'a' is not modified in this loop.",
            "1:24 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (a < 1 && b) { x(); }',
        [
            "1:19 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (typeof a) { x(); }',
        [
            "1:26 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        `let a = 1; while (\`\${a}\`) { x(); }`,
        [
            "1:22 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (a) { function g() { a = 0; } g(); }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (a) { const g = () => { a = 0; }; g(); }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (a || x()) { x(); }',
        [
            "1:19 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (a && yield1) { x(); }',
        [
            "1:19 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (await a) { x(); }',
        [
            "1:25 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (a?.()) { x(); }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (a < 1) { x(); } a = 2;',
        [
            "1:19 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while ((a, b)) { x(); }',
        [
            "1:20 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (a = 1) { x(); }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'for (;;) { break; }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nfor (a = 0; a < 10;) { f(); }',
        [
            "2:13 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nfor (; a < 10;) { a++; }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nfor (let b = a++; a < 10;) { f(b); }',
        [
            "2:19 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nwhile (a) { f(() => { a = 0; }); }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nconst g = () => { a = 0; };\nwhile (a) { g(); }',
        [
            "3:8 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nfunction g() { a = 0; }\nwhile (a) { g(); }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nfunction g() { a = 0; }\nwhile (a) { f(); }',
        [
            "3:8 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nfunction g() { return () => { a = 0; }; }\nwhile (a) { g()(); }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nexport default function () { a = 0; }\nwhile (a) { f(); }',
        [
            "3:8 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nwhile (a < b) { b++; }',
        [
            "2:8 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nlet b = 2;\nwhile (a < b) { f(); }',
        [
            "3:8 'a' is not modified in this loop.",
            "3:12 'b' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nwhile (a < f()) { g(); }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nwhile (a < b.c) { g(); }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nwhile (a ? b : c) { b++; }',
        [
            "2:8 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nwhile (a && b) { b++; }',
        [
            "2:8 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nwhile (!a) { f(); }',
        [
            "2:9 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nwhile (a.b) { f(); }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nwhile (f(a)) { g(); }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        `let a = 1;\nwhile (\`\${a}\`) { g(); }`,
        [
            "2:11 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        `let a = 1;\nwhile (tag\`\${a}\`) { g(); }`,
        [
            "2:14 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nwhile ((a = 2)) { g(); }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\ndo { f(); } while (a);',
        [
            "2:20 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'while (window) { f(); }',
        [
            "1:8 'window' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'while (undeclared) { f(); }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'for (;;) { f(); }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'var a = 1;\nwhile (a) { var a = 0; }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nwhile (a < (() => b)) { b++; }',
        [
            "2:8 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nwhile (a < new X()) { f(); }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'export function* f(a) {\n    while (a < (yield)) { g(); }\n}',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nwhile (a < tag`b`) { f(); }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nwhile (a < (() => b.c)) { f(); }',
        [
            "2:8 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nwhile (a < class { static b = c.d; }) { f(); }',
        [
            "2:8 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'for (let i = 0; i < 3; i++) { f(); }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'export function f() {\n    for (let i = 0; i < 3;) { f(); }\n}',
        [
            "2:21 'i' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nwhile (a in {b: 1}) { f(); }',
        [
            "2:8 'a' is not modified in this loop."
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nlet b = 2;\nlet c = 3;\nwhile (a < b + c) { a++; }',
        []
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1;\nlet b = 2;\nlet c = 3;\nwhile (a ? b : c) { b++; }',
        []
    ],
    [
        'no-unneeded-ternary',
        'const a = b ? true : false;',
        [
            '1:11 Unnecessary use of boolean literals in conditional expression.'
        ]
    ],
    [
        'no-unneeded-ternary',
        'const a = b ? false : true;',
        [
            '1:11 Unnecessary use of boolean literals in conditional expression.'
        ]
    ],
    [
        'no-unneeded-ternary',
        'const a = b ? true : true;',
        [
            '1:11 Unnecessary use of boolean literals in conditional expression.'
        ]
    ],
    [
        'no-unneeded-ternary',
        'const a = b ? false : false;',
        [
            '1:11 Unnecessary use of boolean literals in conditional expression.'
        ]
    ],
    [
        'no-unneeded-ternary',
        'const a = b ? 1 : 0;',
        []
    ],
    [
        'no-unneeded-ternary',
        'const a = b ? true : c;',
        []
    ],
    [
        'no-unneeded-ternary',
        'const a = b ? c : false;',
        []
    ],
    [
        'no-unneeded-ternary',
        'const a = b ? b : c;',
        []
    ],
    [
        'no-unneeded-ternary',
        'const a = x === 1 ? true : false;',
        [
            '1:11 Unnecessary use of boolean literals in conditional expression.'
        ]
    ],
    [
        'no-unneeded-ternary',
        'const a = f() ? false : true;',
        [
            '1:11 Unnecessary use of boolean literals in conditional expression.'
        ]
    ],
    [
        'no-unneeded-ternary',
        'const a = b ? (c ? true : false) : false;',
        [
            '1:16 Unnecessary use of boolean literals in conditional expression.'
        ]
    ],
    [
        'no-unneeded-ternary',
        'const a = b ? !0 : !1;',
        []
    ],
    [
        'no-unneeded-ternary',
        "const a = b ? 'true' : 'false';",
        []
    ],
    [
        'no-unneeded-ternary',
        'const a = b\n    ? true\n    : false;',
        [
            '1:11 Unnecessary use of boolean literals in conditional expression.'
        ]
    ],
    [
        'no-unreachable',
        'export function f() { return 1; x(); }',
        [
            '1:33 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'export function f() { throw new Error(); x(); y(); }',
        [
            '1:42 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'export function f() { return 1; function g() {} }',
        []
    ],
    [
        'no-unreachable',
        'export function f() { return 1; var a; }',
        []
    ],
    [
        'no-unreachable',
        'export function f() { return 1; var a = 1; }',
        [
            '1:33 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'while (true) { break; x(); }',
        [
            '1:23 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'export function f() { while (true) { x(); } y(); }',
        [
            '1:45 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'export function f() { for (;;) { if (x) { break; } } y(); }',
        []
    ],
    [
        'no-unreachable',
        'export function f(a) { if (a) { return 1; } else { return 2; } x(); }',
        [
            '1:64 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'export function f(a) { switch (a) { default: return 1; } x(); }',
        [
            '1:58 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'export function f(a) { try { return 1; } finally { x(); } y(); }',
        [
            '1:59 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'export function f(a) { try { return 1; } catch { x(); } y(); }',
        []
    ],
    [
        'no-unreachable',
        'export function f(a) { do { return 1; } while (a); y(); }',
        [
            '1:52 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'export function f(a) { a: { break a; } y(); }',
        []
    ],
    [
        'no-unreachable',
        'export function f(a) { a: while (true) { while (true) { break a; } } y(); }',
        []
    ],
    [
        'no-unreachable',
        'export function f(a) { switch (a) { case 1: break; x(); default: } }',
        [
            '1:52 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'export function f() { return; ; }',
        []
    ],
    [
        'no-unreachable',
        'export function f() { return; class A {} }',
        [
            '1:31 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'export function f() { return; let a = 1; }',
        [
            '1:31 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'export function f() { return; let a; }',
        [
            '1:31 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'export function f(a) { for (;;) { continue; x(); } }',
        [
            '1:45 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'export function f(a) { switch (a) { case 1: return; default: return; } x(); }',
        [
            '1:72 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'export function f(a) { switch (a) { case 1: return; } x(); }',
        []
    ],
    [
        'no-unreachable',
        'export function f(a) { try { throw a; } catch { return; } x(); }',
        [
            '1:59 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'export function f(a) { try { x(); } finally { return; } y(); }',
        [
            '1:57 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'export function f(a) { b: { if (a) { break b; } return; } x(); }',
        []
    ],
    [
        'no-unreachable',
        'export function f(a) { while (a) { return; } x(); }',
        []
    ],
    [
        'no-unreachable',
        'export function f(a) { do { continue; } while (a); x(); }',
        []
    ],
    [
        'no-unreachable',
        'export function f(a) { do { break; } while (true); x(); }',
        []
    ],
    [
        'no-unreachable',
        'export function f(a) { for (const b of a) { return b; } x(); }',
        []
    ],
    [
        'no-unreachable',
        'export function f(a) { for (const b in a) { return b; } x(); }',
        []
    ],
    [
        'no-unreachable',
        'export function f(a) { b: for (;;) { for (;;) { continue b; } } x(); }',
        [
            '1:65 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'export function f(a) { b: for (;;) { for (;;) { break b; } } x(); }',
        []
    ],
    [
        'no-unreachable',
        'export function f(a) { if (a) { return; } else if (a) { return; } else { throw a; } x(); }',
        [
            '1:85 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'export function f(a) { while (true) { if (a) { break; } } x(); }',
        []
    ],
    [
        'no-unreachable',
        'export function f(a) { b: while (true) { a(); } x(); }',
        [
            '1:49 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'export function f(a) { b: { break b; } x(); }',
        []
    ],
    [
        'no-unreachable',
        'export function f(a) { return; x(); y(); }\nexport function g() { return; z(); }',
        [
            '1:32 Unreachable code.',
            '2:31 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'export function f(a) { return; var b = 1, c; }',
        [
            '1:32 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'export function f(a) { for (;;) { switch (a) { default: break; } } x(); }',
        [
            '1:68 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'export function f(a) { for (;;) { switch (a) { default: continue; } } x(); }',
        [
            '1:71 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'export function f(a) { b: { try { break b; } finally { a(); } } x(); }',
        []
    ],
    [
        'no-unreachable',
        'export function f(a) { b: for (;;) { const g = () => { c: for (;;) { break c; } }; g(); } x(); }',
        [
            '1:91 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'export function f(a) { while (1) { a(); } x(); }',
        [
            '1:43 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        'export function f(a) { for (;;) { class C { m() { for (;;) { break; } } } a(C); } x(); }',
        [
            '1:83 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres.go();',
        []
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();',
        []
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\n{ using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nfunction f() { { using res = acquire(); res.go(); } }\nf();',
        []
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres = 1;',
        []
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres++;',
        []
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res = 1; }',
        []
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res.go(); }',
        []
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nfor (using res = acquire(); ;) { res.go(); break; }',
        []
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nusing res = obj.res;\nres.go();',
        []
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nusing res = arr[0];\nres.go();',
        []
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { await using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { for (await using res of list) { res.go(); } }',
        []
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nawait using res = acquire();\nres.go();',
        []
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nfor (const item of list) { using res = acquire(item); fns.push(() => res); }',
        []
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { fns.push(() => res); }',
        []
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nlet count = 0;\nfor (const item of list) { using res = acquire(item);' +
            ' fns.push(() => res.go(count)); count += 1; }',
        []
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nusing res = undefined;\nres?.go();',
        []
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nexport function f() { using res = acquire(); ' +
            'return res; }\nres.go();',
        []
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nexport function f(a) { if (a) { return 1; } else { using res = acquir' +
            'e(); return res.go(); } }',
        []
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { return 1; using res = acquire(); }',
        [
            '2:33 Unreachable code.'
        ]
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nusing fn = function () {};\nfn();',
        []
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nres.go();\nusing res = acquire();',
        []
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { let res; { using inner = acquire(); res = inner' +
            '.go(); } return res; }',
        []
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nexport class C { static { using res = acquire(); res.go(); } }',
        []
    ],
    [
        'no-unreachable',
        '/* global acquire, list, fns, obj, arr */\nexport const f = async () => { await using res = acquire(); return re' +
            's.go(); };',
        []
    ],
    [
        'no-unreachable',
        'export function fn(items, cond) {\n    let count = 0;\n    outer: do {\n        for (const item of items) {\n' +
            '            count += item;\n            continue outer;\n        }\n        return -1;\n    } while (cond());\n' +
            '    return count;\n}',
        []
    ],
    [
        'no-unreachable',
        'export function fn(items) {\n    a: b: do {\n        for (const item of items) {\n            continue a;\n        }\n' +
            '        return -1;\n    } while (items.pop());\n    return 1;\n}',
        []
    ],
    [
        'no-unreachable',
        'export function fn(items) {\n    a: do {\n        b: for (const item of items) {\n            continue b;\n        }\n' +
            '        return -1;\n    } while (items.pop());\n    return 1;\n}',
        [
            '8:5 Unreachable code.'
        ]
    ],
    [
        'no-unreachable-loop',
        'while (x) { break; }',
        [
            '1:1 Invalid loop. Its body allows only one iteration.'
        ]
    ],
    [
        'no-unreachable-loop',
        'for (;;) { return; }',
        [
            "1:12 (parse) Parsing error: 'return' outside of function"
        ]
    ],
    [
        'no-unreachable-loop',
        'do { break; } while (x);',
        [
            '1:1 Invalid loop. Its body allows only one iteration.'
        ]
    ],
    [
        'no-unreachable-loop',
        'while (x) { if (y) { continue; } break; }',
        []
    ],
    [
        'no-unreachable-loop',
        'for (const a of x) { break; }',
        [
            '1:1 Invalid loop. Its body allows only one iteration.'
        ]
    ],
    [
        'no-unreachable-loop',
        'for (const a in x) { return a; }',
        [
            "1:22 (parse) Parsing error: 'return' outside of function"
        ]
    ],
    [
        'no-unreachable-loop',
        'while (x) { if (y) { break; } }',
        []
    ],
    [
        'no-unreachable-loop',
        'a: while (x) { while (y) { continue a; } break; }',
        [
            '1:16 Invalid loop. Its body allows only one iteration.'
        ]
    ],
    [
        'no-unreachable-loop',
        'while (x) { throw new Error(); }',
        [
            '1:1 Invalid loop. Its body allows only one iteration.'
        ]
    ],
    [
        'no-unreachable-loop',
        'for (let i = 0; i < 1; i++) { break; }',
        [
            '1:1 Invalid loop. Its body allows only one iteration.'
        ]
    ],
    [
        'no-unreachable-loop',
        'while (x) { if (y) { continue; } else { return; } }',
        [
            "1:41 (parse) Parsing error: 'return' outside of function"
        ]
    ],
    [
        'no-unreachable-loop',
        'while (x) { switch (y) { default: break; } break; }',
        [
            '1:1 Invalid loop. Its body allows only one iteration.'
        ]
    ],
    [
        'no-unreachable-loop',
        'while (x) { try { continue; } finally { break; } }',
        []
    ],
    [
        'no-unreachable-loop',
        'do { if (x) { continue; } break; } while (x);',
        []
    ],
    [
        'no-unreachable-loop',
        'while (x) { const f = () => { while (y) { continue; } }; break; }',
        [
            '1:1 Invalid loop. Its body allows only one iteration.'
        ]
    ],
    [
        'no-unreachable-loop',
        'a: while (x) { b: while (y) { continue a; } }',
        [
            '1:19 Invalid loop. Its body allows only one iteration.'
        ]
    ],
    [
        'no-unreachable-loop',
        'while (x) { a: { break a; } break; }',
        [
            '1:1 Invalid loop. Its body allows only one iteration.'
        ]
    ],
    [
        'no-unreachable-loop',
        'for (;;) { for (;;) { continue; } }',
        [
            '1:1 Invalid loop. Its body allows only one iteration.'
        ]
    ],
    [
        'no-unreachable-loop',
        'for (;;) { break; }',
        [
            '1:1 Invalid loop. Its body allows only one iteration.'
        ]
    ],
    [
        'no-unreachable-loop',
        'for (const a in x) { return; }',
        [
            "1:22 (parse) Parsing error: 'return' outside of function"
        ]
    ],
    [
        'no-unreachable-loop',
        'for (const a of x) { if (a) { continue; } break; }',
        []
    ],
    [
        'no-unreachable-loop',
        'for (const a of x) { f(a); }',
        []
    ],
    [
        'no-unreachable-loop',
        'a: for (const b of x) { for (;;) { continue a; } }',
        [
            '1:25 Invalid loop. Its body allows only one iteration.'
        ]
    ],
    [
        'no-unreachable-loop',
        'for (const a in x) { break; }',
        [
            '1:1 Invalid loop. Its body allows only one iteration.'
        ]
    ],
    [
        'no-unreachable-loop',
        'a: b: for (const x of y) { if (x) { continue a; } break; }',
        []
    ],
    [
        'no-unreachable-loop',
        'a: b: for (const x of y) { if (x) { continue b; } break; }',
        []
    ],
    [
        'no-unreachable-loop',
        'a: b: for (const x of y) { if (x) { break a; } break; }',
        [
            '1:7 Invalid loop. Its body allows only one iteration.'
        ]
    ],
    [
        'no-unresolved-import',
        "import {alpha, beta} from './lib.js';\nexport {alpha, beta};",
        []
    ],
    [
        'no-unresolved-import',
        "import {alpha, gamma} from './lib.js';\nexport {alpha, gamma};",
        [
            "1:16 'gamma' is not exported by './lib.js'."
        ]
    ],
    [
        'no-unresolved-import',
        "import {gamma as delta, alpha as other} from './lib.js';\nexport {delta, other};",
        [
            "1:9 'gamma' is not exported by './lib.js'."
        ]
    ],
    [
        'no-unresolved-import',
        "import {'not a name' as delta} from './lib.js';\nexport {delta};",
        [
            "1:9 'not a name' is not exported by './lib.js'."
        ]
    ],
    [
        'no-unresolved-import',
        "import {alpha} from '../lib.js';\nexport {alpha};",
        []
    ],
    [
        'no-unresolved-import',
        "import lib from './lib.js';\nexport {lib};",
        [
            "1:8 No default export found in './lib.js'."
        ]
    ],
    [
        'no-unresolved-import',
        "import {default as lib} from './lib.js';\nexport {lib};",
        [
            "1:9 No default export found in './lib.js'."
        ]
    ],
    [
        'no-unresolved-import',
        "import main, {alpha} from './main.js';\nexport {main, alpha};",
        []
    ],
    [
        'no-unresolved-import',
        "import main, {beta} from './main.js';\nexport {main, beta};",
        [
            "1:15 'beta' is not exported by './main.js'."
        ]
    ],
    [
        'no-unresolved-import',
        "import {default as main} from './main.js';\nexport {main};",
        []
    ],
    [
        'no-unresolved-import',
        "import * as lib from './lib.js';\nexport {lib};",
        []
    ],
    [
        'no-unresolved-import',
        "import * as lib from './missing.js';\nexport {lib};",
        [
            "1:22 Unable to resolve path to module './missing.js'."
        ]
    ],
    [
        'no-unresolved-import',
        "import './lib.js';",
        []
    ],
    [
        'no-unresolved-import',
        "import './missing.js';",
        [
            "1:8 Unable to resolve path to module './missing.js'."
        ]
    ],
    [
        'no-unresolved-import',
        "import {alpha} from './missing.js';\nexport {alpha};",
        [
            "1:21 Unable to resolve path to module './missing.js'."
        ]
    ],
    [
        'no-unresolved-import',
        "import {alpha} from '../missing.js';\nexport {alpha};",
        [
            "1:21 Unable to resolve path to module '../missing.js'."
        ]
    ],
    [
        'no-unresolved-import',
        "import {alpha, gamma} from './unknown.js';\nexport {alpha, gamma};",
        []
    ],
    [
        'no-unresolved-import',
        "import data, {gamma} from './data.json' with {type: 'json'};\nexport {data, gamma};",
        []
    ],
    [
        'no-unresolved-import',
        "import {alpha} from './lib.js?version=2';\nimport {beta} from './lib.js#hash';\nexport {alpha, beta};",
        []
    ],
    [
        'no-unresolved-import',
        "import {gamma} from './lib.js?version=2';\nimport {delta} from './missing.js#hash';\nexport {gamma, delta};",
        [
            "1:9 'gamma' is not exported by './lib.js?version=2'.",
            "2:21 Unable to resolve path to module './missing.js#hash'."
        ]
    ],
    [
        'no-unresolved-import',
        "import {gamma} from 'lib';\nimport {delta} from '/lib.js';\nimport {readFile} from 'node:fs';\nexport {gamma, de" +
            'lta, readFile};',
        []
    ],
    [
        'no-unresolved-import',
        "import {gamma} from '.lib.js';\nimport {delta} from '.../lib.js';\nimport {other} from 'https://example.com/lib." +
            "js';\nexport {gamma, delta, other};",
        []
    ],
    [
        'no-unresolved-import',
        "export {alpha, beta} from './lib.js';",
        []
    ],
    [
        'no-unresolved-import',
        "export {alpha, gamma} from './lib.js';",
        [
            "1:16 'gamma' is not exported by './lib.js'."
        ]
    ],
    [
        'no-unresolved-import',
        "export {alpha as gamma, 'not a name' as delta} from './lib.js';",
        [
            "1:25 'not a name' is not exported by './lib.js'."
        ]
    ],
    [
        'no-unresolved-import',
        "export {default} from './lib.js';\nexport {default as main} from './main.js';",
        [
            "1:9 No default export found in './lib.js'."
        ]
    ],
    [
        'no-unresolved-import',
        "export {alpha} from './missing.js';",
        [
            "1:21 Unable to resolve path to module './missing.js'."
        ]
    ],
    [
        'no-unresolved-import',
        "export * from './lib.js';\nexport * as lib from './lib.js';",
        []
    ],
    [
        'no-unresolved-import',
        "export * from './missing.js';\nexport * as lib from '../missing.js';",
        [
            "1:15 Unable to resolve path to module './missing.js'.",
            "2:22 Unable to resolve path to module '../missing.js'."
        ]
    ],
    [
        'no-unresolved-import',
        'const alpha = 1;\nconst gamma = 2;\nexport {alpha, gamma};\nexport const delta = 3;',
        []
    ],
    [
        'no-unresolved-import',
        "export const lib = await import('./lib.js');",
        []
    ],
    [
        'no-unresolved-import',
        "export const lib = await import('./missing.js');",
        [
            "1:33 Unable to resolve path to module './missing.js'."
        ]
    ],
    [
        'no-unresolved-import',
        "export const lib = await import('./missing.js', {'with': {'type': 'json'}});",
        [
            "1:33 Unable to resolve path to module './missing.js'."
        ]
    ],
    [
        'no-unresolved-import',
        `export const load = (name) => import(name);\nexport const loadPath = (name) => import(\`./\${name}.js\`);\nexport c` +
            `onst loadLib = () => import('lib');`,
        []
    ],
    [
        'no-unsafe-finally',
        'export function f() { try { x(); } finally { return 1; } }',
        [
            '1:46 Unsafe usage of ReturnStatement.'
        ]
    ],
    [
        'no-unsafe-finally',
        'export function f() { try { x(); } finally { throw new Error(); } }',
        [
            '1:46 Unsafe usage of ThrowStatement.'
        ]
    ],
    [
        'no-unsafe-finally',
        'export function f() { while (x) { try { x(); } finally { break; } } }',
        [
            '1:58 Unsafe usage of BreakStatement.'
        ]
    ],
    [
        'no-unsafe-finally',
        'export function f() { try { x(); } finally { while (x) { break; } } }',
        []
    ],
    [
        'no-unsafe-finally',
        'export function f() { try { x(); } finally { const g = () => { return 1; }; g(); } }',
        []
    ],
    [
        'no-unsafe-finally',
        'export function f() { a: try { x(); } finally { break a; } }',
        [
            '1:49 Unsafe usage of BreakStatement.'
        ]
    ],
    [
        'no-unsafe-finally',
        'export function f() { try { x(); } finally { a: { break a; } } }',
        []
    ],
    [
        'no-unsafe-finally',
        'export function f() { while (x) { try { x(); } finally { continue; } } }',
        [
            '1:58 Unsafe usage of ContinueStatement.'
        ]
    ],
    [
        'no-unsafe-finally',
        'export function f() { try { x(); } finally { switch (x) { default: break; } } }',
        []
    ],
    [
        'no-unsafe-finally',
        'export function f() { try { x(); } finally { for (;;) { continue; } } }',
        []
    ],
    [
        'no-unsafe-finally',
        'export function f() { a: while (x) { try { x(); } finally { continue a; } } }',
        [
            '1:61 Unsafe usage of ContinueStatement.'
        ]
    ],
    [
        'no-unsafe-finally',
        'export function f() { try { x(); } finally { class A { m() { return 1; } } x(A); } }',
        []
    ],
    [
        'no-unsafe-finally',
        'export function f() { try { x(); } finally { a: while (x) { break a; } } }',
        []
    ],
    [
        'no-unsafe-finally',
        'export function f() { a: while (x) { try { x(); } finally { b: { break a; } } } }',
        [
            '1:66 Unsafe usage of BreakStatement.'
        ]
    ],
    [
        'no-unsafe-finally',
        'export function f() { try { x(); } finally { function g() { return 1; } x(g); } }',
        []
    ],
    [
        'no-unsafe-finally',
        'throw new Error();',
        []
    ],
    [
        'no-unsafe-finally',
        'export function f() { throw new Error(); }',
        []
    ],
    [
        'no-unsafe-finally',
        'export function f() { try { x(); } finally { while (x) { return 1; } } }',
        [
            '1:58 Unsafe usage of ReturnStatement.'
        ]
    ],
    [
        'no-unsafe-finally',
        'export function f() { try { return 1; } finally { x(); } }',
        []
    ],
    [
        'no-unsafe-finally',
        'export function f() { try { x(); } finally { try { x(); } finally { return 1; } } }',
        [
            '1:69 Unsafe usage of ReturnStatement.'
        ]
    ],
    [
        'no-unsafe-negation',
        'if (!a in b) { x(); }',
        [
            "1:5 Unexpected negating the left operand of 'in' operator."
        ]
    ],
    [
        'no-unsafe-negation',
        'if (!a instanceof b) { x(); }',
        [
            "1:5 Unexpected negating the left operand of 'instanceof' operator."
        ]
    ],
    [
        'no-unsafe-negation',
        'if (!(a in b)) { x(); }',
        []
    ],
    [
        'no-unsafe-negation',
        'if ((!a) in b) { x(); }',
        []
    ],
    [
        'no-unsafe-negation',
        'if (!a < b) { x(); }',
        []
    ],
    [
        'no-unsafe-negation',
        'if (!(a) in b) { x(); }',
        [
            "1:5 Unexpected negating the left operand of 'in' operator."
        ]
    ],
    [
        'no-unsafe-negation',
        'if (! a instanceof b) { x(); }',
        [
            "1:5 Unexpected negating the left operand of 'instanceof' operator."
        ]
    ],
    [
        'no-unsafe-negation',
        'if (typeof a in b) { x(); }',
        []
    ],
    [
        'no-unsafe-optional-chaining',
        '(x?.y)();',
        [
            "1:2 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        '(x?.y).z;',
        [
            "1:2 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        'new (x?.y)();',
        [
            "1:6 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        '[...x?.y];',
        [
            "1:5 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        'const {a} = x?.y; a;',
        [
            "1:13 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        'for (const a of x?.y) { a(); }',
        [
            "1:17 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        'x?.y();',
        []
    ],
    [
        'no-unsafe-optional-chaining',
        'x?.y.z;',
        []
    ],
    [
        'no-unsafe-optional-chaining',
        '(x?.y)?.z;',
        []
    ],
    [
        'no-unsafe-optional-chaining',
        'f(...x?.y);',
        [
            "1:6 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        'const b = {...x?.y}; b;',
        []
    ],
    [
        'no-unsafe-optional-chaining',
        '(x ? y?.z : w)();',
        [
            "1:6 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        '(x && y?.z)();',
        [
            "1:7 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        '(x || y?.z)();',
        [
            "1:7 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        'class A extends x?.y {} A;',
        [
            "1:17 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        '[a] = x?.y;',
        [
            "1:7 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        'x in y?.z;',
        [
            "1:6 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        '(x?.y)`z`;',
        [
            "1:2 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        '(await x?.y)();',
        [
            "1:8 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        '(x, y?.z)();',
        [
            "1:5 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        '(x?.y)[z];',
        [
            "1:2 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        '(x?.y)++;',
        [
            '1:2 (parse) Parsing error: Optional chaining cannot appear in left-hand side'
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        'new (x?.y.z)();',
        [
            "1:6 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        'for (const a in x?.y) { a(); }',
        []
    ],
    [
        'no-unsafe-optional-chaining',
        '[...(x?.y)];',
        [
            "1:6 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        'export function f({a} = x?.y) { return a; }',
        [
            "1:25 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        'export function f([a] = x?.y) { return a; }',
        [
            "1:25 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        'export function f(a = x?.y) { return a; }',
        []
    ],
    [
        'no-unsafe-optional-chaining',
        'x instanceof y?.z;',
        [
            "1:14 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        '(x ?? y?.z)();',
        [
            "1:7 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        '(x ?? y?.z).a;',
        [
            "1:7 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        'export const C = class extends x?.y {};',
        [
            "1:32 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        'export const C = class {};',
        []
    ],
    [
        'no-unsafe-optional-chaining',
        '({a} = x?.y);',
        [
            "1:8 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        '(x?.y)?.();',
        []
    ],
    [
        'no-unsafe-optional-chaining',
        'with1 = (x?.y);',
        []
    ],
    [
        'no-unsafe-optional-chaining',
        '(x?.y).z = 1;',
        [
            "1:2 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        'export async function f() { return (await x?.y).z; }',
        [
            "1:43 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        '(x?.y.z)();',
        [
            "1:2 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        '(x?.y)?.z();',
        []
    ],
    [
        'no-unsafe-optional-chaining',
        '(x ? y : z?.w)();',
        [
            "1:10 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        '(x?.y && z)();',
        [
            "1:2 Unsafe usage of optional chaining. If it short-circuits with 'undefined' the evaluation will throw TypeError."
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        '(x?.y || z)();',
        []
    ],
    [
        'no-unsafe-optional-chaining',
        'const a = x?.y; a;',
        []
    ],
    [
        'no-unsafe-optional-chaining',
        'x + y?.z;',
        []
    ],
    [
        'no-unused-expressions',
        'x;',
        [
            '1:1 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        'x.y;',
        [
            '1:1 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        'x + 1;',
        [
            '1:1 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        'x();',
        []
    ],
    [
        'no-unused-expressions',
        'x = 1;',
        []
    ],
    [
        'no-unused-expressions',
        'x++;',
        []
    ],
    [
        'no-unused-expressions',
        'delete x.y;',
        []
    ],
    [
        'no-unused-expressions',
        'void x;',
        []
    ],
    [
        'no-unused-expressions',
        'x && x();',
        [
            '1:1 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        'x ? y() : z();',
        [
            '1:1 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        '`x`;',
        [
            '1:1 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        'x`y`;',
        [
            '1:1 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        '"use strict";',
        []
    ],
    [
        'no-unused-expressions',
        'x?.y;',
        [
            '1:1 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        'x?.y();',
        []
    ],
    [
        'no-unused-expressions',
        'new X();',
        []
    ],
    [
        'no-unused-expressions',
        'export async function f() { await x; }',
        []
    ],
    [
        'no-unused-expressions',
        'x(), y();',
        [
            '1:1 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        'export function f() { "use strict"; return 1; }',
        []
    ],
    [
        'no-unused-expressions',
        '(function () {});',
        [
            '1:1 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        'x ?? y();',
        [
            '1:1 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        'x || y;',
        [
            '1:1 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        '-x;',
        [
            '1:1 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        '!x();',
        [
            '1:1 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        'x?.();',
        []
    ],
    [
        'no-unused-expressions',
        'typeof x;',
        [
            '1:1 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        '(x, y);',
        [
            '1:1 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        'x ? y : z;',
        [
            '1:1 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        '(x(), y());',
        [
            '1:1 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        'new.target;',
        [
            "1:1 (parse) Parsing error: 'new.target' can only be used in functions and class static block"
        ]
    ],
    [
        'no-unused-expressions',
        'export function f() { new.target; }',
        [
            '1:23 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        '"a"; "use strict";',
        []
    ],
    [
        'no-unused-expressions',
        'export function f() { "a"; "use strict"; x(); "b"; }',
        [
            '1:47 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        'class A { static { "use strict"; } } A;',
        [
            '1:20 Expected an assignment or function call and instead saw an expression.',
            '1:38 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        'import("x");',
        []
    ],
    [
        'no-unused-expressions',
        'x = y, z;',
        [
            '1:1 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        'export async function* f() { yield x; }',
        []
    ],
    [
        'no-unused-expressions',
        '/x/;',
        [
            '1:1 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        'this;',
        [
            '1:1 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        'super.x;',
        [
            "1:1 (parse) Parsing error: 'super' keyword outside a method"
        ]
    ],
    [
        'no-unused-expressions',
        'class B extends A { m() { super.x; } } B;',
        [
            '1:27 Expected an assignment or function call and instead saw an expression.',
            '1:40 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        'void 0;',
        []
    ],
    [
        'no-unused-expressions',
        'void x();',
        []
    ],
    [
        'no-unused-expressions',
        'x && y && z();',
        [
            '1:1 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        'x && (y = 1);',
        [
            '1:1 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-expressions',
        'x ?? (y = 1);',
        [
            '1:1 Expected an assignment or function call and instead saw an expression.'
        ]
    ],
    [
        'no-unused-labels',
        'a: { x(); }',
        [
            "1:1 'a:' is defined but never used."
        ]
    ],
    [
        'no-unused-labels',
        'a: while (x) { break a; }',
        []
    ],
    [
        'no-unused-labels',
        'a: while (x) { continue a; }',
        []
    ],
    [
        'no-unused-labels',
        'a: while (x) { break; }',
        [
            "1:1 'a:' is defined but never used."
        ]
    ],
    [
        'no-unused-labels',
        'a: for (;;) { break a; }',
        []
    ],
    [
        'no-unused-labels',
        'a: b: for (;;) { break b; }',
        [
            "1:1 'a:' is defined but never used."
        ]
    ],
    [
        'no-unused-labels',
        'a: { b: { break a; } }',
        [
            "1:6 'b:' is defined but never used."
        ]
    ],
    [
        'no-unused-labels',
        'a: { function f() { b: { break b; } } f(); }',
        [
            "1:1 'a:' is defined but never used."
        ]
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a = 1; }',
        [
            "1:18 '#a' is defined but never used."
        ]
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a = 1; m() { return this.#a; } }',
        []
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a() {} }',
        [
            "1:18 '#a' is defined but never used."
        ]
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a = 1; m() { this.#a = 2; } }',
        [
            "1:18 '#a' is defined but never used."
        ]
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a = 1; m() { return #a in this; } }',
        []
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a = 1; m() { this.#a += 2; } }',
        [
            "1:18 '#a' is defined but never used."
        ]
    ],
    [
        'no-unused-private-class-members',
        'export class A { get #a() { return 1; } m() { return this.#a; } }',
        []
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a; m() { class B { m() { return this.#a; } } return B; } }',
        []
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a; m() { [this.#a] = [1]; } }',
        [
            "1:18 '#a' is defined but never used."
        ]
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a; m() { this.#a++; } }',
        [
            "1:18 '#a' is defined but never used."
        ]
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a; m() { return this.#a?.b; } }',
        []
    ],
    [
        'no-unused-private-class-members',
        'export class A { static #a; static m() { return A.#a; } }',
        []
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a() {} m() { this.#a(); } }',
        []
    ],
    [
        'no-unused-private-class-members',
        'export class A { set #a(v) { v; } m() { this.#a = 1; } }',
        []
    ],
    [
        'no-unused-private-class-members',
        'export class A { get #a() { return 1; } }',
        [
            "1:22 '#a' is defined but never used."
        ]
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a; m() { ({x: this.#a} = {}); } }',
        [
            "1:18 '#a' is defined but never used."
        ]
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a; m() { [...this.#a] = []; } }',
        [
            "1:18 '#a' is defined but never used."
        ]
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a; m() { for (this.#a of []) { x(); } } }',
        [
            "1:18 '#a' is defined but never used."
        ]
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a; m() { ({...this.#a} = {}); } }',
        [
            "1:18 '#a' is defined but never used."
        ]
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a; m() { [this.#a = 1] = []; } }',
        [
            "1:18 '#a' is defined but never used."
        ]
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a; m() { return this.#a ||= 1; } }',
        []
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a; m() { return (this.#a = 1); } }',
        [
            "1:18 '#a' is defined but never used."
        ]
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a; m() { return this.#a++; } }',
        []
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a; m() { return this.#a += 1; } }',
        []
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a; m() { this.#a += 1, x(); } }',
        []
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a; m() { for (;; this.#a++) { x(); } } }',
        []
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a; static m(o) { return #a in o; } }',
        []
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a; m() { delete this.x; } n() { return this.#a; } }',
        []
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a; #b; m() { return this.#a; } }',
        [
            "1:22 '#b' is defined but never used."
        ]
    ],
    [
        'no-unused-private-class-members',
        'export class A { static { x(); } }',
        []
    ],
    [
        'no-unused-private-class-members',
        'export class A { set #a(v) { x(v); } get #a() { return 1; } m() { this.#a = 1; } }',
        []
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a; m(o) { const {[#a in o]: b} = o; return b; } }',
        []
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a; m() { this.#a || x(); } }',
        []
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a; m() { this.x = this.#a; } }',
        []
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a; m() { return {x: this.#a}; } }',
        []
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a; m(b = this.#a) { return b; } }',
        []
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a; m() { for (this.#a in {}) { x(); } } }',
        [
            "1:18 '#a' is defined but never used."
        ]
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a; m() { for (const b of this.#a) { x(b); } } }',
        []
    ],
    [
        'no-unused-private-class-members',
        "export class A { #k = 'k'; m(foo) { const {[this.#k]: a} = foo; return a; } }",
        []
    ],
    [
        'no-unused-private-class-members',
        "export class A { #k = 'k'; m(foo) { let a = 0; ({[this.#k]: a} = foo); return a; } }",
        []
    ],
    [
        'no-unused-private-class-members',
        "export class A { #k = 'k'; m(foo) { ({a: this.#k} = foo); } }",
        [
            "1:18 '#k' is defined but never used."
        ]
    ],
    [
        'no-unused-result',
        'a.normalize();',
        []
    ],
    [
        'no-unused-result',
        'a.normalize("NFC");',
        []
    ],
    [
        'no-unused-result',
        'a.replace(b, c);',
        [
            "1:1 The result of 'replace' is unused - it does not modify its arguments or object."
        ]
    ],
    [
        'no-unused-result',
        'a.replace(/x/g, (m) => { x.push(m); });',
        []
    ],
    [
        'no-unused-result',
        'a.replace(b, function () {});',
        []
    ],
    [
        'no-unused-result',
        'a.replaceAll(b, () => c());',
        []
    ],
    [
        'no-unused-result',
        'el.classList.replace("a", "b");',
        []
    ],
    [
        'no-unused-result',
        'classList.replace("a", "b");',
        []
    ],
    [
        'no-unused-result',
        'el?.classList.replace(a, b);',
        []
    ],
    [
        'no-unused-result',
        'a.b.replace("a", "b");',
        [
            "1:1 The result of 'replace' is unused - it does not modify its arguments or object."
        ]
    ],
    [
        'no-unused-result',
        'a().replace("a", "b");',
        [
            "1:1 The result of 'replace' is unused - it does not modify its arguments or object."
        ]
    ],
    [
        'no-unused-result',
        's.trim();',
        [
            "1:1 The result of 'trim' is unused - it does not modify its arguments or object."
        ]
    ],
    [
        'no-unused-result',
        's.replace(/a/, "b");',
        [
            "1:1 The result of 'replace' is unused - it does not modify its arguments or object."
        ]
    ],
    [
        'no-unused-result',
        'arr.toSorted();',
        [
            "1:1 The result of 'toSorted' is unused - it does not modify its arguments or object."
        ]
    ],
    [
        'no-unused-result',
        'Object.keys(o);',
        [
            "1:1 The result of 'Object.keys' is unused - it does not modify its arguments or object."
        ]
    ],
    [
        'no-unused-result',
        'parseInt(s);',
        [
            "1:1 The result of 'parseInt' is unused - it does not modify its arguments or object."
        ]
    ],
    [
        'no-unused-result',
        'JSON.parse(s);',
        []
    ],
    [
        'no-unused-result',
        'Math.max(1, 2);',
        [
            "1:1 The result of 'Math.max' is unused - it does not modify its arguments or object."
        ]
    ],
    [
        'no-unused-result',
        'x = s.trim();',
        []
    ],
    [
        'no-unused-result',
        'arr.slice(1);',
        [
            "1:1 The result of 'slice' is unused - it does not modify its arguments or object."
        ]
    ],
    [
        'no-unused-result',
        'this.slice(1);',
        []
    ],
    [
        'no-unused-result',
        'location.replace(u);',
        []
    ],
    [
        'no-unused-result',
        'arr.concat(b);',
        [
            "1:1 The result of 'concat' is unused - it does not modify its arguments or object."
        ]
    ],
    [
        'no-unused-result',
        'Array.from(x);',
        [
            "1:1 The result of 'Array.from' is unused - it does not modify its arguments or object."
        ]
    ],
    [
        'no-unused-result',
        'String(x);',
        [
            "1:1 The result of 'String' is unused - it does not modify its arguments or object."
        ]
    ],
    [
        'no-unused-result',
        'JSON.stringify(x);',
        [
            "1:1 The result of 'JSON.stringify' is unused - it does not modify its arguments or object."
        ]
    ],
    [
        'no-unused-result',
        's.padEnd(1);\ns.padStart(1);\ns.repeat(1);\ns.replaceAll(a, b);\ns.slice();\ns.substring(1);\ns.toLowerCase();\n' +
            's.toReversed();\ns.toSpliced(1);\ns.toUpperCase();\ns.trimEnd();\ns.trimStart();',
        [
            "1:1 The result of 'padEnd' is unused - it does not modify its arguments or object.",
            "2:1 The result of 'padStart' is unused - it does not modify its arguments or object.",
            "3:1 The result of 'repeat' is unused - it does not modify its arguments or object.",
            "4:1 The result of 'replaceAll' is unused - it does not modify its arguments or object.",
            "5:1 The result of 'slice' is unused - it does not modify its arguments or object.",
            "6:1 The result of 'substring' is unused - it does not modify its arguments or object.",
            "7:1 The result of 'toLowerCase' is unused - it does not modify its arguments or object.",
            "8:1 The result of 'toReversed' is unused - it does not modify its arguments or object.",
            "9:1 The result of 'toSpliced' is unused - it does not modify its arguments or object.",
            "10:1 The result of 'toUpperCase' is unused - it does not modify its arguments or object.",
            "11:1 The result of 'trimEnd' is unused - it does not modify its arguments or object.",
            "12:1 The result of 'trimStart' is unused - it does not modify its arguments or object."
        ]
    ],
    [
        'no-unused-result',
        's.padEnd(1, 2, 3);\ns.padStart(1, 2, 3);\ns.repeat(1, 2);\ns.replace(a, b, c);\ns.replaceAll(a, b, c);\ns.slice(' +
            '1, 2, 3);\ns.substring(1, 2, 3);\ns.toLowerCase(1);\ns.toReversed(1);\ns.toSorted(1, 2);\ns.toUpperCase(1);\ns.t' +
            'rim(1);\ns.trimEnd(1);\ns.trimStart(1);',
        []
    ],
    [
        'no-unused-result',
        'parseFloat(s);\nNumber(s);\nBoolean(s);\nisNaN(s);\nisFinite(s);\nencodeURIComponent(s);\ndecodeURIComponent(s);' +
            '\nencodeURI(s);\ndecodeURI(s);',
        [
            "1:1 The result of 'parseFloat' is unused - it does not modify its arguments or object.",
            "2:1 The result of 'Number' is unused - it does not modify its arguments or object.",
            "3:1 The result of 'Boolean' is unused - it does not modify its arguments or object.",
            "4:1 The result of 'isNaN' is unused - it does not modify its arguments or object.",
            "5:1 The result of 'isFinite' is unused - it does not modify its arguments or object.",
            "6:1 The result of 'encodeURIComponent' is unused - it does not modify its arguments or object.",
            "7:1 The result of 'decodeURIComponent' is unused - it does not modify its arguments or object.",
            "8:1 The result of 'encodeURI' is unused - it does not modify its arguments or object.",
            "9:1 The result of 'decodeURI' is unused - it does not modify its arguments or object."
        ]
    ],
    [
        'no-unused-result',
        'Array.isArray(x);\nArray.of(x);\nNumber.isFinite(x);\nNumber.isInteger(x);\nNumber.isNaN(x);\nNumber.isSafeInteg' +
            'er(x);\nNumber.parseFloat(x);\nNumber.parseInt(x);\nObject.entries(x);\nObject.fromEntries(x);\nObject.getOwnPro' +
            'pertyNames(x);\nObject.getPrototypeOf(x);\nObject.hasOwn(x, y);\nObject.is(x, y);\nObject.values(x);',
        [
            "1:1 The result of 'Array.isArray' is unused - it does not modify its arguments or object.",
            "2:1 The result of 'Array.of' is unused - it does not modify its arguments or object.",
            "3:1 The result of 'Number.isFinite' is unused - it does not modify its arguments or object.",
            "4:1 The result of 'Number.isInteger' is unused - it does not modify its arguments or object.",
            "5:1 The result of 'Number.isNaN' is unused - it does not modify its arguments or object.",
            "6:1 The result of 'Number.isSafeInteger' is unused - it does not modify its arguments or object.",
            "7:1 The result of 'Number.parseFloat' is unused - it does not modify its arguments or object.",
            "8:1 The result of 'Number.parseInt' is unused - it does not modify its arguments or object.",
            "9:1 The result of 'Object.entries' is unused - it does not modify its arguments or object.",
            "10:1 The result of 'Object.fromEntries' is unused - it does not modify its arguments or object.",
            "11:1 The result of 'Object.getOwnPropertyNames' is unused - it does not modify its arguments or object.",
            "12:1 The result of 'Object.getPrototypeOf' is unused - it does not modify its arguments or object.",
            "13:1 The result of 'Object.hasOwn' is unused - it does not modify its arguments or object.",
            "14:1 The result of 'Object.is' is unused - it does not modify its arguments or object.",
            "15:1 The result of 'Object.values' is unused - it does not modify its arguments or object."
        ]
    ],
    [
        'no-unused-result',
        'f(s);',
        []
    ],
    [
        'no-unused-result',
        'function parseInt(s) { x(s); }\nparseInt(s);',
        []
    ],
    [
        'no-unused-result',
        "import Math from 'x';\nMath.round(s);",
        []
    ],
    [
        'no-unused-result',
        'export class TrimmedList extends List { trim() { super.trim(); this.dirty = true; } }',
        []
    ],
    [
        'no-unused-result',
        'export function isValid(str) { try { decodeURIComponent(str); return true; } catch { return false; } }',
        []
    ],
    [
        'no-unused-result',
        'try { JSON.stringify(value); } catch { ok = false; }',
        []
    ],
    [
        'no-unused-result',
        'try { str.trim(); } catch { ok = false; }',
        [
            "1:7 The result of 'trim' is unused - it does not modify its arguments or object."
        ]
    ],
    [
        'no-unused-result',
        'try { foo(); } catch { decodeURIComponent(str); } finally { encodeURI(str); }',
        [
            "1:24 The result of 'decodeURIComponent' is unused - it does not modify its arguments or object.",
            "1:61 The result of 'encodeURI' is unused - it does not modify its arguments or object."
        ]
    ],
    [
        'no-unused-result',
        'try { if (a) { decodeURI(str); } } catch { ok = false; }',
        [
            "1:16 The result of 'decodeURI' is unused - it does not modify its arguments or object."
        ]
    ],
    [
        'no-unused-vars',
        'const a = 1;',
        [
            "1:7 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'let a = 1; a = 2;',
        [
            "1:12 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'export function f(a, b) { return b; }',
        []
    ],
    [
        'no-unused-vars',
        'export function f(a, b) { return a; }',
        [
            "1:22 'b' is defined but never used. Allowed unused args must match /^_/u."
        ]
    ],
    [
        'no-unused-vars',
        'export function f(_a, b) { return b; }',
        []
    ],
    [
        'no-unused-vars',
        'function f() { f(); }',
        [
            "1:10 'f' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        'const f = () => f();',
        [
            "1:7 'f' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'let a = 1; a++;',
        [
            "1:12 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'let a = 1; a += 1;',
        [
            "1:12 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'let a = 1; a = a + 1;',
        [
            "1:12 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'let a = 1; export const b = a++;',
        []
    ],
    [
        'no-unused-vars',
        'try { x(); } catch (e) { x(); }',
        [
            "1:21 'e' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        "import {a} from 'x';",
        [
            "1:9 'a' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        "import a from 'x';",
        [
            "1:8 'a' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        'const {a, b} = x; export {b};',
        [
            "1:8 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'const [a, b] = x; export {b};',
        [
            "1:8 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'export const a = 1;',
        []
    ],
    [
        'no-unused-vars',
        'class A {}',
        [
            "1:7 'A' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        'export class A { m() { return A; } }',
        []
    ],
    [
        'no-unused-vars',
        'export const B = class A {};',
        []
    ],
    [
        'no-unused-vars',
        'export const f = function g() {};',
        []
    ],
    [
        'no-unused-vars',
        'export function f({a, b}) { return b; }',
        [
            "1:20 'a' is defined but never used. Allowed unused args must match /^_/u."
        ]
    ],
    [
        'no-unused-vars',
        'export function f({a}, b) { return b; }',
        [
            "1:20 'a' is defined but never used. Allowed unused args must match /^_/u."
        ]
    ],
    [
        'no-unused-vars',
        'export function f(a = 1, {b} = {}) { return a; }',
        [
            "1:27 'b' is assigned a value but never used. Allowed unused args must match /^_/u."
        ]
    ],
    [
        'no-unused-vars',
        'for (const a of x) { x(); }',
        [
            "1:12 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'for (const a in x) { x(); }',
        [
            "1:12 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'export function f() { const a = 1; return () => a; }',
        []
    ],
    [
        'no-unused-vars',
        'let a; a = 1;',
        [
            "1:8 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'export function f(...a) { return 1; }',
        [
            "1:22 'a' is defined but never used. Allowed unused args must match /^_/u."
        ]
    ],
    [
        'no-unused-vars',
        'export default function f() {}',
        []
    ],
    [
        'no-unused-vars',
        'export default class A {}',
        []
    ],
    [
        'no-unused-vars',
        'let a = 1; a ||= 2;',
        []
    ],
    [
        'no-unused-vars',
        'let a = 1; x(a = 2);',
        [
            "1:14 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'let a = 1; a = 2, a;',
        []
    ],
    [
        'no-unused-vars',
        'export function f() { let a = 1; return (a = 2); }',
        [
            "1:42 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'function f() {} export {f as g};',
        []
    ],
    [
        'no-unused-vars',
        'export function f({a}) { return 1; }',
        [
            "1:20 'a' is defined but never used. Allowed unused args must match /^_/u."
        ]
    ],
    [
        'no-unused-vars',
        'export function f(a, ...b) { return a; }',
        [
            "1:25 'b' is defined but never used. Allowed unused args must match /^_/u."
        ]
    ],
    [
        'no-unused-vars',
        'export const o = {set a(v) {}};',
        []
    ],
    [
        'no-unused-vars',
        'export class A { set a(v) {} }',
        []
    ],
    [
        'no-unused-vars',
        'export class A { static set a(v) {} }',
        []
    ],
    [
        'no-unused-vars',
        'export function f([a, b]) { return b; }',
        [
            "1:20 'a' is defined but never used. Allowed unused args must match /^_/u."
        ]
    ],
    [
        'no-unused-vars',
        'export function f(a, _b, c) { return c; }',
        []
    ],
    [
        'no-unused-vars',
        'export function f(a, {b}) { return b; }',
        []
    ],
    [
        'no-unused-vars',
        'export function f(a = 1) { return 1; }',
        [
            "1:19 'a' is assigned a value but never used. Allowed unused args must match /^_/u."
        ]
    ],
    [
        'no-unused-vars',
        'export function f([_a]) { return 1; }',
        []
    ],
    [
        'no-unused-vars',
        'try { x(); } catch (_e) { x(); }',
        [
            "1:21 '_e' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        'try { x(); } catch ({message}) { x(); }',
        [
            "1:22 'message' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        'try { x(); } catch { x(); }',
        []
    ],
    [
        'no-unused-vars',
        'let a = 1; export default a;',
        []
    ],
    [
        'no-unused-vars',
        'export default (a) => 1;',
        [
            "1:17 'a' is defined but never used. Allowed unused args must match /^_/u."
        ]
    ],
    [
        'no-unused-vars',
        'const a = 1; export {a as b};',
        []
    ],
    [
        'no-unused-vars',
        'export const [a, b] = [];',
        []
    ],
    [
        'no-unused-vars',
        'export function f() { var a = 1; }',
        [
            "1:27 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'export function f() { let a = 1; a = 2; return () => 1; }',
        [
            "1:34 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'let a; [a] = [1];',
        [
            "1:9 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'let a; ({a} = {});',
        [
            "1:10 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'let a = 1; a ??= 2;',
        []
    ],
    [
        'no-unused-vars',
        'let a; a = a || 1;',
        [
            "1:8 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'let a = 1; x(() => { a = 2; });',
        [
            "1:5 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'export function f() { function g() {} }',
        [
            "1:32 'g' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        'export function f() { class B {} }',
        [
            "1:29 'B' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        'const a = 1; export default {a};',
        []
    ],
    [
        'no-unused-vars',
        'let a = 0; export function f() { return a++; }',
        []
    ],
    [
        'no-unused-vars',
        'let a = 0; export const b = (a += 1);',
        []
    ],
    [
        'no-unused-vars',
        'let a = 0; for (a of x) { x(); }',
        [
            "1:17 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'let a = 0; for (;; a++) { x(); }',
        []
    ],
    [
        'no-unused-vars',
        'let a = 0; while (a = x()) { x(); }',
        [
            "1:19 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'let a = 0; x(a = 1, a);',
        []
    ],
    [
        'no-unused-vars',
        'let a; export const b = (a = 1);',
        [
            "1:26 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'let a = 0; a = (a, 1);',
        [
            "1:12 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'export function f(a) { a = 1; }',
        [
            "1:24 'a' is assigned a value but never used. Allowed unused args must match /^_/u."
        ]
    ],
    [
        'no-unused-vars',
        'export function f(a) { a++; }',
        [
            "1:24 'a' is assigned a value but never used. Allowed unused args must match /^_/u."
        ]
    ],
    [
        'no-unused-vars',
        'export const o = {a(b, c) { return b; }};',
        [
            "1:24 'c' is defined but never used. Allowed unused args must match /^_/u."
        ]
    ],
    [
        'no-unused-vars',
        'export const f = function (a) {};',
        [
            "1:28 'a' is defined but never used. Allowed unused args must match /^_/u."
        ]
    ],
    [
        'no-unused-vars',
        'function _f() {}',
        [
            "1:10 '_f' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        'export function f() { const _a = 1; }',
        [
            "1:29 '_a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'export const f = (a, b) => a;',
        [
            "1:22 'b' is defined but never used. Allowed unused args must match /^_/u."
        ]
    ],
    [
        'no-unused-vars',
        'export function f(a) { return function () { return a; }; }',
        []
    ],
    [
        'no-unused-vars',
        'let a = 0; a++, x();',
        [
            "1:12 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'let a = 0; x(), a++;',
        [
            "1:17 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'let a = 0; export const b = (x(), a++);',
        []
    ],
    [
        'no-unused-vars',
        'let a = 0; (a++, x()), y();',
        [
            "1:13 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'export function f(o) { var x; for (x in o) { return false; } return true; }',
        []
    ],
    [
        'no-unused-vars',
        'export function f(o) { for (var x in o) return false; return true; }',
        []
    ],
    [
        'no-unused-vars',
        'export function f(o) { for (const x of o) { f(); return; } }',
        [
            "1:35 'x' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'export function f(o) { for (const x of o) {} }',
        [
            "1:35 'x' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'export function f(o) { for (const x of o) { return x; } }',
        []
    ],
    [
        'no-unused-vars',
        'export function f(a) { let b = 0; for (const x of a) { b = g(b, x); } }',
        []
    ],
    [
        'no-unused-vars',
        'export function f(a) { let b = 0; b = g(b); }',
        [
            "1:19 'a' is defined but never used. Allowed unused args must match /^_/u.",
            "1:35 'b' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'export function f(a) { let b = 0; while (a) { b = g(b); } }',
        []
    ],
    [
        'no-unused-vars',
        'export function f(a) { let b = 0; return () => { b = g(b); }; }',
        [
            "1:19 'a' is defined but never used. Allowed unused args must match /^_/u."
        ]
    ],
    [
        'no-unused-vars',
        '/*global exports:true*/\nexport const a = 1;',
        [
            "1:10 'exports' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global foo, bar */\nexport const a = foo;',
        [
            "1:16 'bar' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global foo */\nfoo = 1;',
        [
            "1:11 'foo' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global foo */\nfoo += 1;',
        [
            "1:11 'foo' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global foo:off */\nexport const a = 1;',
        []
    ],
    [
        'no-unused-vars',
        '/* global foo */ /* global foo */\nexport const a = 1;',
        [
            "1:11 'foo' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres.go();',
        [
            "1:20 'list' is defined but never used.",
            "1:26 'fns' is defined but never used.",
            "1:31 'obj' is defined but never used.",
            "1:36 'arr' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();',
        [
            "1:20 'list' is defined but never used.",
            "1:26 'fns' is defined but never used.",
            "1:31 'obj' is defined but never used.",
            "1:36 'arr' is defined but never used.",
            "2:7 'res' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\n{ using res = acquire(); res.go(); }',
        [
            "1:20 'list' is defined but never used.",
            "1:26 'fns' is defined but never used.",
            "1:31 'obj' is defined but never used.",
            "1:36 'arr' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nfunction f() { { using res = acquire(); res.go(); } }\nf();',
        [
            "1:20 'list' is defined but never used.",
            "1:26 'fns' is defined but never used.",
            "1:31 'obj' is defined but never used.",
            "1:36 'arr' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres = 1;',
        [
            "1:20 'list' is defined but never used.",
            "1:26 'fns' is defined but never used.",
            "1:31 'obj' is defined but never used.",
            "1:36 'arr' is defined but never used.",
            "3:1 'res' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres++;',
        [
            "1:20 'list' is defined but never used.",
            "1:26 'fns' is defined but never used.",
            "1:31 'obj' is defined but never used.",
            "1:36 'arr' is defined but never used.",
            "3:1 'res' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res = 1; }',
        [
            "1:11 'acquire' is defined but never used.",
            "1:26 'fns' is defined but never used.",
            "1:31 'obj' is defined but never used.",
            "1:36 'arr' is defined but never used.",
            "2:27 'res' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res.go(); }',
        [
            "1:11 'acquire' is defined but never used.",
            "1:26 'fns' is defined but never used.",
            "1:31 'obj' is defined but never used.",
            "1:36 'arr' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nfor (using res = acquire(); ;) { res.go(); break; }',
        [
            "1:20 'list' is defined but never used.",
            "1:26 'fns' is defined but never used.",
            "1:31 'obj' is defined but never used.",
            "1:36 'arr' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nusing res = obj.res;\nres.go();',
        [
            "1:11 'acquire' is defined but never used.",
            "1:20 'list' is defined but never used.",
            "1:26 'fns' is defined but never used.",
            "1:36 'arr' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nusing res = arr[0];\nres.go();',
        [
            "1:11 'acquire' is defined but never used.",
            "1:20 'list' is defined but never used.",
            "1:26 'fns' is defined but never used.",
            "1:31 'obj' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { await using res = acquire(); res.go(); }',
        [
            "1:20 'list' is defined but never used.",
            "1:26 'fns' is defined but never used.",
            "1:31 'obj' is defined but never used.",
            "1:36 'arr' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { using res = acquire(); res.go(); }',
        [
            "1:20 'list' is defined but never used.",
            "1:26 'fns' is defined but never used.",
            "1:31 'obj' is defined but never used.",
            "1:36 'arr' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { for (await using res of list) { res.go(); } }',
        [
            "1:11 'acquire' is defined but never used.",
            "1:26 'fns' is defined but never used.",
            "1:31 'obj' is defined but never used.",
            "1:36 'arr' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nawait using res = acquire();\nres.go();',
        [
            "1:20 'list' is defined but never used.",
            "1:26 'fns' is defined but never used.",
            "1:31 'obj' is defined but never used.",
            "1:36 'arr' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nfor (const item of list) { using res = acquire(item); fns.push(() => res); }',
        [
            "1:31 'obj' is defined but never used.",
            "1:36 'arr' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { fns.push(() => res); }',
        [
            "1:11 'acquire' is defined but never used.",
            "1:31 'obj' is defined but never used.",
            "1:36 'arr' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nlet count = 0;\nfor (const item of list) { using res = acquire(item);' +
            ' fns.push(() => res.go(count)); count += 1; }',
        [
            "1:31 'obj' is defined but never used.",
            "1:36 'arr' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nusing res = undefined;\nres?.go();',
        [
            "1:11 'acquire' is defined but never used.",
            "1:20 'list' is defined but never used.",
            "1:26 'fns' is defined but never used.",
            "1:31 'obj' is defined but never used.",
            "1:36 'arr' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nexport function f() { using res = acquire(); ' +
            'return res; }\nres.go();',
        [
            "1:20 'list' is defined but never used.",
            "1:26 'fns' is defined but never used.",
            "1:31 'obj' is defined but never used.",
            "1:36 'arr' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nexport function f(a) { if (a) { return 1; } else { using res = acquir' +
            'e(); return res.go(); } }',
        [
            "1:20 'list' is defined but never used.",
            "1:26 'fns' is defined but never used.",
            "1:31 'obj' is defined but never used.",
            "1:36 'arr' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { return 1; using res = acquire(); }',
        [
            "1:20 'list' is defined but never used.",
            "1:26 'fns' is defined but never used.",
            "1:31 'obj' is defined but never used.",
            "1:36 'arr' is defined but never used.",
            "2:39 'res' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nusing fn = function () {};\nfn();',
        [
            "1:11 'acquire' is defined but never used.",
            "1:20 'list' is defined but never used.",
            "1:26 'fns' is defined but never used.",
            "1:31 'obj' is defined but never used.",
            "1:36 'arr' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nres.go();\nusing res = acquire();',
        [
            "1:20 'list' is defined but never used.",
            "1:26 'fns' is defined but never used.",
            "1:31 'obj' is defined but never used.",
            "1:36 'arr' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { let res; { using inner = acquire(); res = inner' +
            '.go(); } return res; }',
        [
            "1:20 'list' is defined but never used.",
            "1:26 'fns' is defined but never used.",
            "1:31 'obj' is defined but never used.",
            "1:36 'arr' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nexport class C { static { using res = acquire(); res.go(); } }',
        [
            "1:20 'list' is defined but never used.",
            "1:26 'fns' is defined but never used.",
            "1:31 'obj' is defined but never used.",
            "1:36 'arr' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global acquire, list, fns, obj, arr */\nexport const f = async () => { await using res = acquire(); return re' +
            's.go(); };',
        [
            "1:20 'list' is defined but never used.",
            "1:26 'fns' is defined but never used.",
            "1:31 'obj' is defined but never used.",
            "1:36 'arr' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        'let a = 0;\nexport function f(x) { return (a++, x); }',
        [
            "1:5 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        '/* global global */',
        [
            "1:11 'global' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        'const a = x(() => a);',
        []
    ],
    [
        'no-unused-vars',
        'const A = class { m() { return A; } };',
        [
            "1:7 'A' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'let a = 1; a &&= 2;',
        []
    ],
    [
        'no-unused-vars',
        'let a; a = () => a;',
        [
            "1:8 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'let a = 0; x(a = a + 1);',
        []
    ],
    [
        'no-unused-vars',
        'for (const b of x) { b(() => { let a = 0; a = a + 1; }); }',
        [
            "1:43 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'export function f(o) { for (const x of o) { return false; } return true; }',
        []
    ],
    [
        'no-unused-vars',
        'try { x(); } catch ({a = 1}) { x(); }',
        [
            "1:22 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'try { x(); } catch ({a}) { x(); }',
        [
            "1:22 'a' is defined but never used."
        ]
    ],
    [
        'no-unused-vars',
        'try { x(); } catch ([a, b = a]) { x(); }',
        [
            "1:25 'b' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'let a; a = function () { return a; };',
        [
            "1:8 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'let a; a = async () => { await a(); };',
        [
            "1:8 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'let a; a = x(() => a);',
        []
    ],
    [
        'no-unused-vars',
        'let a; a = [() => a];',
        []
    ],
    [
        'no-unused-vars',
        'let a; a ||= () => a;',
        []
    ],
    [
        'no-unused-vars',
        'let a; x(a = () => a);',
        []
    ],
    [
        'no-unused-vars',
        'let a; let b; b = () => a; a = () => b;',
        []
    ],
    [
        'no-unused-vars',
        'let a; for (;;) { a = () => a; }',
        [
            "1:19 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'const {a} = () => a;',
        [
            "1:8 'a' is assigned a value but never used."
        ]
    ],
    [
        'no-unused-vars',
        'const {a} = x(() => a);',
        []
    ],
    [
        'no-unused-vars',
        'const limit = 10;\nexport function g(n = limit) {\n    const limit = n * 2;\n    return limit;\n}',
        []
    ],
    [
        'no-useless-assignment',
        'export function f() { let v = "used"; doSomething(v); v = "unused"; }',
        [
            "1:55 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f() { let v = 1; v = 2; return v; }',
        [
            "1:27 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f() { let v = 1; return v; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; if (a) { v = 2; } return v; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v; if (a) { v = 1; } else { v = 2; } return v; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; if (a) { v = 1; } else { v = 2; } return v; }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; a ? (v = 1) : (v = 2); return v; }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; return a && (v = 1); }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; if (a && (v = a.b)) { return v; } return 0; }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; if (a || (v = a.b)) { return v; } return 0; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; if (a ?? (v = a.b)) { return v; } return 0; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; if (a && (v = 1)) { return 1; } return v; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; while (a && (v = a.next())) { use(v); } }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; do { use(v); v = a.next(); } while (v); }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; do { v = a.next(); } while (v); }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; do { v = a.next(); } while (true); }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; while (a) { use(v); v = a.next(); } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; while (a) { v = a.next(); use(v); } }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; while (true) { v = a.next(); if (v) { break; } } return v; }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; for (let i = 0; i < a; i++) { v += i; } return v; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; for (let i = 0; i < a; i++) { v = i; } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { for (let i = 0; i < a;) { i = 5; } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { for (let i = 0; ; i++) { if (i > a) { break; } } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { for (let i = 0; i < a; i++) { if (i) { continue; } use(i); } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; for (const x of a) { use(v); v = x; } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; for (const x of a) { v = x; } return v; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; for (const x in a) { v = x; } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; for (v of a) { use(v); } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; for ({v = 2} of a) { use(v); } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; for (const {x = v} of a) { use(x); } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; outer: for (;;) { for (;;) { v = 2; continue outer; } } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; outer: for (;;) { for (;;) { v = 2; break outer; } } return v; }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; block: { v = 2; if (a) { break block; } v = 3; } return v; }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; switch (a) { case 1: v = 2; break; case 2: v = 3; default: use(v); } }',
        [
            "1:56 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; switch (a) { case 1: v = 2; break; case 2: v = 3; } return v; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; switch (v = 2, a) { case v: return 1; } return 0; }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; switch (a) { case 1: v = 2; } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; switch (a) { default: v = 2; case 1: return v; } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; try { v = 2; foo(); } catch (e) { } return v; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; try { foo(); } catch (e) { use(v); } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; try { foo(); } catch (e) { v = 2; } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; try { foo(); } catch (e) { v = 2; } finally { use(v); } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; try { foo(); } finally { v = 2; } use(v); }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; try { foo(); } finally { v = 2; } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; try { foo(); } catch { v = 2; return; } finally { use(v); } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; try { v = 0; } catch ({message = v}) { use(message); } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; try { foo(); } catch { v = 2; throw a; } finally { use(v); } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; for (;;) { try { v = 0; } finally { break; } } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; for (;;) { try { foo(); } finally { v = 2; } break; } return v; }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; v = 2; v = 3; return v; }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements.",
            "1:35 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; v++; }',
        [
            "1:35 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; v++; return v; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; v += 2; }',
        [
            "1:35 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; v ||= 2; }',
        [
            "1:35 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; v ||= 2; return v; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; v = v + 1; }',
        [
            "1:35 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; v = (v = 2); return v; }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements.",
            "1:40 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; const {x = v} = a; v = 2; return x; }',
        [
            "1:54 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v; [v = 1] = a; return v; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let x, y; [x, y = x] = a; return y; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let x = 1, y = 2; [x, y] = [y, x]; return x + y; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let x = 1; ({a: x, ...a} = a); }',
        [
            "1:46 The value assigned to 'a' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let x = 1; ({[x]: x} = a); return x; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let x = 1; [a.b, x] = a; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let x = 1; a[x] = (x = 2); return a; }',
        [
            "1:43 The value assigned to 'x' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let x = 1; (x = 2).y = 3; return x; }',
        [
            "1:28 The value assigned to 'x' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let x = 1; a.b += (x = 3); }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let x = 1; a.b ||= x; x = 2; }',
        [
            "1:46 The value assigned to 'x' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let x = 1; a.b++; x++; }',
        [
            "1:42 The value assigned to 'x' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let x = 1; return () => x; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let x = 1; x = 2; return () => x; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let x = 1; const g = () => { x = 2; }; g(); return x; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let x = 1; class A { [x] = 1; static { x; } } x = 2; return A; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let x = 1; class A extends (x = 2, B) { [x] = 1; } return A; }',
        [
            "1:28 The value assigned to 'x' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let x = 1; class A { y = x; } x = 2; return A; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function* f(a) { let x = 1; try { yield; x = 2; } finally { use(x); } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function* f(a) { let x = 1; yield x; x = 2; yield; }',
        [
            "1:45 The value assigned to 'x' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function* f(a) { let x = 1; x = 2; yield* a; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let x = 1; return; x = 2; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let x = 1; if (a) { return x; } x = 2; }',
        [
            "1:56 The value assigned to 'x' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let x = 1; throw x; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let x = 1; x = 2; throw a; }',
        []
    ],
    [
        'no-useless-assignment',
        'let x = 1; x = 2; export {x};',
        []
    ],
    [
        'no-useless-assignment',
        'export let y = 1; y = 2;',
        []
    ],
    [
        'no-useless-assignment',
        'let z = 1; z = 2; use(z);',
        [
            "1:5 The value assigned to 'z' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'let z = 1; z = 2; export default z;',
        [
            "1:5 The value assigned to 'z' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { a = 1; return a; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { a = 1; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { a = 1; use(a); a = 2; }',
        [
            "1:39 The value assigned to 'a' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f() { let w = 1; w = 2; }',
        []
    ],
    [
        'no-useless-assignment',
        'export const f = (a) => (a = 1, a);',
        []
    ],
    [
        'no-useless-assignment',
        'export const f = (a) => (a = 1);',
        []
    ],
    [
        'no-useless-assignment',
        'export function f() { let v = 1; v = 2; function g() { return v; } return g; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f() { var v = 1; var v = 2; return v; }',
        [
            "1:27 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; with (a) { v = 2; } return v; }',
        [
            "1:35 (parse) Parsing error: 'with' in strict mode"
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; a?.b(v = 2); return v; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; label: v = 2; return v; }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        `export function f(a) { let v = 1; v = 2; return \`\${v}\`; }`,
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'class A { static { let s = 1; s = 2; use(s); s = 3; } }',
        [
            "1:24 The value assigned to 's' is not used in subsequent statements.",
            "1:46 The value assigned to 's' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'class A { m() { let s = 1; s = 2; return s; } }',
        [
            "1:21 The value assigned to 's' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; if (a) { return; v = 2; } return v; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; while (true) { v = 2; } use(v); }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements.",
            "1:50 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f() { let a = 1, b = 2, c = 3, d = 4, e = 5, f1 = 6, g = 7, h = 8, i = 9, j = 10, k = 11, l = 12' +
            ', m = 13, n = 14, o = 15, p = 16; let q = 17, r = 18, s = 19, t = 20, u = 21, v = 22, w = 23, x = 24, y = 25, z ' +
            '= 26, a1 = 27, b1 = 28, c1 = 29, d1 = 30, e1 = 31, f2 = 32; a = 0; f2 = 0; return [a, b, c, d, e, f1, g, h, i, j' +
            ', k, l, m, n, o, p, q, r, s, t, u, v, w, x, y, z, a1, b1, c1, d1, e1, f2]; }',
        [
            "1:27 The value assigned to 'a' is not used in subsequent statements.",
            "1:276 The value assigned to 'f2' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; for (let i = 0; i < 10; i++) { for (let j = 0; j < 10; j++) { use(v); } v = i; } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; for (;;) { for (;;) { v = 2; } } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; import(v = "x"); return v; }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v; v = 1; const {[v]: w} = a; return w; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; do { use(v); v = 1; } while (false); }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; do { if (a) { break; } v = 1; } while (false); return v; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; while (false) { v = 1; v = 2; } return v; }',
        [
            "1:51 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; for (v = 3; false;) { v = 1; } return v; }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; for (; false;) { v = 1; } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; try { v = 2; foo(); } catch { use(v); } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; try { v = 2; } catch { } use(v); }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; try { foo(); } catch { } v = 2; try { bar(); } finally { use(v); } }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; v = 2; try { foo(); } catch { } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; if (a) { v = 2; } else if (b) { v = 3; } else { return 0; } return v; }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; switch (a) { case 1: v = 2; default: v = 3; case 3: return v; } }',
        [
            "1:56 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; switch (a) { case 1: return v; default: v = 3; case 3: v = 4; } return v; }',
        [
            "1:75 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; const g = function () { v = 3; }; v = 2; g(); return v; }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = a ? 1 : 2; v = 3; return v; }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; return a?.[v = 2]?.(v); }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; a?.b.c(v = 2); }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let { b = 1 } = a; b = 2; return b; }',
        [
            "1:30 The value assigned to 'b' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v; for (let i = 0; i < a; i++) { if (i) { v = i; continue; } use(v); } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; for (const x of a) { if (x) { v = 2; break; } } return v; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; L: for (const x of a) { for (const y of x) { v = 3; continue L; } use(v); } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let x = 1; [, a.b, ...x] = a; return x; }',
        [
            "1:28 The value assigned to 'x' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let x = 1; [, a.b, ...x] = a; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let x = 1; class A { y = 1; [x] = 2; } x = 2; return [A, x]; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f() { let v = 1; function g() {} v = 2; return [v, g]; }',
        [
            "1:27 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres.go();',
        []
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();',
        []
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\n{ using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nfunction f() { { using res = acquire(); res.go(); } }\nf();',
        []
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres = 1;',
        []
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres++;',
        [
            "3:1 The value assigned to 'res' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res = 1; }',
        []
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res.go(); }',
        []
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nfor (using res = acquire(); ;) { res.go(); break; }',
        []
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nusing res = obj.res;\nres.go();',
        []
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nusing res = arr[0];\nres.go();',
        []
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { await using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { using res = acquire(); res.go(); }',
        []
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { for (await using res of list) { res.go(); } }',
        []
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nawait using res = acquire();\nres.go();',
        []
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nfor (const item of list) { using res = acquire(item); fns.push(() => res); }',
        []
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { fns.push(() => res); }',
        []
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nlet count = 0;\nfor (const item of list) { using res = acquire(item);' +
            ' fns.push(() => res.go(count)); count += 1; }',
        []
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nusing res = undefined;\nres?.go();',
        []
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nexport function f() { using res = acquire(); ' +
            'return res; }\nres.go();',
        []
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nexport function f(a) { if (a) { return 1; } else { using res = acquir' +
            'e(); return res.go(); } }',
        []
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { return 1; using res = acquire(); }',
        []
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nusing fn = function () {};\nfn();',
        []
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nres.go();\nusing res = acquire();',
        [
            "3:7 The value assigned to 'res' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { let res; { using inner = acquire(); res = inner' +
            '.go(); } return res; }',
        []
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nexport class C { static { using res = acquire(); res.go(); } }',
        []
    ],
    [
        'no-useless-assignment',
        '/* global acquire, list, fns, obj, arr */\nexport const f = async () => { await using res = acquire(); return re' +
            's.go(); };',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; if (a || (v = a.b)) { return 1; } return v; }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; if (a ?? (v = a.b)) { return 1; } return v; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; try { v = 1; use(a); v = 2; } catch { use(a); } return v; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; while (a.next()) { if (a.skip) { v = 1; continue; } use(v); } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v; do { if (a.skip) { v = 1; continue; } v = 2; } while (a.next(v)); }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let step = 1; for (let i = 0; i < a.length; i += step) { if (a[i]) { step = 2; } } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = a.items; for (const x of v) { use(x); } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = a.items; for (const x in v) { use(x); } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; for (const x of a) { try { x.run(); } catch { v = 1; break; } finally { use(v); } } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; try { v = a.run(); } catch (error) { a.log(error); v = 1; } finally { use(v); } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; try { v = a.run(); } catch { v = 1; } return v; }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let x = 0; let y = 0; let z = 0; a.x &&= (x = 1); a.y ||= (y = 1); a.z ??= (z = 1); retur' +
            'n x + y + z; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; a.total += (v = a.next()); return v; }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; (v = a.next())?.use(); return v; }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 0; a?.(v = 1); return v; }',
        []
    ],
    [
        'no-useless-assignment',
        'export let v = 0; v = 1; use(v);',
        []
    ],
    [
        'no-useless-assignment',
        'export const increment = (count) => count++;',
        [
            "1:37 The value assigned to 'count' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f() { let v = 1; return v; v = 2; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; let x; [x = v++] = a; return x; }',
        [
            "1:47 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; a[v = 2]++; return v; }',
        [
            "1:28 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f(a, b) { let v = 1; a?.(b?.c, (v = 2)); return v; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f(a) { let v = 1; a?.[v = 2](v = 3); return v; }',
        [
            "1:39 The value assigned to 'v' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export class A { p = [class B { [B = B]() {} }]; }',
        [
            "1:34 The value assigned to 'B' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export class A { p = class B { [B = B]() {} }; }',
        [
            "1:33 The value assigned to 'B' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export class A { p = () => { let a = 1; a = 2; return a; }; }',
        [
            "1:34 The value assigned to 'a' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f() {\n    let result;\n    while (true) {\n        result = null;\n        try {\n' +
            '            if (step()) {\n                break;\n            }\n        } finally {\n            result = cleanup();\n' +
            '        }\n    }\n    return result;\n}',
        []
    ],
    [
        'no-useless-assignment',
        'export function f() { let x = 0; done: { try { if (a()) { break done; } } finally { x = 1; } return 0; } return x; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f() { let x = 0; for (const item of items) { use(x); try { if (item) { continue; } } finally { x = 1; } ' +
            'return; } }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f() { let x = 0; for (;;) { try { a(); } catch { break; } finally { x = 1; } x = 2; } return x; }',
        []
    ],
    [
        'no-useless-assignment',
        'export function f() { let x = 0; for (;;) { try { for (;;) { break; } } finally { x = 1; } x = 2; b(x); } }',
        [
            "1:27 The value assigned to 'x' is not used in subsequent statements.",
            "1:83 The value assigned to 'x' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        'export function f() { let x = 0; for (;;) { try { g(() => { for (;;) { break; } }); } finally { x = 1; } x = 2; b(x); } }',
        [
            "1:27 The value assigned to 'x' is not used in subsequent statements.",
            "1:97 The value assigned to 'x' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-assignment',
        "export function f() {\n    let state = 'init';\n    try {\n        work();\n    } catch (error) {\n" +
            "        state = 'failed';\n        report(error);\n        state = 'reported';\n    } finally {\n        log(state);\n" +
            '    }\n}',
        []
    ],
    [
        'no-useless-assignment',
        'export function f() { let x = 0; try { a(); } catch { x = 1; b(); x = 2; } c(x); }',
        [
            "1:55 The value assigned to 'x' is not used in subsequent statements."
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /\\k<abc>(?<\\u0061bc>x)/;',
        [
            "1:12 Backreference '\\k<abc>' will be ignored. It references group '(?<\\u0061bc>x)' which appears later in " +
                'the pattern.'
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /(?<\\ud835\\udc00>x)|\\k<\u{1d400}>/u;',
        [
            "1:12 Backreference '\\k<\u{1d400}>' will be ignored. It references group '(?<\\ud835\\udc00>x)' which is in " +
                'another alternative.'
        ]
    ],
    [
        'no-useless-backreference',
        "const re = new RegExp('\\\\1(a)', 'gg');",
        [
            "1:12 Backreference '\\1' will be ignored. It references group '(a)' which appears later in the pattern."
        ]
    ],
    [
        'no-useless-backreference',
        "const re = new RegExp('\\\\1(a)', 'uu');",
        [
            "1:12 Backreference '\\1' will be ignored. It references group '(a)' which appears later in the pattern."
        ]
    ],
    [
        'no-useless-backreference',
        "const re = new RegExp('\\\\1(a)', 'uv');",
        []
    ],
    [
        'no-useless-backreference',
        'const re = /(a)\\1/;',
        []
    ],
    [
        'no-useless-backreference',
        'const re = /\\1(a)/;',
        [
            "1:12 Backreference '\\1' will be ignored. It references group '(a)' which appears later in the pattern."
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /(a\\1)/;',
        [
            "1:12 Backreference '\\1' will be ignored. It references group '(a\\1)' from within that group."
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /(a)|\\1/;',
        [
            "1:12 Backreference '\\1' will be ignored. It references group '(a)' which is in another alternative."
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /(?<n>a)|\\k<n>/;',
        [
            "1:12 Backreference '\\k<n>' will be ignored. It references group '(?<n>a)' which is in another alternative."
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /\\k<n>(?<n>a)/;',
        [
            "1:12 Backreference '\\k<n>' will be ignored. It references group '(?<n>a)' which appears later in the pattern."
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /(?<n>a\\k<n>)/;',
        [
            "1:12 Backreference '\\k<n>' will be ignored. It references group '(?<n>a\\k<n>)' from within that group."
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /(?<=(a)\\1)/;',
        [
            "1:12 Backreference '\\1' will be ignored. It references group '(a)' which appears before in the same lookbehind."
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /(?<=\\1(a))/;',
        []
    ],
    [
        'no-useless-backreference',
        'const re = /(?<!(a)\\1)/;',
        [
            "1:12 Backreference '\\1' will be ignored. It references group '(a)' which appears before in the same lookbehind."
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /(?=(a))\\1/;',
        []
    ],
    [
        'no-useless-backreference',
        'const re = /(?!(a))\\1/;',
        [
            "1:12 Backreference '\\1' will be ignored. It references group '(a)' which is in a negative lookaround."
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /(?<!(a))\\1/;',
        [
            "1:12 Backreference '\\1' will be ignored. It references group '(a)' which is in a negative lookaround."
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /(?!(a)b)\\1/;',
        [
            "1:12 Backreference '\\1' will be ignored. It references group '(a)' which is in a negative lookaround."
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /((a)|b)\\2/;',
        []
    ],
    [
        'no-useless-backreference',
        'const re = /(?:(a)|b)\\1/;',
        []
    ],
    [
        'no-useless-backreference',
        'const re = /(a)(?:b|\\1)/;',
        []
    ],
    [
        'no-useless-backreference',
        'const re = /(?:(a)|(b))\\1/;',
        []
    ],
    [
        'no-useless-backreference',
        'const re = /(?:a|(?<n>b))\\k<n>/;',
        []
    ],
    [
        'no-useless-backreference',
        'const re = /(?<n>a)|(?<n>b)|\\k<n>/;',
        [
            "1:12 Backreference '\\k<n>' will be ignored. It references group '(?<n>a)' and another group which is in ano" +
                'ther alternative.'
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /(?:(?<n>a)|(?<n>b))\\k<n>/;',
        []
    ],
    [
        'no-useless-backreference',
        'const re = /(?:(?<n>a)|(?<n>b)|(?<n>c))\\k<n>/;',
        []
    ],
    [
        'no-useless-backreference',
        'const re = /(?<n>a)\\k<n>|(?<n>b)/;',
        []
    ],
    [
        'no-useless-backreference',
        'const re = /(?:\\k<n>(?<n>a)|(?<n>b))/;',
        [
            "1:12 Backreference '\\k<n>' will be ignored. It references group '(?<n>a)' which appears later in the pattern."
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /\\k<n>(?:(?<n>a)|(?<n>b))/;',
        [
            "1:12 Backreference '\\k<n>' will be ignored. It references group '(?<n>a)' and another group which appears l" +
                'ater in the pattern.'
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /(?:\\k<n>|(?<n>a))|(?<n>b)/;',
        [
            "1:12 Backreference '\\k<n>' will be ignored. It references group '(?<n>a)' and another group which is in ano" +
                'ther alternative.'
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /\\k<n>(?:(?<n>a)|(?<n>b)|(?<n>c))/;',
        [
            "1:12 Backreference '\\k<n>' will be ignored. It references group '(?<n>a)' and other 2 groups which appears " +
                'later in the pattern.'
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /(a)\\2(b)/;',
        [
            "1:12 Backreference '\\2' will be ignored. It references group '(b)' which appears later in the pattern."
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /(a)\\10/;',
        []
    ],
    [
        'no-useless-backreference',
        'const re = /\\1/;',
        []
    ],
    [
        'no-useless-backreference',
        'const re = /[\\1](a)/;',
        []
    ],
    [
        'no-useless-backreference',
        'const re = /\\1(a)/u;',
        [
            "1:12 Backreference '\\1' will be ignored. It references group '(a)' which appears later in the pattern."
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /(?<\\u0061>x)\\k<a>/;',
        []
    ],
    [
        'no-useless-backreference',
        'const re = /\\k<a>(?<\\u{61}>x)/u;',
        [
            "1:12 Backreference '\\k<a>' will be ignored. It references group '(?<\\u{61}>x)' which appears later in the pattern."
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /(a)+\\1/;',
        []
    ],
    [
        'no-useless-backreference',
        'const re = /(?<=(?<n>a)\\k<n>)b/;',
        [
            "1:12 Backreference '\\k<n>' will be ignored. It references group '(?<n>a)' which appears before in the same " +
                'lookbehind.'
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /(?<=(?=(a))\\1)/;',
        [
            "1:12 Backreference '\\1' will be ignored. It references group '(a)' which appears before in the same lookbehind."
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /(?<=\\1(?=(a)))/;',
        []
    ],
    [
        'no-useless-backreference',
        'const re = /(?=(?<=(a))\\1)/;',
        []
    ],
    [
        'no-useless-backreference',
        'const re = /(?i:(a))\\1|\\1(?-i:b)(c)/;',
        [
            "1:12 Backreference '\\1' will be ignored. It references group '(a)' which is in another alternative."
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /\\k<a>/;',
        []
    ],
    [
        'no-useless-backreference',
        'const re = /[\\k<a>]\\1(a)/;',
        [
            "1:12 Backreference '\\1' will be ignored. It references group '(a)' which appears later in the pattern."
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /[(]\\1(a)/;',
        [
            "1:12 Backreference '\\1' will be ignored. It references group '(a)' which appears later in the pattern."
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /\\(\\1(a)/;',
        [
            "1:12 Backreference '\\1' will be ignored. It references group '(a)' which appears later in the pattern."
        ]
    ],
    [
        'no-useless-backreference',
        "const re = new RegExp('\\\\1(a)');",
        [
            "1:12 Backreference '\\1' will be ignored. It references group '(a)' which appears later in the pattern."
        ]
    ],
    [
        'no-useless-backreference',
        "const re = RegExp('\\\\1(a)', 'u');",
        [
            "1:12 Backreference '\\1' will be ignored. It references group '(a)' which appears later in the pattern."
        ]
    ],
    [
        'no-useless-backreference',
        "const re = new RegExp('\\\\1(a)', flags);",
        [
            "1:12 Backreference '\\1' will be ignored. It references group '(a)' which appears later in the pattern."
        ]
    ],
    [
        'no-useless-backreference',
        'const re = new RegExp(`\\\\1(a)`);',
        [
            "1:12 Backreference '\\1' will be ignored. It references group '(a)' which appears later in the pattern."
        ]
    ],
    [
        'no-useless-backreference',
        `const re = new RegExp(\`\\\\1(a)\${x}\`);`,
        []
    ],
    [
        'no-useless-backreference',
        "const re = new RegExp('\\\\1(a', 'g');",
        []
    ],
    [
        'no-useless-backreference',
        'const re = new RegExp(pattern);',
        []
    ],
    [
        'no-useless-backreference',
        'const re = new RegExp();',
        []
    ],
    [
        'no-useless-backreference',
        "const re = window.RegExp('\\\\1(a)');",
        [
            "1:12 Backreference '\\1' will be ignored. It references group '(a)' which appears later in the pattern."
        ]
    ],
    [
        'no-useless-backreference',
        "const re = globalThis.RegExp('\\\\1(a)');",
        [
            "1:12 Backreference '\\1' will be ignored. It references group '(a)' which appears later in the pattern."
        ]
    ],
    [
        'no-useless-backreference',
        "const re = foo.RegExp('\\\\1(a)');",
        []
    ],
    [
        'no-useless-backreference',
        "const RegExp = Foo; const re = new RegExp('\\\\1(a)');",
        []
    ],
    [
        'no-useless-backreference',
        'const re = /(a)\\k<a>/;',
        []
    ],
    [
        'no-useless-backreference',
        'const re = /(a)\\0/;',
        []
    ],
    [
        'no-useless-backreference',
        'new RegExp(/(a)\\1/);',
        []
    ],
    [
        'no-useless-call',
        'foo.call(undefined, 1);',
        [
            "1:1 Unnecessary '.call()'."
        ]
    ],
    [
        'no-useless-call',
        'foo.call(null, 1);',
        [
            "1:1 Unnecessary '.call()'."
        ]
    ],
    [
        'no-useless-call',
        'foo.call(void 0, 1);',
        [
            "1:1 Unnecessary '.call()'."
        ]
    ],
    [
        'no-useless-call',
        'foo.call(this, 1);',
        []
    ],
    [
        'no-useless-call',
        'foo.call();',
        []
    ],
    [
        'no-useless-call',
        'foo.apply(undefined, [1, 2]);',
        [
            "1:1 Unnecessary '.apply()'."
        ]
    ],
    [
        'no-useless-call',
        'foo.apply(null, args);',
        []
    ],
    [
        'no-useless-call',
        'foo.apply(undefined);',
        []
    ],
    [
        'no-useless-call',
        'obj.foo.call(obj, 1);',
        [
            "1:1 Unnecessary '.call()'."
        ]
    ],
    [
        'no-useless-call',
        'obj.foo.call(other, 1);',
        []
    ],
    [
        'no-useless-call',
        'obj.foo.apply(obj, [1]);',
        [
            "1:1 Unnecessary '.apply()'."
        ]
    ],
    [
        'no-useless-call',
        'obj.foo.apply(obj, args);',
        []
    ],
    [
        'no-useless-call',
        'a.b.c.call(a.b, 1);',
        [
            "1:1 Unnecessary '.call()'."
        ]
    ],
    [
        'no-useless-call',
        'a.b.c.call(a.c, 1);',
        []
    ],
    [
        'no-useless-call',
        'a[0].c.call(a[0], 1);',
        [
            "1:1 Unnecessary '.call()'."
        ]
    ],
    [
        'no-useless-call',
        'a[0].c.call(a[0x0], 1);',
        []
    ],
    [
        'no-useless-call',
        'a.b.c.call((a).b, 1);',
        []
    ],
    [
        'no-useless-call',
        'a.b.call((a), 1);',
        [
            "1:1 Unnecessary '.call()'."
        ]
    ],
    [
        'no-useless-call',
        'a[1n].c.call(a[1n], 1);',
        [
            "1:1 Unnecessary '.call()'."
        ]
    ],
    [
        'no-useless-call',
        'a.b.call(a , 1);',
        [
            "1:1 Unnecessary '.call()'."
        ]
    ],
    [
        'no-useless-call',
        'a.b.call(/* x */ a, 1);',
        [
            "1:1 Unnecessary '.call()'."
        ]
    ],
    [
        'no-useless-call',
        'obj?.foo.call(obj, 1);',
        [
            "1:1 Unnecessary '.call()'."
        ]
    ],
    [
        'no-useless-call',
        'obj.foo?.call(obj, 1);',
        [
            "1:1 Unnecessary '.call()'."
        ]
    ],
    [
        'no-useless-call',
        '(obj?.foo).call(obj, 1);',
        [
            "1:1 Unnecessary '.call()'."
        ]
    ],
    [
        'no-useless-call',
        'obj.foo["call"](obj, 1);',
        []
    ],
    [
        'no-useless-call',
        'class A { #call() {} m() { this.#call(undefined); } }',
        []
    ],
    [
        'no-useless-call',
        'foo.bind(undefined);',
        []
    ],
    [
        'no-useless-call',
        'foo.call(...args);',
        []
    ],
    [
        'no-useless-call',
        'this.foo.call(this, 1);',
        [
            "1:1 Unnecessary '.call()'."
        ]
    ],
    [
        'no-useless-call',
        'obj.foo.call(...args);',
        []
    ],
    [
        'no-useless-call',
        'foo.call(undefined);',
        [
            "1:1 Unnecessary '.call()'."
        ]
    ],
    [
        'no-useless-call',
        'foo.call(1, 2, 3);',
        []
    ],
    [
        'no-useless-call',
        'foo.call(-obj, 1, 2);',
        []
    ],
    [
        'no-useless-call',
        'call(null, 1, 2);',
        []
    ],
    [
        'no-useless-call',
        'foo[call](undefined, 1, 2);',
        []
    ],
    [
        'no-useless-call',
        'foo.bind(null, [1, 2]);',
        []
    ],
    [
        'no-useless-call',
        'a?.b.c.call(a?.b, 1);',
        [
            "1:1 Unnecessary '.call()'."
        ]
    ],
    [
        'no-useless-call',
        'a.b.c.call(a?.b, 1);',
        []
    ],
    [
        'no-useless-call',
        '(a?.b).c.call(a?.b);',
        [
            "1:1 Unnecessary '.call()'."
        ]
    ],
    [
        'no-useless-catch',
        'try { foo(); } catch (e) { throw e; }',
        [
            '1:1 Unnecessary try/catch wrapper.'
        ]
    ],
    [
        'no-useless-catch',
        'try { foo(); } catch (e) { throw e; } finally { bar(); }',
        [
            '1:16 Unnecessary catch clause.'
        ]
    ],
    [
        'no-useless-catch',
        'try { foo(); } catch (e) { bar(); throw e; }',
        []
    ],
    [
        'no-useless-catch',
        'try { foo(); } catch (e) { throw err; }',
        []
    ],
    [
        'no-useless-catch',
        'try { foo(); } catch { throw e; }',
        []
    ],
    [
        'no-useless-catch',
        'try { foo(); } catch ({message}) { throw message; }',
        []
    ],
    [
        'no-useless-catch',
        'try { foo(); } catch (e) { throw new Error(e); }',
        []
    ],
    [
        'no-useless-catch',
        'try { foo(); } catch (e) { }',
        []
    ],
    [
        'no-useless-catch',
        'try { foo(); } catch (e) { throw e; bar(); }',
        [
            '1:1 Unnecessary try/catch wrapper.'
        ]
    ],
    [
        'no-useless-catch',
        'try { foo(); } finally { bar(); }',
        []
    ],
    [
        'no-useless-computed-key',
        "const a = {['b']: 1};",
        [
            "1:12 Unnecessarily computed property ['b'] found."
        ]
    ],
    [
        'no-useless-computed-key',
        'const a = {[0]: 1, [1.5]: 2, [0x10]: 3};',
        [
            '1:12 Unnecessarily computed property [0] found.',
            '1:20 Unnecessarily computed property [1.5] found.',
            '1:30 Unnecessarily computed property [0x10] found.'
        ]
    ],
    [
        'no-useless-computed-key',
        'const a = {[b]: 1};',
        []
    ],
    [
        'no-useless-computed-key',
        'const a = {[`b`]: 1};',
        []
    ],
    [
        'no-useless-computed-key',
        'const a = {[1n]: 1, [true]: 2, [null]: 3, [/x/]: 4};',
        []
    ],
    [
        'no-useless-computed-key',
        "const a = {['__proto__']: 1};",
        []
    ],
    [
        'no-useless-computed-key',
        "const a = {'__proto__': 1, ['__proto__']() {}, get ['b']() { return 1; }};",
        [
            "1:48 Unnecessarily computed property ['b'] found."
        ]
    ],
    [
        'no-useless-computed-key',
        "const {['__proto__']: a, ['b']: c} = obj;",
        [
            "1:8 Unnecessarily computed property ['__proto__'] found.",
            "1:26 Unnecessarily computed property ['b'] found."
        ]
    ],
    [
        'no-useless-computed-key',
        "({['a']: b} = obj);",
        [
            "1:3 Unnecessarily computed property ['a'] found."
        ]
    ],
    [
        'no-useless-computed-key',
        "const a = {['b']() {}, async *['c']() {}};",
        [
            "1:12 Unnecessarily computed property ['b'] found.",
            "1:24 Unnecessarily computed property ['c'] found."
        ]
    ],
    [
        'no-useless-computed-key',
        "class A { ['b']() {} static ['c']() {} }",
        [
            "1:11 Unnecessarily computed property ['b'] found.",
            "1:22 Unnecessarily computed property ['c'] found."
        ]
    ],
    [
        'no-useless-computed-key',
        "class A { ['constructor']() {} static ['constructor']() {} }",
        [
            "1:32 Unnecessarily computed property ['constructor'] found."
        ]
    ],
    [
        'no-useless-computed-key',
        "class A { static ['prototype']() {} ['prototype']() {} }",
        [
            "1:37 Unnecessarily computed property ['prototype'] found."
        ]
    ],
    [
        'no-useless-computed-key',
        "class A { ['b'] = 1; static ['c'] = 2; ['d']; }",
        [
            "1:11 Unnecessarily computed property ['b'] found.",
            "1:22 Unnecessarily computed property ['c'] found.",
            "1:40 Unnecessarily computed property ['d'] found."
        ]
    ],
    [
        'no-useless-computed-key',
        "class A { ['constructor']; static ['constructor']; static ['prototype']; ['prototype']; }",
        [
            "1:74 Unnecessarily computed property ['prototype'] found."
        ]
    ],
    [
        'no-useless-computed-key',
        "class A { get ['b']() { return 1; } set ['b'](v) {} }",
        [
            "1:11 Unnecessarily computed property ['b'] found.",
            "1:37 Unnecessarily computed property ['b'] found."
        ]
    ],
    [
        'no-useless-computed-key',
        "class A { 'b'() {} b = 1; [b] = 2; }",
        []
    ],
    [
        'no-useless-computed-key',
        "const a = {[ 'b' ]: 1, [('c')]: 2};",
        [
            "1:12 Unnecessarily computed property ['b'] found.",
            "1:24 Unnecessarily computed property ['c'] found."
        ]
    ],
    [
        'no-useless-computed-key',
        "const a = {['b' + 'c']: 1};",
        []
    ],
    [
        'no-useless-concat',
        'const s = "a" + "b";',
        [
            '1:15 Unexpected string concatenation of literals.'
        ]
    ],
    [
        'no-useless-concat',
        'const s = "a" + `b`;',
        [
            '1:15 Unexpected string concatenation of literals.'
        ]
    ],
    [
        'no-useless-concat',
        'const s = `a` + `b`;',
        [
            '1:15 Unexpected string concatenation of literals.'
        ]
    ],
    [
        'no-useless-concat',
        'const s = "a" + "b" + "c";',
        [
            '1:15 Unexpected string concatenation of literals.',
            '1:21 Unexpected string concatenation of literals.'
        ]
    ],
    [
        'no-useless-concat',
        'const s = foo + "a" + "b";',
        [
            '1:21 Unexpected string concatenation of literals.'
        ]
    ],
    [
        'no-useless-concat',
        'const s = "a" + "b" + foo;',
        [
            '1:15 Unexpected string concatenation of literals.'
        ]
    ],
    [
        'no-useless-concat',
        'const s = "a" + (foo + "b");',
        []
    ],
    [
        'no-useless-concat',
        'const s = "a" + ("b" + foo);',
        [
            '1:15 Unexpected string concatenation of literals.'
        ]
    ],
    [
        'no-useless-concat',
        'const s = ("a") + ("b");',
        [
            '1:17 Unexpected string concatenation of literals.'
        ]
    ],
    [
        'no-useless-concat',
        'const s = "a" /* + */ + "b";',
        [
            '1:23 Unexpected string concatenation of literals.'
        ]
    ],
    [
        'no-useless-concat',
        'const s = "a" /* x */ + /* y */ "b";',
        [
            '1:23 Unexpected string concatenation of literals.'
        ]
    ],
    [
        'no-useless-concat',
        'const s = "a" +\n    "b";',
        []
    ],
    [
        'no-useless-concat',
        'const s = "a"\n    + "b";',
        []
    ],
    [
        'no-useless-concat',
        'const s = `a\nb` + "c";',
        [
            '2:4 Unexpected string concatenation of literals.'
        ]
    ],
    [
        'no-useless-concat',
        'const s = "a" + `b\nc`;',
        [
            '1:15 Unexpected string concatenation of literals.'
        ]
    ],
    [
        'no-useless-concat',
        'const s = "a" + 1;',
        []
    ],
    [
        'no-useless-concat',
        'const s = 1 + 2;',
        []
    ],
    [
        'no-useless-concat',
        'const s = "a" - "b";',
        []
    ],
    [
        'no-useless-concat',
        'const s = foo + bar;',
        []
    ],
    [
        'no-useless-concat',
        'const s = "a" + foo + "b";',
        []
    ],
    [
        'no-useless-concat',
        "x += 'a' + 'b';",
        [
            '1:10 Unexpected string concatenation of literals.'
        ]
    ],
    [
        'no-useless-concat',
        'const s = ("a" + "b") + "c";',
        [
            '1:16 Unexpected string concatenation of literals.',
            '1:23 Unexpected string concatenation of literals.'
        ]
    ],
    [
        'no-useless-concat',
        'const s = +foo + "a";',
        []
    ],
    [
        'no-useless-concat',
        'const s = "a" /* x */+ "b" + foo;',
        [
            '1:22 Unexpected string concatenation of literals.'
        ]
    ],
    [
        'no-useless-concat',
        "export const a = 'a' /* + */ + 'b';",
        [
            '1:30 Unexpected string concatenation of literals.'
        ]
    ],
    [
        'no-useless-constructor',
        'class A { constructor() {} }',
        [
            '1:11 Useless constructor.'
        ]
    ],
    [
        'no-useless-constructor',
        'class A { constructor() { doSomething(); } }',
        []
    ],
    [
        'no-useless-constructor',
        'class A { constructor(a) {} }',
        [
            '1:11 Useless constructor.'
        ]
    ],
    [
        'no-useless-constructor',
        "class A { constructor() { 'use strict'; } }",
        []
    ],
    [
        'no-useless-constructor',
        'class A extends B { constructor() {} }',
        []
    ],
    [
        'no-useless-constructor',
        'class A extends B { constructor() { super(); } }',
        [
            '1:21 Useless constructor.'
        ]
    ],
    [
        'no-useless-constructor',
        'class A extends B { constructor(a, b) { super(a, b); } }',
        [
            '1:21 Useless constructor.'
        ]
    ],
    [
        'no-useless-constructor',
        'class A extends B { constructor(a, b) { super(b, a); } }',
        []
    ],
    [
        'no-useless-constructor',
        'class A extends B { constructor(a, b) { super(a); } }',
        []
    ],
    [
        'no-useless-constructor',
        'class A extends B { constructor(a) { super(a, 1); } }',
        []
    ],
    [
        'no-useless-constructor',
        'class A extends B { constructor(...args) { super(...args); } }',
        [
            '1:21 Useless constructor.'
        ]
    ],
    [
        'no-useless-constructor',
        'class A extends B { constructor(a, ...args) { super(a, ...args); } }',
        [
            '1:21 Useless constructor.'
        ]
    ],
    [
        'no-useless-constructor',
        'class A extends B { constructor(...args) { super(args); } }',
        []
    ],
    [
        'no-useless-constructor',
        'class A extends B { constructor(a) { super(...a); } }',
        []
    ],
    [
        'no-useless-constructor',
        'class A extends B { constructor() { super(...arguments); } }',
        [
            '1:21 Useless constructor.'
        ]
    ],
    [
        'no-useless-constructor',
        'class A extends B { constructor(a, b) { super(...arguments); } }',
        [
            '1:21 Useless constructor.'
        ]
    ],
    [
        'no-useless-constructor',
        'class A extends B { constructor(a = 1) { super(...arguments); } }',
        []
    ],
    [
        'no-useless-constructor',
        'class A extends B { constructor({a}) { super(a); } }',
        []
    ],
    [
        'no-useless-constructor',
        'class A extends B { constructor(...[a]) { super(...arguments); } }',
        [
            '1:21 Useless constructor.'
        ]
    ],
    [
        'no-useless-constructor',
        'class A extends B { constructor(...[a]) { super(...a); } }',
        []
    ],
    [
        'no-useless-constructor',
        'class A extends B { constructor() { super(...foo); } }',
        []
    ],
    [
        'no-useless-constructor',
        'class A extends B { constructor() { super(); doSomething(); } }',
        []
    ],
    [
        'no-useless-constructor',
        'class A extends B { constructor() { super.foo(); } }',
        []
    ],
    [
        'no-useless-constructor',
        'class A extends B { constructor() { foo(); } }',
        []
    ],
    [
        'no-useless-constructor',
        'class A extends B { constructor() { return; } }',
        []
    ],
    [
        'no-useless-constructor',
        'class A { method() {} static constructor() {} }',
        []
    ],
    [
        'no-useless-constructor',
        "class A { 'constructor'() {} }",
        [
            '1:11 Useless constructor.'
        ]
    ],
    [
        'no-useless-constructor',
        'const C = class extends B { constructor(a) { super(a); } };',
        [
            '1:29 Useless constructor.'
        ]
    ],
    [
        'no-useless-constructor',
        'class A extends B { constructor(a) { super(a.b); } }',
        []
    ],
    [
        'no-useless-constructor',
        'class A extends B { constructor() { foo; } }',
        []
    ],
    [
        'no-useless-escape',
        'const re = /\u{1f600}\\./u;',
        []
    ],
    [
        'no-useless-escape',
        'const s = `\\a``x`;',
        [
            '1:12 Unnecessary escape character: \\a.'
        ]
    ],
    [
        'no-useless-escape',
        "const s = '\\\u2028';",
        []
    ],
    [
        'no-useless-escape',
        'const s = `\\\r\nx`;',
        []
    ],
    [
        'no-useless-escape',
        "const s = '\\a';",
        [
            '1:12 Unnecessary escape character: \\a.'
        ]
    ],
    [
        'no-useless-escape',
        'const s = "\\a";',
        [
            '1:12 Unnecessary escape character: \\a.'
        ]
    ],
    [
        'no-useless-escape',
        "const s = '\\'';",
        []
    ],
    [
        'no-useless-escape',
        'const s = "\\"";',
        []
    ],
    [
        'no-useless-escape',
        'const s = \'\\"\';',
        [
            '1:12 Unnecessary escape character: \\".'
        ]
    ],
    [
        'no-useless-escape',
        'const s = "\\\'";',
        [
            "1:12 Unnecessary escape character: \\'."
        ]
    ],
    [
        'no-useless-escape',
        "const s = '\\\\';",
        []
    ],
    [
        'no-useless-escape',
        "const s = '\\n\\r\\v\\t\\b\\f\\x41\\u0041\\u{41}';",
        []
    ],
    [
        'no-useless-escape',
        "const s = '\\0';",
        []
    ],
    [
        'no-useless-escape',
        "const s = '\\#\\@\\.\\-';",
        [
            '1:12 Unnecessary escape character: \\#.',
            '1:14 Unnecessary escape character: \\@.',
            '1:16 Unnecessary escape character: \\..',
            '1:18 Unnecessary escape character: \\-.'
        ]
    ],
    [
        'no-useless-escape',
        "const s = 'a\\\nb';",
        []
    ],
    [
        'no-useless-escape',
        "const s = 'a\\\r\nb';",
        []
    ],
    [
        'no-useless-escape',
        "const s = '\\\u{1f600}';",
        [
            '1:12 Unnecessary escape character: \\\u{1f600}.'
        ]
    ],
    [
        'no-useless-escape',
        "const s = '\\\u00e9';",
        [
            '1:12 Unnecessary escape character: \\\u00e9.'
        ]
    ],
    [
        'no-useless-escape',
        "const s = 'a\\\\\\b\\c';",
        [
            '1:17 Unnecessary escape character: \\c.'
        ]
    ],
    [
        'no-useless-escape',
        'const s = `\\a`;',
        [
            '1:12 Unnecessary escape character: \\a.'
        ]
    ],
    [
        'no-useless-escape',
        'const s = `\\``;',
        []
    ],
    [
        'no-useless-escape',
        `const s = \`\\\${x}\`;`,
        []
    ],
    [
        'no-useless-escape',
        'const s = `\\$`;',
        [
            '1:12 Unnecessary escape character: \\$.'
        ]
    ],
    [
        'no-useless-escape',
        'const s = `\\$a`;',
        [
            '1:12 Unnecessary escape character: \\$.'
        ]
    ],
    [
        'no-useless-escape',
        'const s = `$\\{x}`;',
        []
    ],
    [
        'no-useless-escape',
        'const s = `\\{x}`;',
        [
            '1:12 Unnecessary escape character: \\{.'
        ]
    ],
    [
        'no-useless-escape',
        `const s = \`a\${x}\\{\`;`,
        [
            '1:17 Unnecessary escape character: \\{.'
        ]
    ],
    [
        'no-useless-escape',
        `const s = \`\\$\${x}\`;`,
        [
            '1:12 Unnecessary escape character: \\$.'
        ]
    ],
    [
        'no-useless-escape',
        `const s = \`\\\\\${x}\`;`,
        []
    ],
    [
        'no-useless-escape',
        'const s = `\\\'\\"`;',
        [
            "1:12 Unnecessary escape character: \\'.",
            '1:14 Unnecessary escape character: \\".'
        ]
    ],
    [
        'no-useless-escape',
        `const s = \`a\${b}\\.\${c}\\.\`;`,
        [
            '1:17 Unnecessary escape character: \\..',
            '1:23 Unnecessary escape character: \\..'
        ]
    ],
    [
        'no-useless-escape',
        'const s = tag`\\a`;',
        []
    ],
    [
        'no-useless-escape',
        `const s = tag\`a\${\`\\a\`}\`;`,
        [
            '1:19 Unnecessary escape character: \\a.'
        ]
    ],
    [
        'no-useless-escape',
        `const s = \`a\${tag\`\\a\`}\`;`,
        []
    ],
    [
        'no-useless-escape',
        "const s = {'\\a': 1};",
        [
            '1:13 Unnecessary escape character: \\a.'
        ]
    ],
    [
        'no-useless-escape',
        "import x from './a\\.js';",
        [
            '1:19 Unnecessary escape character: \\..'
        ]
    ],
    [
        'no-useless-escape',
        "'use \\strict';",
        [
            '1:6 Unnecessary escape character: \\s.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /\\a/;',
        [
            '1:13 Unnecessary escape character: \\a.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /\\a/i.source;',
        [
            '1:13 Unnecessary escape character: \\a.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /\\//;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /[\\/]/;',
        [
            '1:14 Unnecessary escape character: \\/.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /\\-/;',
        [
            '1:13 Unnecessary escape character: \\-.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /[a\\-z]/;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /[\\-az]/;',
        [
            '1:14 Unnecessary escape character: \\-.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /[az\\-]/;',
        [
            '1:16 Unnecessary escape character: \\-.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /[^\\-az]/;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /[\\-]/;',
        [
            '1:14 Unnecessary escape character: \\-.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /[\\-]/u;',
        [
            '1:14 Unnecessary escape character: \\-.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /[a\\-z]/u;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /[\\^]/;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /[a\\^]/;',
        [
            '1:15 Unnecessary escape character: \\^.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /[^\\^]/;',
        [
            '1:15 Unnecessary escape character: \\^.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /\\^/;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /[\\.\\*\\+\\?\\(\\)\\{\\}\\|\\$]/;',
        [
            '1:14 Unnecessary escape character: \\..',
            '1:16 Unnecessary escape character: \\*.',
            '1:18 Unnecessary escape character: \\+.',
            '1:20 Unnecessary escape character: \\?.',
            '1:22 Unnecessary escape character: \\(.',
            '1:24 Unnecessary escape character: \\).',
            '1:26 Unnecessary escape character: \\{.',
            '1:28 Unnecessary escape character: \\}.',
            '1:30 Unnecessary escape character: \\|.',
            '1:32 Unnecessary escape character: \\$.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /\\.\\*\\+\\?\\(\\)\\{\\}\\|\\$\\[\\]/;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /[\\[\\]\\\\]/;',
        [
            '1:14 Unnecessary escape character: \\[.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /[\\.]/u;',
        [
            '1:14 Unnecessary escape character: \\..'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /\\k/;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /[\\k]/;',
        [
            '1:14 Unnecessary escape character: \\k.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /\\B[\\B]/;',
        [
            '1:16 Unnecessary escape character: \\B.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /\\b[\\b]/;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /\\8\\9[\\8]/;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /\\1\\2\\012[\\1]/;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /\\p\\P\\x\\u\\c/;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /\\c1[\\c1][\\c_]/;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /\\cA/;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /\\d\\D\\w\\W\\s\\S/;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /\\p{L}[\\p{L}]/u;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /\\u{41}\\x41\\u0041/u;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /\\u{41}/;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /\\ud83d\\ude00/u;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /\\\u{1f600}/;',
        [
            '1:13 Unnecessary escape character: \\\ud83d.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /[\\\u{1f600}]/;',
        [
            '1:14 Unnecessary escape character: \\\ud83d.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /\\\u00e9\\ /;',
        [
            '1:13 Unnecessary escape character: \\\u00e9.',
            '1:15 Unnecessary escape character: \\ .'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /\\\'\\"/;',
        [
            "1:13 Unnecessary escape character: \\'.",
            '1:15 Unnecessary escape character: \\".'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /\\#\\:\\%/;',
        [
            '1:13 Unnecessary escape character: \\#.',
            '1:15 Unnecessary escape character: \\:.',
            '1:17 Unnecessary escape character: \\%.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /(?<a>x)\\k<a>/;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /(?<\\u0061>x)\\k<a>/;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /(?<=\\a)(?<!\\a)(?=\\a)(?!\\a)(?:\\a)/;',
        [
            '1:17 Unnecessary escape character: \\a.',
            '1:24 Unnecessary escape character: \\a.',
            '1:30 Unnecessary escape character: \\a.',
            '1:36 Unnecessary escape character: \\a.',
            '1:42 Unnecessary escape character: \\a.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /(a)\\1\\a/;',
        [
            '1:18 Unnecessary escape character: \\a.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /\\0\\00\\07/;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /[\\q{\\&\\-}]/v;',
        [
            '1:17 Unnecessary escape character: \\&.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /[\\.]/v;',
        [
            '1:14 Unnecessary escape character: \\..'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /[\\-]/v;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /[\\(\\)\\[\\]\\{\\}\\/\\|\\-\\\\]/v;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /[\\&\\&]/v;',
        [
            '1:14 Unnecessary escape character: \\&.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /[&\\&]/v;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /[\\&&]/v;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /[a\\&b]/v;',
        [
            '1:15 Unnecessary escape character: \\&.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /[\\!\\#\\$\\%\\*\\+\\,\\.\\:\\;\\<\\=\\>\\?\\@\\`\\~]/v;',
        [
            '1:14 Unnecessary escape character: \\!.',
            '1:16 Unnecessary escape character: \\#.',
            '1:18 Unnecessary escape character: \\$.',
            '1:20 Unnecessary escape character: \\%.',
            '1:22 Unnecessary escape character: \\*.',
            '1:24 Unnecessary escape character: \\+.',
            '1:26 Unnecessary escape character: \\,.',
            '1:28 Unnecessary escape character: \\..',
            '1:30 Unnecessary escape character: \\:.',
            '1:32 Unnecessary escape character: \\;.',
            '1:34 Unnecessary escape character: \\<.',
            '1:36 Unnecessary escape character: \\=.',
            '1:38 Unnecessary escape character: \\>.',
            '1:40 Unnecessary escape character: \\?.',
            '1:42 Unnecessary escape character: \\@.',
            '1:44 Unnecessary escape character: \\`.',
            '1:46 Unnecessary escape character: \\~.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /[\\^]/v;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /[^\\^]/v;',
        [
            '1:15 Unnecessary escape character: \\^.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /[a^\\^]/v;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /[^^\\^]/v;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /[^a^\\^]/v;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /[\\^\\^]/v;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /[[\\.]--[a]]/v;',
        [
            '1:15 Unnecessary escape character: \\..'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /[\\.&&\\.]/v;',
        [
            '1:14 Unnecessary escape character: \\..',
            '1:18 Unnecessary escape character: \\..'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /[\\q{\\.|\\&}]/v;',
        [
            '1:17 Unnecessary escape character: \\..',
            '1:20 Unnecessary escape character: \\&.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /[\\q{a\\&&}]/v;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /[\\q{\\b}\\b]/v;',
        []
    ],
    [
        'no-useless-escape',
        'const re = /[a-z\\-]/;',
        [
            '1:17 Unnecessary escape character: \\-.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /[\\--a]/;',
        [
            '1:14 Unnecessary escape character: \\-.'
        ]
    ],
    [
        'no-useless-escape',
        "const re = new RegExp('\\\\a');",
        []
    ],
    [
        'no-useless-escape',
        'const re = /\\a/\n    ;',
        [
            '1:13 Unnecessary escape character: \\a.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /[\\q{abc}]/;',
        [
            '1:14 Unnecessary escape character: \\q.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /[\\q{a\\!b}]/v;',
        [
            '1:18 Unnecessary escape character: \\!.'
        ]
    ],
    [
        'no-useless-escape',
        `const s = "\\\${";`,
        [
            '1:12 Unnecessary escape character: \\$.'
        ]
    ],
    [
        'no-useless-escape',
        'const s = "$\\{";',
        [
            '1:13 Unnecessary escape character: \\{.'
        ]
    ],
    [
        'no-useless-escape',
        'const re = /[\\&&]/;',
        [
            '1:14 Unnecessary escape character: \\&.'
        ]
    ],
    [
        'no-useless-rename',
        'const {a: a} = obj;',
        [
            '1:8 Destructuring assignment a unnecessarily renamed.'
        ]
    ],
    [
        'no-useless-rename',
        'const {a: b} = obj;',
        []
    ],
    [
        'no-useless-rename',
        'const {a} = obj;',
        []
    ],
    [
        'no-useless-rename',
        "const {'a': a} = obj;",
        [
            '1:8 Destructuring assignment a unnecessarily renamed.'
        ]
    ],
    [
        'no-useless-rename',
        'const {1: a} = obj;',
        []
    ],
    [
        'no-useless-rename',
        'const {[a]: a} = obj;',
        []
    ],
    [
        'no-useless-rename',
        'const {a: a = 1} = obj;',
        [
            '1:8 Destructuring assignment a unnecessarily renamed.'
        ]
    ],
    [
        'no-useless-rename',
        'const {a: {a}} = obj;',
        []
    ],
    [
        'no-useless-rename',
        'const {a: {b: b}} = obj;',
        [
            '1:12 Destructuring assignment b unnecessarily renamed.'
        ]
    ],
    [
        'no-useless-rename',
        'const {a: a, ...rest} = obj;',
        [
            '1:8 Destructuring assignment a unnecessarily renamed.'
        ]
    ],
    [
        'no-useless-rename',
        '({a: a} = obj);',
        [
            '1:3 Destructuring assignment a unnecessarily renamed.'
        ]
    ],
    [
        'no-useless-rename',
        '({a: this.a} = obj);',
        []
    ],
    [
        'no-useless-rename',
        'function f({a: a}) {}',
        [
            '1:13 Destructuring assignment a unnecessarily renamed.'
        ]
    ],
    [
        'no-useless-rename',
        'const {a: [a]} = obj;',
        []
    ],
    [
        'no-useless-rename',
        "import {a as a} from 'x';",
        [
            '1:9 Import a unnecessarily renamed.'
        ]
    ],
    [
        'no-useless-rename',
        "import {a as b} from 'x';",
        []
    ],
    [
        'no-useless-rename',
        "import {a} from 'x';",
        []
    ],
    [
        'no-useless-rename',
        "import {'a' as a} from 'x';",
        [
            '1:9 Import a unnecessarily renamed.'
        ]
    ],
    [
        'no-useless-rename',
        "import a from 'x'; import * as b from 'y';",
        []
    ],
    [
        'no-useless-rename',
        'const a = 1; export {a as a};',
        [
            '1:22 Export a unnecessarily renamed.'
        ]
    ],
    [
        'no-useless-rename',
        'const a = 1; export {a as b};',
        []
    ],
    [
        'no-useless-rename',
        'const a = 1; export {a};',
        []
    ],
    [
        'no-useless-rename',
        "const a = 1; export {a as 'a'};",
        [
            '1:22 Export a unnecessarily renamed.'
        ]
    ],
    [
        'no-useless-rename',
        "export {a as a} from 'x';",
        [
            '1:9 Export a unnecessarily renamed.'
        ]
    ],
    [
        'no-useless-rename',
        "export {'a' as 'a'} from 'x';",
        [
            '1:9 Export a unnecessarily renamed.'
        ]
    ],
    [
        'no-useless-rename',
        "export {'a' as a} from 'x';",
        [
            '1:9 Export a unnecessarily renamed.'
        ]
    ],
    [
        'no-useless-rename',
        "export {default as default} from 'x';",
        [
            '1:9 Export default unnecessarily renamed.'
        ]
    ],
    [
        'no-useless-return',
        'function f() { return; }',
        [
            '1:16 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f() { foo(); return; }',
        [
            '1:23 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { if (a) { return; } }',
        [
            '1:26 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { if (a) { return; } foo(); }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { if (a) { return; } else { foo(); } }',
        [
            '1:26 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { if (a) { foo(); } else { return; } }',
        [
            '1:42 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { if (a) { return; } return; }',
        [
            '1:26 Unnecessary return statement.',
            '1:36 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { if (a) { return; } return 1; }',
        []
    ],
    [
        'no-useless-return',
        'function f() { return; foo(); }',
        []
    ],
    [
        'no-useless-return',
        'function f() { return 1; }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { for (;;) { return; } }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { while (a) { if (a) { return; } } }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { for (const x of a) { return; } }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { try { foo(); } finally { return; } }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { try { foo(); return; } catch (e) { bar(); } }',
        [
            '1:30 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { try { foo(); return; } finally { bar(); } }',
        [
            '1:30 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { try { foo(); return; } catch (e) { bar(); } baz(); }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { try { foo(); } catch (e) { return; } }',
        [
            '1:44 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { try { foo(); } catch (e) { return; } finally { bar(); } }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { try { foo(); } catch (e) { return; } finally { } }',
        [
            '1:44 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { try { foo(); } catch (e) { return; } bar(); }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { try { if (a) { return; } } catch (e) { bar(); } }',
        [
            '1:32 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { try { try { return; } finally { foo(); } bar(); } catch (e) {} }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { switch (a) { case 1: return; case 2: foo(); } }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { switch (a) { case 1: foo(); return; default: } }',
        [
            '1:45 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { switch (a) { case 1: return; break; case 2: foo(); } }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { switch (a) { case 1: if (a) { return; } break; case 2: foo(); } }',
        [
            '1:47 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { switch (a) { case 1: if (a) { return; } break; case 2: foo(); } bar(); }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { switch (a) { case 1: return; case 2: case 3: } }',
        [
            '1:38 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { switch (a) { case 1: return; case 2: break; } foo(); }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { switch (a) { case 1: return; } }',
        [
            '1:38 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { if (a) { return; } function g() {} }',
        [
            '1:26 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { if (a) { return; } { } }',
        [
            '1:26 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { if (a) { return; } ; }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { if (a) { return; } else { throw a; } }',
        [
            '1:26 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { if (a) { return; } else { throw a; } foo(); }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { label: { if (a) { return; } break label; } }',
        [
            '1:35 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { label: { if (a) { return; } break label; } foo(); }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { label: { if (a) { return; } } }',
        [
            '1:35 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { if (a) { return; } else if (b) { return; } }',
        [
            '1:26 Unnecessary return statement.',
            '1:50 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { if (a) { if (b) { return; } } else { foo(); } }',
        [
            '1:35 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { switch (a) { case 1: { return; } case 2: { break; } } foo(); }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { switch (a) { case 1: return; default: { if (a) { break; } } } }',
        []
    ],
    [
        'no-useless-return',
        'const f = () => { foo(); return; };',
        [
            '1:26 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f() { foo(); return; function g() { return; } }',
        [
            '1:23 Unnecessary return statement.',
            '1:46 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { switch (a) { case 1: if (a) { return; } else { return; } break; case 2: foo(); } }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { x: switch (a) { case 1: if (a) { return; } break x; case 2: foo(); } }',
        [
            '1:50 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { throw a; return; }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { with (a) { return; } }',
        [
            "1:17 (parse) Parsing error: 'with' in strict mode"
        ]
    ],
    [
        'no-useless-return',
        'class A { m() { return; } }',
        [
            '1:17 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { if (a) { return; } return; foo(); }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { try { return; } catch (e) { } }',
        [
            '1:23 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { try { foo(); } catch (e) { if (a) { return; } } finally { bar(); } }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { if (a) { try { return; } finally { foo(); } } bar(); }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { switch (a) { case 1: return; } foo(); }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { switch (a) { default: if (b) { return; } } }',
        [
            '1:48 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { if (a) { return; } else { return; } }',
        [
            '1:26 Unnecessary return statement.',
            '1:43 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { foo(); if (a) { return; } return; }',
        [
            '1:33 Unnecessary return statement.',
            '1:43 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'const f = (a) => { if (a) { return; } };',
        [
            '1:29 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { do { return; } while (a); }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { for (const k in a) { if (k) { return; } } }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { label: { return; } }',
        [
            '1:26 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { label: { if (a) { return; } else { break label; } } foo(); }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { try { throw a; } catch (e) { return; } }',
        [
            '1:46 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { try { return; } catch (e) { return; } finally { foo(); } }',
        [
            '1:23 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'for (const item of items) { item.run(function () { foo(); return; }); }',
        [
            '1:59 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f() { function g() { foo(); return; } g(); }',
        [
            '1:38 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { switch (a) { case 1: if (a) { foo(); } else { return; } break; case 2: bar(); } }',
        [
            '1:63 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { switch (a) { case 1: label: { if (a) { break label; } return; } break; case 2: foo(); } }',
        [
            '1:71 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { switch (a) { case 1: try { foo(); return; } catch (e) { bar(); } break; case 2: baz(); } }',
        [
            '1:51 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { switch (a) { case 1: try { foo(); return; } catch (e) { throw e; } break; case 2: bar(); } }',
        []
    ],
    [
        'no-useless-return',
        'function f(a) { switch (a) { case 1: try { foo(); } catch (e) { return; } break; case 2: bar(); } }',
        [
            '1:65 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { switch (a) { case 1: { if (a) { return; } break; } case 2: foo(); } }',
        [
            '1:49 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { switch (a) { case 1: return; case 2: break; case 3: foo(); } }',
        [
            '1:38 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a, b) { switch (a) { case 1: switch (b) { case 2: return; } break; case 3: foo(); } }',
        [
            '1:62 Unnecessary return statement.'
        ]
    ],
    [
        'no-useless-return',
        'function f(a) { switch (a) { case 1: if (a) { return; } return; break; case 2: foo(); } }',
        []
    ],
    [
        'no-var',
        'var a = 1; export {a};',
        [
            '1:1 Unexpected var, use let or const instead.'
        ]
    ],
    [
        'no-var',
        'let a = 1; export {a};',
        []
    ],
    [
        'no-var',
        'for (var a of x) { a(); }',
        [
            '1:6 Unexpected var, use let or const instead.'
        ]
    ],
    [
        'no-var',
        'export function f() { var a; return a; }',
        [
            '1:23 Unexpected var, use let or const instead.'
        ]
    ],
    [
        'operator-assignment',
        'a = a + 1;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (+=).'
        ]
    ],
    [
        'operator-assignment',
        'a = a - 1;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (-=).'
        ]
    ],
    [
        'operator-assignment',
        'a = a * 2;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (*=).'
        ]
    ],
    [
        'operator-assignment',
        'a = 2 * a;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (*=).'
        ]
    ],
    [
        'operator-assignment',
        'a = 2 + a;',
        []
    ],
    [
        'operator-assignment',
        'a = a / 2;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (/=).'
        ]
    ],
    [
        'operator-assignment',
        'a = a % 2;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (%=).'
        ]
    ],
    [
        'operator-assignment',
        'a = a ** 2;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (**=).'
        ]
    ],
    [
        'operator-assignment',
        'a = a << 1;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (<<=).'
        ]
    ],
    [
        'operator-assignment',
        'a = a >> 1;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (>>=).'
        ]
    ],
    [
        'operator-assignment',
        'a = a >>> 1;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (>>>=).'
        ]
    ],
    [
        'operator-assignment',
        'a = a & 1;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (&=).'
        ]
    ],
    [
        'operator-assignment',
        'a = 1 & a;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (&=).'
        ]
    ],
    [
        'operator-assignment',
        'a = a | 1;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (|=).'
        ]
    ],
    [
        'operator-assignment',
        'a = 1 | a;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (|=).'
        ]
    ],
    [
        'operator-assignment',
        'a = a ^ 1;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (^=).'
        ]
    ],
    [
        'operator-assignment',
        'a = 1 ^ a;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (^=).'
        ]
    ],
    [
        'operator-assignment',
        'a = a == 1;',
        []
    ],
    [
        'operator-assignment',
        'a = a && b;',
        []
    ],
    [
        'operator-assignment',
        'a = b + c;',
        []
    ],
    [
        'operator-assignment',
        'a += 1;',
        []
    ],
    [
        'operator-assignment',
        'a.b = a.b + 1;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (+=).'
        ]
    ],
    [
        'operator-assignment',
        'a.b = a["b"] + 1;',
        []
    ],
    [
        'operator-assignment',
        'a[0] = a[0] + 1;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (+=).'
        ]
    ],
    [
        'operator-assignment',
        'a[0] = a[1] + 1;',
        []
    ],
    [
        'operator-assignment',
        'a[1] = a[1.0] + 1;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (+=).'
        ]
    ],
    [
        'operator-assignment',
        'a["1"] = a[1] + 1;',
        []
    ],
    [
        'operator-assignment',
        'a[1n] = a[1n] + 1;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (+=).'
        ]
    ],
    [
        'operator-assignment',
        'a[1n] = a[0x1n] + 1;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (+=).'
        ]
    ],
    [
        'operator-assignment',
        'a[1n] = a[1] + 1;',
        []
    ],
    [
        'operator-assignment',
        'a[/x/g] = a[/x/g] + 1;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (+=).'
        ]
    ],
    [
        'operator-assignment',
        'a[/x/g] = a[/x/i] + 1;',
        []
    ],
    [
        'operator-assignment',
        'a[/x/] = a["/x/"] + 1;',
        []
    ],
    [
        'operator-assignment',
        'a[b] = a[b] + 1;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (+=).'
        ]
    ],
    [
        'operator-assignment',
        'a[b] = a[c] + 1;',
        []
    ],
    [
        'operator-assignment',
        'a[b()] = a[b()] + 1;',
        []
    ],
    [
        'operator-assignment',
        'a.b.c = a.b.c * 2;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (*=).'
        ]
    ],
    [
        'operator-assignment',
        'a.b = a?.b + 1;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (+=).'
        ]
    ],
    [
        'operator-assignment',
        'this.x = this.x + 1;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (+=).'
        ]
    ],
    [
        'operator-assignment',
        'class A { #x; m() { this.#x = this.#x + 1; } }',
        [
            '1:21 Assignment (=) can be replaced with operator assignment (+=).'
        ]
    ],
    [
        'operator-assignment',
        'class A extends B { m() { super.x = super.x + 1; } }',
        [
            '1:27 Assignment (=) can be replaced with operator assignment (+=).'
        ]
    ],
    [
        'operator-assignment',
        '[a] = [a] + 1;',
        []
    ],
    [
        'operator-assignment',
        'a = (a) + 1;',
        [
            '1:1 Assignment (=) can be replaced with operator assignment (+=).'
        ]
    ],
    [
        'operator-assignment',
        'a = a + b + c;',
        []
    ],
    [
        'operator-assignment',
        'a = b + a + c;',
        []
    ],
    [
        'operator-assignment',
        'a.b = a.c + 1;',
        []
    ],
    [
        'operator-assignment',
        'a = (a + 1) * 2;',
        []
    ],
    [
        'operator-assignment',
        'class A { #x = 0; m() { this.x = this.#x + 1; } }',
        []
    ],
    [
        'operator-assignment',
        'this.x = other.x + 1;',
        []
    ],
    [
        'operator-assignment',
        'a.x = b.x + 1;',
        []
    ],
    [
        'operator-assignment',
        'a[/x/] = a[/y/] + 1;',
        []
    ],
    [
        'operator-assignment',
        'a.b = a[b] + 1;',
        []
    ],
    [
        'operator-assignment',
        'x += x + 1;',
        []
    ],
    [
        'operator-assignment',
        'x = -x;',
        []
    ],
    [
        'prefer-arrow-callback',
        'foo(function() {});',
        [
            '1:5 Unexpected function expression.'
        ]
    ],
    [
        'prefer-arrow-callback',
        'foo(function bar() {});',
        [
            '1:5 Unexpected function expression.'
        ]
    ],
    [
        'prefer-arrow-callback',
        'foo(function bar() { bar(); });',
        []
    ],
    [
        'prefer-arrow-callback',
        'foo(function bar(bar) { bar(); });',
        [
            '1:5 Unexpected function expression.'
        ]
    ],
    [
        'prefer-arrow-callback',
        'foo(function() { this.x; });',
        []
    ],
    [
        'prefer-arrow-callback',
        'foo(function() { this.x; }.bind(this));',
        [
            '1:5 Unexpected function expression.'
        ]
    ],
    [
        'prefer-arrow-callback',
        'foo(function() { this.x; }.bind(that));',
        []
    ],
    [
        'prefer-arrow-callback',
        'foo(function() { x; }.bind(that));',
        [
            '1:5 Unexpected function expression.'
        ]
    ],
    [
        'prefer-arrow-callback',
        'foo(function() { x; }.bind(this).bind(that));',
        [
            '1:5 Unexpected function expression.'
        ]
    ],
    [
        'prefer-arrow-callback',
        'foo(function() { this.x; }.bind(that).bind(this));',
        []
    ],
    [
        'prefer-arrow-callback',
        'foo(function() { x; }.bind);',
        []
    ],
    [
        'prefer-arrow-callback',
        'foo(function() { x; }.bind?.(this));',
        [
            '1:5 Unexpected function expression.'
        ]
    ],
    [
        'prefer-arrow-callback',
        'foo((function() { x; })?.bind(this));',
        [
            '1:6 Unexpected function expression.'
        ]
    ],
    [
        'prefer-arrow-callback',
        'foo((function() { x; }?.bind)(this));',
        [
            '1:6 Unexpected function expression.'
        ]
    ],
    [
        'prefer-arrow-callback',
        'foo(function() { x; }[bind](this));',
        [
            '1:5 Unexpected function expression.'
        ]
    ],
    [
        'prefer-arrow-callback',
        'foo(function() { x; }["bind"](this));',
        []
    ],
    [
        'prefer-arrow-callback',
        'foo(function() { x; }.call(this));',
        []
    ],
    [
        'prefer-arrow-callback',
        'foo(function() { arguments; });',
        []
    ],
    [
        'prefer-arrow-callback',
        'foo(function(arguments) { arguments; });',
        [
            "1:14 (parse) Parsing error: Binding 'arguments' in strict mode"
        ]
    ],
    [
        'prefer-arrow-callback',
        'foo(function() { return () => arguments; });',
        []
    ],
    [
        'prefer-arrow-callback',
        'foo(function() { return function() { arguments; }; });',
        [
            '1:5 Unexpected function expression.'
        ]
    ],
    [
        'prefer-arrow-callback',
        'foo(function*() {});',
        []
    ],
    [
        'prefer-arrow-callback',
        'foo(async function() {});',
        [
            '1:5 Unexpected function expression.'
        ]
    ],
    [
        'prefer-arrow-callback',
        'new Foo(function() {});',
        [
            '1:9 Unexpected function expression.'
        ]
    ],
    [
        'prefer-arrow-callback',
        'foo(a || function() {});',
        [
            '1:10 Unexpected function expression.'
        ]
    ],
    [
        'prefer-arrow-callback',
        'foo(a ? function() {} : b);',
        [
            '1:9 Unexpected function expression.'
        ]
    ],
    [
        'prefer-arrow-callback',
        'foo(function() {} ? a : b);',
        []
    ],
    [
        'prefer-arrow-callback',
        '(function() {})();',
        []
    ],
    [
        'prefer-arrow-callback',
        'const f = function() {};',
        []
    ],
    [
        'prefer-arrow-callback',
        'foo(function() { super.x; });',
        [
            "1:18 (parse) Parsing error: 'super' keyword outside a method"
        ]
    ],
    [
        'prefer-arrow-callback',
        'class A extends B { m() { foo(function() { super.x; }); } }',
        [
            "1:44 (parse) Parsing error: 'super' keyword outside a method"
        ]
    ],
    [
        'prefer-arrow-callback',
        'foo(function() { new.target; });',
        []
    ],
    [
        'prefer-arrow-callback',
        'foo(function() { return function() { this.x; }; });',
        [
            '1:5 Unexpected function expression.'
        ]
    ],
    [
        'prefer-arrow-callback',
        'foo(function() { return () => this.x; });',
        []
    ],
    [
        'prefer-arrow-callback',
        'foo(function() { class A { x = this.y; } });',
        []
    ],
    [
        'prefer-arrow-callback',
        'foo(function() { class A { m() { this.y; } } });',
        [
            '1:5 Unexpected function expression.'
        ]
    ],
    [
        'prefer-arrow-callback',
        'foo(function() { class A extends B { x = super.y; } });',
        []
    ],
    [
        'prefer-arrow-callback',
        'foo(function() { const g = () => new.target; });',
        []
    ],
    [
        'prefer-arrow-callback',
        'foo(function f() {}.bind(this));',
        [
            '1:5 Unexpected function expression.'
        ]
    ],
    [
        'prefer-arrow-callback',
        'foo(function f() { f; }.bind(this));',
        []
    ],
    [
        'prefer-arrow-callback',
        'foo?.(function() {});',
        [
            '1:7 Unexpected function expression.'
        ]
    ],
    [
        'prefer-arrow-callback',
        'foo(function() {}.x);',
        []
    ],
    [
        'prefer-arrow-callback',
        'foo(...function() {});',
        []
    ],
    [
        'prefer-arrow-callback',
        'function f() { this.x; }',
        []
    ],
    [
        'prefer-arrow-callback',
        'this.x;',
        []
    ],
    [
        'prefer-arrow-callback',
        'const m = import.meta;',
        []
    ],
    [
        'prefer-arrow-callback',
        'foo(function () { return import.meta.url; });',
        [
            '1:5 Unexpected function expression.'
        ]
    ],
    [
        'prefer-arrow-callback',
        'foo(bar(function () { return 1; }.bind));',
        []
    ],
    [
        'prefer-arrow-callback',
        'foo(new (function () {}.bind)(this));',
        []
    ],
    [
        'prefer-arrow-callback',
        'foo(function () { return this.a; }.bind(this, 1));',
        []
    ],
    [
        'prefer-arrow-callback',
        'foo(function () { function helper() { return this; } helper(); });',
        [
            '1:5 Unexpected function expression.'
        ]
    ],
    [
        'prefer-arrow-callback',
        'class A { #bind() {} m() { foo(function () {}.#bind(this)); } }',
        []
    ],
    [
        'prefer-const',
        'let a = 1; export {a};',
        [
            "1:5 'a' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'let a = 1; a = 2; export {a};',
        []
    ],
    [
        'prefer-const',
        'let {a, b} = x; a = 1; export {a, b};',
        [
            "1:9 'b' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'for (let a of x) { a(); }',
        [
            "1:10 'a' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'for (let i = 0, n = 5; i < n; i++) { x(); }',
        []
    ],
    [
        'prefer-const',
        'for (let i = 0; i < 5;) { x(); }',
        []
    ],
    [
        'prefer-const',
        'let a; a = 1; export {a};',
        [
            "1:8 'a' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'let a = 1, b = 2; b = 3; export {a, b};',
        [
            "1:5 'a' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'for (let a in x) { a = 1; }',
        []
    ],
    [
        'prefer-const',
        'let [a] = x; export {a};',
        [
            "1:6 'a' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'let a; export {a};',
        []
    ],
    [
        'prefer-const',
        'let a = 1; a++; export {a};',
        []
    ],
    [
        'prefer-const',
        'let {a, b} = x; export {a, b};',
        [
            "1:6 'a' is never reassigned. Use 'const' instead.",
            "1:9 'b' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'let [a, b] = x; b = 1; export {a, b};',
        [
            "1:6 'a' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'let a; [a] = [1]; export {a};',
        [
            "1:9 'a' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'let a; ({a} = {}); export {a};',
        [
            "1:10 'a' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'let a = 1; x(() => { a = 2; }); export {a};',
        []
    ],
    [
        'prefer-const',
        'let a; if (x) { a = 1; } export {a};',
        []
    ],
    [
        'prefer-const',
        'let a; a = 1; a = 2; export {a};',
        []
    ],
    [
        'prefer-const',
        'for (let a in x) { a(); }',
        [
            "1:10 'a' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'let a = 1, b; b = 1; export {a, b};',
        [
            "1:5 'a' is never reassigned. Use 'const' instead.",
            "1:15 'b' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'export function f() { let a; a = 1; return a; }',
        [
            "1:30 'a' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'let a; x(); a = 1; export {a};',
        [
            "1:13 'a' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'let a; { a = 1; } export {a};',
        []
    ],
    [
        'prefer-const',
        'let a; export function f() { a = 1; }',
        []
    ],
    [
        'prefer-const',
        'let a, b; [a, b] = [1, 2]; export {a, b};',
        [
            "1:12 'a' is never reassigned. Use 'const' instead.",
            "1:15 'b' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'let a, b = 1; [a, b] = [1, 2]; export {a, b};',
        [
            "1:16 'a' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'let a; for (a of x) { x(); } export {a};',
        []
    ],
    [
        'prefer-const',
        'let a; a ||= 1; export {a};',
        [
            "1:8 'a' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'let a; ({a = 1} = {}); export {a};',
        [
            "1:10 'a' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'export function f(b) { let a; [a, b.c] = [1, 2]; return a; }',
        []
    ],
    [
        'prefer-const',
        'let a; ({a, b: x} = {}); export {a};',
        [
            "1:10 'a' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'let x = 1; export function f() { let a; ({a, b: x} = {}); return [a, x]; }',
        []
    ],
    [
        'prefer-const',
        'let a; f(a); a = 1; export {a};',
        [
            "1:5 'a' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'let a; for (a of x) { f(a); } export {a};',
        []
    ],
    [
        'prefer-const',
        'let a; f(a = 1); export {a};',
        []
    ],
    [
        'prefer-const',
        'let a; let b; [a, b] = [1, 2]; export {a, b};',
        [
            "1:16 'a' is never reassigned. Use 'const' instead.",
            "1:19 'b' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'let a; [a, x.y] = [1, 2]; export {a};',
        []
    ],
    [
        'prefer-const',
        'let a; ({a, b: x.y} = {}); export {a};',
        []
    ],
    [
        'prefer-const',
        'let a; ({a, ...x.y} = {}); export {a};',
        []
    ],
    [
        'prefer-const',
        'let a; [a = 1, x.y = 2] = []; export {a};',
        []
    ],
    [
        'prefer-const',
        'let a; [a, ...x.y] = []; export {a};',
        []
    ],
    [
        'prefer-const',
        'let a; [, a] = []; export {a};',
        [
            "1:11 'a' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'let b = 0; export function f() { let a; [a, b] = [1, 2]; return a; }',
        []
    ],
    [
        'prefer-const',
        'let b = 0; export function f() { let a; ({a, b} = {}); return a; }',
        []
    ],
    [
        'prefer-const',
        'export function f(b) { let a; [a, b] = [1, 2]; return [a, b]; }',
        []
    ],
    [
        'prefer-const',
        'export function f(b) { let a; ({a, c: b} = {}); return [a, b]; }',
        []
    ],
    [
        'prefer-const',
        'export function f() { let a; let b; [a, b] = [1, 2]; return [a, b]; }',
        [
            "1:38 'a' is never reassigned. Use 'const' instead.",
            "1:41 'b' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'export function f() { let a; ({a, b: [c]} = {}); return a; }',
        [
            "1:32 'a' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'export function f() { let a; ({a = 1} = {}); return a; }',
        [
            "1:32 'a' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'export function f() { let a; [[a]] = [[1]]; return a; }',
        [
            "1:32 'a' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'let a; switch (x) { case 1: a = 1; } export {a};',
        []
    ],
    [
        'prefer-const',
        'export class A { static { let a; a = 1; f(a); } }',
        [
            "1:34 'a' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'let a; label: a = 1; export {a};',
        []
    ],
    [
        'prefer-const',
        'let a; if (x) a = 1; export {a};',
        []
    ],
    [
        'prefer-const',
        'for (let a of x) { f(a); }',
        [
            "1:10 'a' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'for (let a = 0; a < 1;) { f(a); }',
        []
    ],
    [
        'prefer-const',
        'for (let a in x) { f(a); }',
        [
            "1:10 'a' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'let a; a += 1; export {a};',
        [
            "1:8 'a' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'let a; a++; export {a};',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres.go();',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\n{ using res = acquire(); res.go(); }',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nfunction f() { { using res = acquire(); res.go(); } }\nf();',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres = 1;',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres++;',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res = 1; }',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res.go(); }',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nfor (using res = acquire(); ;) { res.go(); break; }',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nusing res = obj.res;\nres.go();',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nusing res = arr[0];\nres.go();',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { await using res = acquire(); res.go(); }',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { using res = acquire(); res.go(); }',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { for (await using res of list) { res.go(); } }',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nawait using res = acquire();\nres.go();',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nfor (const item of list) { using res = acquire(item); fns.push(() => res); }',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { fns.push(() => res); }',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nlet count = 0;\nfor (const item of list) { using res = acquire(item);' +
            ' fns.push(() => res.go(count)); count += 1; }',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nusing res = undefined;\nres?.go();',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nexport function f() { using res = acquire(); ' +
            'return res; }\nres.go();',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nexport function f(a) { if (a) { return 1; } else { using res = acquir' +
            'e(); return res.go(); } }',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { return 1; using res = acquire(); }',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nusing fn = function () {};\nfn();',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nres.go();\nusing res = acquire();',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { let res; { using inner = acquire(); res = inner' +
            '.go(); } return res; }',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nexport class C { static { using res = acquire(); res.go(); } }',
        []
    ],
    [
        'prefer-const',
        '/* global acquire, list, fns, obj, arr */\nexport const f = async () => { await using res = acquire(); return re' +
            's.go(); };',
        []
    ],
    [
        'prefer-const',
        'let x; if ((x = foo())) { bar(x); }',
        []
    ],
    [
        'prefer-const',
        'let p; export function f() { let a; [a, ...p] = obj; return a; }',
        []
    ],
    [
        'prefer-const',
        'let p; export function f() { let a; ({a, ...p} = obj); return a; }',
        []
    ],
    [
        'prefer-const',
        'let p; export function f() { let a; [a, [p]] = obj; return a; }',
        []
    ],
    [
        'prefer-const',
        'let p; export function f() { let a; ({a, b: {p}} = obj); return a; }',
        []
    ],
    [
        'prefer-const',
        'let p; export function f() { let a; ({a, p = 1} = obj); return a; }',
        []
    ],
    [
        'prefer-const',
        'export function f() { let a; let b; [a, [b]] = obj; return a + b; }',
        [
            "1:38 'a' is never reassigned. Use 'const' instead.",
            "1:42 'b' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'export function f() { let a; ({a, ...o.p} = obj); return a; }',
        []
    ],
    [
        'prefer-destructuring',
        'const a = b[0];',
        [
            '1:7 Use array destructuring.'
        ]
    ],
    [
        'prefer-destructuring',
        'const a = b.a;',
        [
            '1:7 Use object destructuring.'
        ]
    ],
    [
        'prefer-destructuring',
        'const c = b.a;',
        []
    ],
    [
        'prefer-destructuring',
        'let a; a = b.a;',
        [
            '1:8 Use object destructuring.'
        ]
    ],
    [
        'prefer-destructuring',
        'let a; a = b[0];',
        [
            '1:8 Use array destructuring.'
        ]
    ],
    [
        'prefer-destructuring',
        'const a = b["a"];',
        [
            '1:7 Use object destructuring.'
        ]
    ],
    [
        'prefer-destructuring',
        'const a = b[a];',
        []
    ],
    [
        'prefer-destructuring',
        'const a = b[1.5];',
        []
    ],
    [
        'prefer-destructuring',
        'const a = b["0"];',
        []
    ],
    [
        'prefer-destructuring',
        'x.a = b.a;',
        []
    ],
    [
        'prefer-destructuring',
        'x.y = b[0];',
        [
            '1:1 Use array destructuring.'
        ]
    ],
    [
        'prefer-destructuring',
        'const {a} = b[0];',
        [
            '1:7 Use array destructuring.'
        ]
    ],
    [
        'prefer-destructuring',
        'export class A extends B { m() { const a = super.a; return a; } }',
        []
    ],
    [
        'prefer-destructuring',
        'export class A { #a = 1; m() { const a = this.#a; return a; } }',
        []
    ],
    [
        'prefer-destructuring',
        'let a; a += b.a;',
        []
    ],
    [
        'prefer-destructuring',
        'const a = b?.a;',
        []
    ],
    [
        'prefer-destructuring',
        'const a = b.a.a;',
        [
            '1:7 Use object destructuring.'
        ]
    ],
    [
        'prefer-destructuring',
        'for (const a = b[0]; ;) { break; }',
        [
            '1:12 Use array destructuring.'
        ]
    ],
    [
        'prefer-destructuring',
        'export function f(a = b.a) { return a; }',
        []
    ],
    [
        'prefer-destructuring',
        'const a = b[-1];',
        []
    ],
    [
        'prefer-destructuring',
        'const [a] = b; const c = d.c;',
        [
            '1:22 Use object destructuring.'
        ]
    ],
    [
        'prefer-destructuring',
        'let a; [a] = [b[0]];',
        []
    ],
    [
        'prefer-destructuring',
        'const a = b[0n];',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres.go();',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\n{ using res = acquire(); res.go(); }',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nfunction f() { { using res = acquire(); res.go(); } }\nf();',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres = 1;',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres++;',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res = 1; }',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res.go(); }',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nfor (using res = acquire(); ;) { res.go(); break; }',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nusing res = obj.res;\nres.go();',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nusing res = arr[0];\nres.go();',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { await using res = acquire(); res.go(); }',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { using res = acquire(); res.go(); }',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { for (await using res of list) { res.go(); } }',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nawait using res = acquire();\nres.go();',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nfor (const item of list) { using res = acquire(item); fns.push(() => res); }',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { fns.push(() => res); }',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nlet count = 0;\nfor (const item of list) { using res = acquire(item);' +
            ' fns.push(() => res.go(count)); count += 1; }',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nusing res = undefined;\nres?.go();',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nexport function f() { using res = acquire(); ' +
            'return res; }\nres.go();',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nexport function f(a) { if (a) { return 1; } else { using res = acquir' +
            'e(); return res.go(); } }',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { return 1; using res = acquire(); }',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nusing fn = function () {};\nfn();',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nres.go();\nusing res = acquire();',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { let res; { using inner = acquire(); res = inner' +
            '.go(); } return res; }',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nexport class C { static { using res = acquire(); res.go(); } }',
        []
    ],
    [
        'prefer-destructuring',
        '/* global acquire, list, fns, obj, arr */\nexport const f = async () => { await using res = acquire(); return re' +
            's.go(); };',
        []
    ],
    [
        'prefer-destructuring',
        'await using res = obj.res;',
        []
    ],
    [
        'prefer-exponentiation-operator',
        'Math.pow(a, b);',
        [
            "1:1 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        'Math["pow"](a, b);',
        [
            "1:1 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        'Math?.pow(a, b);',
        [
            "1:1 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        'Math.pow?.(a, b);',
        [
            "1:1 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        '(0, Math.pow)(a, b);',
        [
            "1:1 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        '(Math?.pow)(a, b);',
        [
            "1:1 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        'window.Math.pow(a, b);',
        [
            "1:1 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        'globalThis.Math.pow(a, b);',
        [
            "1:1 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        'self.Math.pow(a, b);',
        [
            "1:1 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        'global.Math.pow(a, b);',
        []
    ],
    [
        'prefer-exponentiation-operator',
        'window.window.Math.pow(a, b);',
        []
    ],
    [
        'prefer-exponentiation-operator',
        'new Math.pow(a, b);',
        []
    ],
    [
        'prefer-exponentiation-operator',
        'Math.pow;',
        []
    ],
    [
        'prefer-exponentiation-operator',
        'Math.max(a, b);',
        []
    ],
    [
        'prefer-exponentiation-operator',
        'const M = Math; M.pow(a, b);',
        [
            "1:17 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        'let M; M = Math; M.pow(a, b);',
        [
            "1:18 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        'const {pow} = Math; pow(a, b);',
        [
            "1:21 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        'const {pow: p} = Math; p(a, b);',
        [
            "1:24 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        'const {pow = 1} = Math; pow(a, b);',
        [
            "1:25 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        'const {max} = Math; max(a, b);',
        []
    ],
    [
        'prefer-exponentiation-operator',
        'const [pow] = Math; pow(a, b);',
        []
    ],
    [
        'prefer-exponentiation-operator',
        'function f(m = Math) { m.pow(a, b); }',
        [
            "1:24 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        'const p = Math.pow; p(a, b);',
        [
            "1:21 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        '(a || Math).pow(a, b);',
        [
            "1:1 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        '(a ? Math : b).pow(a, b);',
        [
            "1:1 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        '(a ? b : Math).pow(a, b);',
        [
            "1:1 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        '(a = Math).pow(a, b);',
        [
            "1:1 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        'const {pow} = {}; pow(a, b);',
        []
    ],
    [
        'prefer-exponentiation-operator',
        'function f(Math) { Math.pow(a, b); }',
        []
    ],
    [
        'prefer-exponentiation-operator',
        'Math = {}; Math.pow(a, b);',
        []
    ],
    [
        'prefer-exponentiation-operator',
        'let a = b, b = a; a.pow(1, 2);',
        []
    ],
    [
        'prefer-exponentiation-operator',
        'let M = 1; M = Math; M.pow(1, 2);',
        [
            "1:22 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        'let M = Math; M = 1; M.pow(1, 2);',
        [
            "1:22 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        'import M from "m"; M.pow(1, 2);',
        []
    ],
    [
        'prefer-exponentiation-operator',
        'for (const M of [Math]) M.pow(1, 2);',
        []
    ],
    [
        'prefer-exponentiation-operator',
        'const {"pow": p} = Math; p(1, 2);',
        [
            "1:26 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        'Math.pow.call(null, 1, 2);',
        []
    ],
    [
        'prefer-exponentiation-operator',
        'const M = window; M.Math.pow(a, b);',
        [
            "1:19 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        'const {Math: {pow}} = window; pow(a, b);',
        [
            "1:31 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        'const {[k]: pow} = Math; pow(a, b);',
        []
    ],
    [
        'prefer-exponentiation-operator',
        'class A { #pow() {} m() { Math.#pow(a, b); } }',
        []
    ],
    [
        'prefer-exponentiation-operator',
        'const x = Math; ({pow: x.y} = Math); x.y(1, 2);',
        []
    ],
    [
        'prefer-exponentiation-operator',
        'let x; ({pow: x} = Math); x(1, 2);',
        [
            "1:27 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        'let x; [x] = Math; x(1, 2);',
        []
    ],
    [
        'prefer-exponentiation-operator',
        'Math.pow(a, b)?.c;',
        [
            "1:1 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        '(Math.pow || fallback)(2, 3);',
        [
            "1:1 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        'Number.pow(2, 3);',
        []
    ],
    [
        'prefer-exponentiation-operator',
        'globalThis(2, 3);',
        []
    ],
    [
        'prefer-exponentiation-operator',
        'Object.Math.pow(2, 3);',
        []
    ],
    [
        'prefer-exponentiation-operator',
        'const g = globalThis;\n(g.pow || g.Math.pow)(2, 3);',
        [
            "2:1 Use the '**' operator instead of 'Math.pow'."
        ]
    ],
    [
        'prefer-exponentiation-operator',
        'let pow;\npow = power;\npow(2, 3);',
        []
    ],
    [
        'prefer-exponentiation-operator',
        'function f(pow = power) { return pow(2, 3); }',
        []
    ],
    [
        'prefer-numeric-literals',
        'parseInt("111110111", 2);',
        [
            '1:1 Use binary literals instead of parseInt().'
        ]
    ],
    [
        'prefer-numeric-literals',
        'parseInt("767", 8);',
        [
            '1:1 Use octal literals instead of parseInt().'
        ]
    ],
    [
        'prefer-numeric-literals',
        'parseInt("1F7", 16);',
        [
            '1:1 Use hexadecimal literals instead of parseInt().'
        ]
    ],
    [
        'prefer-numeric-literals',
        'parseInt("1F7", 10);',
        []
    ],
    [
        'prefer-numeric-literals',
        'parseInt(`1F7`, 16);',
        [
            '1:1 Use hexadecimal literals instead of parseInt().'
        ]
    ],
    [
        'prefer-numeric-literals',
        `parseInt(\`1F\${a}\`, 16);`,
        []
    ],
    [
        'prefer-numeric-literals',
        'parseInt(a, 16);',
        []
    ],
    [
        'prefer-numeric-literals',
        'parseInt("1F7", a);',
        []
    ],
    [
        'prefer-numeric-literals',
        'parseInt("1F7", "16");',
        []
    ],
    [
        'prefer-numeric-literals',
        'parseInt(1, 16);',
        []
    ],
    [
        'prefer-numeric-literals',
        'parseInt("1F7");',
        []
    ],
    [
        'prefer-numeric-literals',
        'parseInt("1F7", 16, 1);',
        []
    ],
    [
        'prefer-numeric-literals',
        'Number.parseInt("1F7", 16);',
        [
            '1:1 Use hexadecimal literals instead of Number.parseInt().'
        ]
    ],
    [
        'prefer-numeric-literals',
        'Number?.parseInt("1F7", 16);',
        [
            '1:1 Use hexadecimal literals instead of Number?.parseInt().'
        ]
    ],
    [
        'prefer-numeric-literals',
        'Number["parseInt"]("1F7", 16);',
        [
            '1:1 Use hexadecimal literals instead of Number["parseInt"]().'
        ]
    ],
    [
        'prefer-numeric-literals',
        '(Number?.parseInt)("1F7", 16);',
        [
            '1:1 Use hexadecimal literals instead of Number?.parseInt().'
        ]
    ],
    [
        'prefer-numeric-literals',
        'Number.parseFloat("1F7", 16);',
        []
    ],
    [
        'prefer-numeric-literals',
        'window.parseInt("1F7", 16);',
        []
    ],
    [
        'prefer-numeric-literals',
        'parseInt?.("1F7", 16);',
        [
            '1:1 Use hexadecimal literals instead of parseInt().'
        ]
    ],
    [
        'prefer-numeric-literals',
        'function f(parseInt) { parseInt("1F7", 16); }',
        []
    ],
    [
        'prefer-numeric-literals',
        'function f(Number) { Number.parseInt("1F7", 16); }',
        []
    ],
    [
        'prefer-numeric-literals',
        'new parseInt("1F7", 16);',
        []
    ],
    [
        'prefer-numeric-literals',
        'parseInt /* c */ ("1F7", 16);',
        [
            '1:1 Use hexadecimal literals instead of parseInt().'
        ]
    ],
    [
        'prefer-numeric-literals',
        'parseInt("1F7", 0x10);',
        [
            '1:1 Use hexadecimal literals instead of parseInt().'
        ]
    ],
    [
        'prefer-numeric-literals',
        'parseInt(...a, 16);',
        []
    ],
    [
        'prefer-object-has-own',
        'Object.prototype.hasOwnProperty.call(obj, "a");',
        [
            "1:1 Use 'Object.hasOwn()' instead of 'Object.prototype.hasOwnProperty.call()'."
        ]
    ],
    [
        'prefer-object-has-own',
        'Object.hasOwnProperty.call(obj, "a");',
        [
            "1:1 Use 'Object.hasOwn()' instead of 'Object.prototype.hasOwnProperty.call()'."
        ]
    ],
    [
        'prefer-object-has-own',
        '({}).hasOwnProperty.call(obj, "a");',
        [
            "1:1 Use 'Object.hasOwn()' instead of 'Object.prototype.hasOwnProperty.call()'."
        ]
    ],
    [
        'prefer-object-has-own',
        '({a: 1}).hasOwnProperty.call(obj, "a");',
        []
    ],
    [
        'prefer-object-has-own',
        'Object.prototype["hasOwnProperty"]["call"](obj, "a");',
        [
            "1:1 Use 'Object.hasOwn()' instead of 'Object.prototype.hasOwnProperty.call()'."
        ]
    ],
    [
        'prefer-object-has-own',
        'Object["prototype"].hasOwnProperty.call(obj, "a");',
        [
            "1:1 Use 'Object.hasOwn()' instead of 'Object.prototype.hasOwnProperty.call()'."
        ]
    ],
    [
        'prefer-object-has-own',
        'Object.prototype.hasOwnProperty.apply(obj, ["a"]);',
        []
    ],
    [
        'prefer-object-has-own',
        'Object.prototype.isPrototypeOf.call(obj, "a");',
        []
    ],
    [
        'prefer-object-has-own',
        'Object.prototype.hasOwnProperty(obj, "a");',
        []
    ],
    [
        'prefer-object-has-own',
        'Foo.prototype.hasOwnProperty.call(obj, "a");',
        []
    ],
    [
        'prefer-object-has-own',
        'obj.hasOwnProperty("a");',
        []
    ],
    [
        'prefer-object-has-own',
        'Object.prototype.hasOwnProperty?.call(obj, "a");',
        [
            "1:1 Use 'Object.hasOwn()' instead of 'Object.prototype.hasOwnProperty.call()'."
        ]
    ],
    [
        'prefer-object-has-own',
        'Object?.prototype.hasOwnProperty.call(obj, "a");',
        [
            "1:1 Use 'Object.hasOwn()' instead of 'Object.prototype.hasOwnProperty.call()'."
        ]
    ],
    [
        'prefer-object-has-own',
        'function f(Object) { Object.prototype.hasOwnProperty.call(obj, "a"); }',
        []
    ],
    [
        'prefer-object-has-own',
        'function f(Object) { ({}).hasOwnProperty.call(obj, "a"); }',
        []
    ],
    [
        'prefer-object-has-own',
        'const Object = {}; Object.prototype.hasOwnProperty.call(obj, "a");',
        []
    ],
    [
        'prefer-object-has-own',
        '{ const Object = {}; } Object.prototype.hasOwnProperty.call(obj, "a");',
        [
            "1:24 Use 'Object.hasOwn()' instead of 'Object.prototype.hasOwnProperty.call()'."
        ]
    ],
    [
        'prefer-object-has-own',
        'function f() { Object.prototype.hasOwnProperty.call(obj, "a"); }',
        [
            "1:16 Use 'Object.hasOwn()' instead of 'Object.prototype.hasOwnProperty.call()'."
        ]
    ],
    [
        'prefer-object-has-own',
        'class A { static { const Object = 1; Object.prototype.hasOwnProperty.call(a, b); } }',
        []
    ],
    [
        'prefer-object-has-own',
        'class A { x = Object.prototype.hasOwnProperty.call(a, b); }',
        [
            "1:15 Use 'Object.hasOwn()' instead of 'Object.prototype.hasOwnProperty.call()'."
        ]
    ],
    [
        'prefer-object-has-own',
        'Object.prototype.prototype.hasOwnProperty.call(obj, "a");',
        []
    ],
    [
        'prefer-object-has-own',
        'Object.x.hasOwnProperty.call(obj, "a");',
        []
    ],
    [
        'prefer-object-has-own',
        'hasOwn(obj, key);',
        []
    ],
    [
        'prefer-object-has-own',
        'hasOwnProperty.call(obj, key);',
        []
    ],
    [
        'prefer-object-spread',
        'Object.assign({}, foo);',
        [
            '1:1 Use an object spread instead of `Object.assign` eg: `{ ...foo }`.'
        ]
    ],
    [
        'prefer-object-spread',
        'Object.assign({});',
        [
            '1:1 Use an object literal instead of `Object.assign`. eg: `{ foo: bar }`.'
        ]
    ],
    [
        'prefer-object-spread',
        'Object.assign({foo: bar});',
        [
            '1:1 Use an object literal instead of `Object.assign`. eg: `{ foo: bar }`.'
        ]
    ],
    [
        'prefer-object-spread',
        'Object.assign(foo, bar);',
        []
    ],
    [
        'prefer-object-spread',
        'Object.assign();',
        []
    ],
    [
        'prefer-object-spread',
        'Object.assign({}, ...foo);',
        []
    ],
    [
        'prefer-object-spread',
        'Object.assign(...foo);',
        []
    ],
    [
        'prefer-object-spread',
        'Object.assign({get a() { return 1; }}, foo);',
        []
    ],
    [
        'prefer-object-spread',
        'Object.assign({get a() { return 1; }});',
        [
            '1:1 Use an object literal instead of `Object.assign`. eg: `{ foo: bar }`.'
        ]
    ],
    [
        'prefer-object-spread',
        'Object.assign({}, {set a(v) {}});',
        []
    ],
    [
        'prefer-object-spread',
        'Object.assign({}, {__proto__: null});',
        []
    ],
    [
        'prefer-object-spread',
        'Object.assign({}, {"__proto__": null});',
        []
    ],
    [
        'prefer-object-spread',
        'Object.assign({}, {["__proto__"]: null});',
        []
    ],
    [
        'prefer-object-spread',
        'Object.assign({__proto__: null}, foo);',
        [
            '1:1 Use an object spread instead of `Object.assign` eg: `{ ...foo }`.'
        ]
    ],
    [
        'prefer-object-spread',
        'Object.assign({}, {__proto__});',
        []
    ],
    [
        'prefer-object-spread',
        'Object.assign({}, {...a});',
        [
            '1:1 Use an object spread instead of `Object.assign` eg: `{ ...foo }`.'
        ]
    ],
    [
        'prefer-object-spread',
        'Object.assign({}, {a() {}});',
        [
            '1:1 Use an object spread instead of `Object.assign` eg: `{ ...foo }`.'
        ]
    ],
    [
        'prefer-object-spread',
        'Object["assign"]({}, foo);',
        [
            '1:1 Use an object spread instead of `Object.assign` eg: `{ ...foo }`.'
        ]
    ],
    [
        'prefer-object-spread',
        'Object?.assign({}, foo);',
        [
            '1:1 Use an object spread instead of `Object.assign` eg: `{ ...foo }`.'
        ]
    ],
    [
        'prefer-object-spread',
        'window.Object.assign({}, foo);',
        [
            '1:1 Use an object spread instead of `Object.assign` eg: `{ ...foo }`.'
        ]
    ],
    [
        'prefer-object-spread',
        'globalThis.Object.assign({}, foo);',
        [
            '1:1 Use an object spread instead of `Object.assign` eg: `{ ...foo }`.'
        ]
    ],
    [
        'prefer-object-spread',
        'const {assign} = Object; assign({}, foo);',
        [
            '1:26 Use an object spread instead of `Object.assign` eg: `{ ...foo }`.'
        ]
    ],
    [
        'prefer-object-spread',
        'new Object.assign({}, foo);',
        []
    ],
    [
        'prefer-object-spread',
        'function f(Object) { Object.assign({}, foo); }',
        []
    ],
    [
        'prefer-object-spread',
        'Object = null; Object.assign({}, foo);',
        []
    ],
    [
        'prefer-object-spread',
        'window = null; window.Object.assign({}, foo);',
        []
    ],
    [
        'prefer-object-spread',
        'Object.assign({}, foo).bar;',
        [
            '1:1 Use an object spread instead of `Object.assign` eg: `{ ...foo }`.'
        ]
    ],
    [
        'prefer-promise-reject-errors',
        'Promise.reject("x");',
        [
            '1:1 Expected the Promise rejection reason to be an Error.'
        ]
    ],
    [
        'prefer-promise-reject-errors',
        'Promise.reject();',
        [
            '1:1 Expected the Promise rejection reason to be an Error.'
        ]
    ],
    [
        'prefer-promise-reject-errors',
        'Promise.reject(new Error());',
        []
    ],
    [
        'prefer-promise-reject-errors',
        'export const p = new Promise((resolve, reject) => { reject("x"); });',
        [
            '1:53 Expected the Promise rejection reason to be an Error.'
        ]
    ],
    [
        'prefer-promise-reject-errors',
        'export const p = new Promise((resolve, reject) => { reject(new Error()); });',
        []
    ],
    [
        'prefer-promise-reject-errors',
        'export const p = new Promise((resolve, reject) => { reject(); });',
        [
            '1:53 Expected the Promise rejection reason to be an Error.'
        ]
    ],
    [
        'prefer-promise-reject-errors',
        'Promise.reject(x);',
        []
    ],
    [
        'prefer-promise-reject-errors',
        'Promise.reject(undefined);',
        [
            '1:1 Expected the Promise rejection reason to be an Error.'
        ]
    ],
    [
        'prefer-promise-reject-errors',
        'Promise.reject(null);',
        [
            '1:1 Expected the Promise rejection reason to be an Error.'
        ]
    ],
    [
        'prefer-promise-reject-errors',
        'Promise.reject(1);',
        [
            '1:1 Expected the Promise rejection reason to be an Error.'
        ]
    ],
    [
        'prefer-promise-reject-errors',
        'Promise.reject(x || "y");',
        []
    ],
    [
        'prefer-promise-reject-errors',
        'Promise.reject(x = 1);',
        [
            '1:1 Expected the Promise rejection reason to be an Error.'
        ]
    ],
    [
        'prefer-promise-reject-errors',
        'Promise.reject(...x);',
        [
            '1:1 Expected the Promise rejection reason to be an Error.'
        ]
    ],
    [
        'prefer-promise-reject-errors',
        'Promise.reject?.("x");',
        [
            '1:1 Expected the Promise rejection reason to be an Error.'
        ]
    ],
    [
        'prefer-promise-reject-errors',
        'Promise?.reject("x");',
        [
            '1:1 Expected the Promise rejection reason to be an Error.'
        ]
    ],
    [
        'prefer-promise-reject-errors',
        'window.Promise.reject("x");',
        []
    ],
    [
        'prefer-promise-reject-errors',
        'const Promise = 1; Promise.reject("x");',
        []
    ],
    [
        'prefer-promise-reject-errors',
        'x.reject("x");',
        []
    ],
    [
        'prefer-promise-reject-errors',
        'export const p = new Promise((resolve, reject) => reject("x"));',
        [
            '1:51 Expected the Promise rejection reason to be an Error.'
        ]
    ],
    [
        'prefer-promise-reject-errors',
        'export const p = new Promise(function (resolve, reject) { reject("x"); });',
        [
            '1:59 Expected the Promise rejection reason to be an Error.'
        ]
    ],
    [
        'prefer-promise-reject-errors',
        'export const p = new Promise((resolve, reject) => { reject(...x); });',
        [
            '1:53 Expected the Promise rejection reason to be an Error.'
        ]
    ],
    [
        'prefer-promise-reject-errors',
        'export const p = new Promise((resolve, {reject}) => { reject("x"); });',
        []
    ],
    [
        'prefer-promise-reject-errors',
        'export const p = new Promise((resolve) => { resolve("x"); });',
        []
    ],
    [
        'prefer-promise-reject-errors',
        'export const p = new Promise((resolve, reject) => { x(reject); });',
        []
    ],
    [
        'prefer-promise-reject-errors',
        'export const p = new Promise((resolve, reject) => { reject?.("x"); });',
        [
            '1:53 Expected the Promise rejection reason to be an Error.'
        ]
    ],
    [
        'prefer-promise-reject-errors',
        'export const p = new Promise(x);',
        []
    ],
    [
        'prefer-promise-reject-errors',
        'export const p = new Promise();',
        []
    ],
    [
        'prefer-promise-reject-errors',
        'export const p = new Promise((resolve, reject) => { const g = (reject) => reject("x"); g(); });',
        []
    ],
    [
        'prefer-promise-reject-errors',
        'export const p = new X((resolve, reject) => { reject("x"); });',
        []
    ],
    [
        'prefer-promise-reject-errors',
        'Promise.reject(void 0);',
        [
            '1:1 Expected the Promise rejection reason to be an Error.'
        ]
    ],
    [
        'prefer-promise-reject-errors',
        'export const p = new Promise((resolve, reject) => { reject(void 0); });',
        [
            '1:53 Expected the Promise rejection reason to be an Error.'
        ]
    ],
    [
        'prefer-promise-reject-errors',
        'new Promise((resolve, reject) => { load("data.json", resolve, reject); });',
        []
    ],
    [
        'prefer-promise-reject-errors',
        'new Promise((resolve, reject) => { new reject(5); });',
        []
    ],
    [
        'prefer-regex-literals',
        'new RegExp("abc");',
        [
            "1:1 Use a regular expression literal instead of the 'RegExp' constructor."
        ]
    ],
    [
        'prefer-regex-literals',
        'RegExp("abc");',
        [
            "1:1 Use a regular expression literal instead of the 'RegExp' constructor."
        ]
    ],
    [
        'prefer-regex-literals',
        'new RegExp("abc", "g");',
        [
            "1:1 Use a regular expression literal instead of the 'RegExp' constructor."
        ]
    ],
    [
        'prefer-regex-literals',
        'new RegExp(`abc`);',
        [
            "1:1 Use a regular expression literal instead of the 'RegExp' constructor."
        ]
    ],
    [
        'prefer-regex-literals',
        `new RegExp(\`abc\${x}\`);`,
        []
    ],
    [
        'prefer-regex-literals',
        'new RegExp(String.raw`\\d`);',
        [
            "1:1 Use a regular expression literal instead of the 'RegExp' constructor."
        ]
    ],
    [
        'prefer-regex-literals',
        `new RegExp(String.raw\`\\d\${x}\`);`,
        []
    ],
    [
        'prefer-regex-literals',
        'new RegExp(String?.raw`\\d`);',
        [
            '1:23 (parse) Parsing error: Optional chaining cannot appear in the tag of tagged template expressions'
        ]
    ],
    [
        'prefer-regex-literals',
        'new RegExp(Foo.raw`\\d`);',
        []
    ],
    [
        'prefer-regex-literals',
        'new RegExp(String["raw"]`\\d`);',
        [
            "1:1 Use a regular expression literal instead of the 'RegExp' constructor."
        ]
    ],
    [
        'prefer-regex-literals',
        'function f(String) { new RegExp(String.raw`\\d`); }',
        []
    ],
    [
        'prefer-regex-literals',
        'new RegExp("abc", flags);',
        []
    ],
    [
        'prefer-regex-literals',
        'new RegExp(pattern);',
        []
    ],
    [
        'prefer-regex-literals',
        'new RegExp();',
        []
    ],
    [
        'prefer-regex-literals',
        'new RegExp("a", "g", "x");',
        []
    ],
    [
        'prefer-regex-literals',
        'new RegExp(/abc/);',
        []
    ],
    [
        'prefer-regex-literals',
        'new RegExp(/abc/, "g");',
        []
    ],
    [
        'prefer-regex-literals',
        'new RegExp("[");',
        [
            "1:1 Use a regular expression literal instead of the 'RegExp' constructor."
        ]
    ],
    [
        'prefer-regex-literals',
        'new RegExp("", "");',
        [
            "1:1 Use a regular expression literal instead of the 'RegExp' constructor."
        ]
    ],
    [
        'prefer-regex-literals',
        'new RegExp(1);',
        []
    ],
    [
        'prefer-regex-literals',
        'window.RegExp("abc");',
        [
            "1:1 Use a regular expression literal instead of the 'RegExp' constructor."
        ]
    ],
    [
        'prefer-regex-literals',
        'new globalThis.RegExp("abc");',
        [
            "1:1 Use a regular expression literal instead of the 'RegExp' constructor."
        ]
    ],
    [
        'prefer-regex-literals',
        'RegExp?.("abc");',
        [
            "1:1 Use a regular expression literal instead of the 'RegExp' constructor."
        ]
    ],
    [
        'prefer-regex-literals',
        'const R = RegExp; new R("abc");',
        [
            "1:19 Use a regular expression literal instead of the 'RegExp' constructor."
        ]
    ],
    [
        'prefer-regex-literals',
        'function f(RegExp) { new RegExp("abc"); }',
        []
    ],
    [
        'prefer-regex-literals',
        'new RegExp("abc").test(x);',
        [
            "1:1 Use a regular expression literal instead of the 'RegExp' constructor."
        ]
    ],
    [
        'prefer-regex-literals',
        'new RegExp(`a`, `g`);',
        [
            "1:1 Use a regular expression literal instead of the 'RegExp' constructor."
        ]
    ],
    [
        'prefer-regex-literals',
        'RegExp.prototype.test("abc");',
        []
    ],
    [
        'prefer-regex-literals',
        'new RegExp(raw`a`);',
        []
    ],
    [
        'prefer-regex-literals',
        'new RegExp(String.format`a`);',
        []
    ],
    [
        'prefer-rest-params',
        'function f() { arguments; }',
        [
            "1:16 Use the rest parameters instead of 'arguments'."
        ]
    ],
    [
        'prefer-rest-params',
        'function f() { arguments.length; }',
        []
    ],
    [
        'prefer-rest-params',
        'function f() { arguments[0]; }',
        [
            "1:16 Use the rest parameters instead of 'arguments'."
        ]
    ],
    [
        'prefer-rest-params',
        'function f() { arguments?.length; }',
        []
    ],
    [
        'prefer-rest-params',
        'function f() { arguments["length"]; }',
        [
            "1:16 Use the rest parameters instead of 'arguments'."
        ]
    ],
    [
        'prefer-rest-params',
        'function f() { foo(arguments); }',
        [
            "1:20 Use the rest parameters instead of 'arguments'."
        ]
    ],
    [
        'prefer-rest-params',
        'function f() { foo(...arguments); }',
        [
            "1:23 Use the rest parameters instead of 'arguments'."
        ]
    ],
    [
        'prefer-rest-params',
        'function f() { return () => arguments; }',
        [
            "1:29 Use the rest parameters instead of 'arguments'."
        ]
    ],
    [
        'prefer-rest-params',
        'function f() { return function() { arguments; }; }',
        [
            "1:36 Use the rest parameters instead of 'arguments'."
        ]
    ],
    [
        'prefer-rest-params',
        'function f(arguments) { arguments; }',
        [
            "1:12 (parse) Parsing error: Binding 'arguments' in strict mode"
        ]
    ],
    [
        'prefer-rest-params',
        'const f = function() { arguments; };',
        [
            "1:24 Use the rest parameters instead of 'arguments'."
        ]
    ],
    [
        'prefer-rest-params',
        'const o = {m() { arguments; }};',
        [
            "1:18 Use the rest parameters instead of 'arguments'."
        ]
    ],
    [
        'prefer-rest-params',
        'class A { m() { arguments; } }',
        [
            "1:17 Use the rest parameters instead of 'arguments'."
        ]
    ],
    [
        'prefer-rest-params',
        'const f = () => arguments;',
        []
    ],
    [
        'prefer-rest-params',
        'class A { x = () => arguments; }',
        [
            "1:21 (parse) Parsing error: Cannot use 'arguments' in class field initializer"
        ]
    ],
    [
        'prefer-rest-params',
        'arguments;',
        []
    ],
    [
        'prefer-rest-params',
        'function f() { a.arguments; }',
        []
    ],
    [
        'prefer-rest-params',
        'function f() { arguments.length; arguments[0]; arguments; }',
        [
            "1:34 Use the rest parameters instead of 'arguments'.",
            "1:48 Use the rest parameters instead of 'arguments'."
        ]
    ],
    [
        'prefer-rest-params',
        'function f() { x = arguments.length; }',
        []
    ],
    [
        'prefer-spread',
        'foo.apply(undefined, args);',
        [
            "1:1 Use the spread operator instead of '.apply()'."
        ]
    ],
    [
        'prefer-spread',
        'foo.apply(null, args);',
        [
            "1:1 Use the spread operator instead of '.apply()'."
        ]
    ],
    [
        'prefer-spread',
        'foo.apply(void 0, args);',
        [
            "1:1 Use the spread operator instead of '.apply()'."
        ]
    ],
    [
        'prefer-spread',
        'foo.apply(this, args);',
        []
    ],
    [
        'prefer-spread',
        'obj.foo.apply(obj, args);',
        [
            "1:1 Use the spread operator instead of '.apply()'."
        ]
    ],
    [
        'prefer-spread',
        'obj.foo.apply(other, args);',
        []
    ],
    [
        'prefer-spread',
        'obj.foo.apply(obj, [1, 2]);',
        []
    ],
    [
        'prefer-spread',
        'foo.apply(undefined, [1, 2]);',
        []
    ],
    [
        'prefer-spread',
        'foo.apply(undefined, ...args);',
        []
    ],
    [
        'prefer-spread',
        'foo.apply(undefined);',
        []
    ],
    [
        'prefer-spread',
        'foo.apply(undefined, args, 1);',
        []
    ],
    [
        'prefer-spread',
        'obj.foo["apply"](obj, args);',
        [
            "1:1 Use the spread operator instead of '.apply()'."
        ]
    ],
    [
        'prefer-spread',
        'obj.foo?.apply(obj, args);',
        [
            "1:1 Use the spread operator instead of '.apply()'."
        ]
    ],
    [
        'prefer-spread',
        'obj?.foo.apply(obj, args);',
        [
            "1:1 Use the spread operator instead of '.apply()'."
        ]
    ],
    [
        'prefer-spread',
        'a.b.c.apply(a.b, args);',
        [
            "1:1 Use the spread operator instead of '.apply()'."
        ]
    ],
    [
        'prefer-spread',
        'a.b.c.apply(a. b, args);',
        [
            "1:1 Use the spread operator instead of '.apply()'."
        ]
    ],
    [
        'prefer-spread',
        '(a).b.c.apply(a.b, args);',
        []
    ],
    [
        'prefer-spread',
        'a[i].foo.apply(a[i], args);',
        [
            "1:1 Use the spread operator instead of '.apply()'."
        ]
    ],
    [
        'prefer-spread',
        'a[i].foo.apply(a[j], args);',
        []
    ],
    [
        'prefer-spread',
        'this.foo.apply(this, args);',
        [
            "1:1 Use the spread operator instead of '.apply()'."
        ]
    ],
    [
        'prefer-spread',
        'foo.call(undefined, args);',
        []
    ],
    [
        'prefer-spread',
        'class A { #apply() {} m() { this.#apply(undefined, args); } }',
        []
    ],
    [
        'prefer-spread',
        'foo.apply(...a, args);',
        []
    ],
    [
        'prefer-spread',
        'foo.apply(window, args);',
        []
    ],
    [
        'prefer-spread',
        'apply(undefined, args);',
        []
    ],
    [
        'prefer-spread',
        'a?.b.c.apply(a?.b, args);',
        [
            "1:1 Use the spread operator instead of '.apply()'."
        ]
    ],
    [
        'prefer-spread',
        '(a?.b).c.apply(a?.b, args);',
        [
            "1:1 Use the spread operator instead of '.apply()'."
        ]
    ],
    [
        'prefer-template',
        'const a = "x" + b;',
        [
            '1:11 Unexpected string concatenation.'
        ]
    ],
    [
        'prefer-template',
        'const a = b + "x";',
        [
            '1:11 Unexpected string concatenation.'
        ]
    ],
    [
        'prefer-template',
        'const a = "x" + "y";',
        []
    ],
    [
        'prefer-template',
        'const a = 1 + 2;',
        []
    ],
    [
        'prefer-template',
        'const a = b + c;',
        []
    ],
    [
        'prefer-template',
        'const a = `x` + b;',
        [
            '1:11 Unexpected string concatenation.'
        ]
    ],
    [
        'prefer-template',
        'const a = "x" + b + "y";',
        [
            '1:11 Unexpected string concatenation.'
        ]
    ],
    [
        'prefer-template',
        'const a = b + c + "x";',
        [
            '1:11 Unexpected string concatenation.'
        ]
    ],
    [
        'prefer-template',
        'const a = "x" + (b + c);',
        [
            '1:11 Unexpected string concatenation.'
        ]
    ],
    [
        'prefer-template',
        'const a = ("x" + b) + ("y" + c);',
        [
            '1:11 Unexpected string concatenation.'
        ]
    ],
    [
        'prefer-template',
        'const a = "x" + `y`;',
        []
    ],
    [
        'prefer-template',
        'f("a" + b, "c" + d);',
        [
            '1:3 Unexpected string concatenation.',
            '1:12 Unexpected string concatenation.'
        ]
    ],
    [
        'prefer-template',
        'let a = ""; a += b;',
        []
    ],
    [
        'prefer-template',
        'const a = "x" + b * 2;',
        [
            '1:11 Unexpected string concatenation.'
        ]
    ],
    [
        'prefer-template',
        'const a = b + (c + "x");',
        [
            '1:11 Unexpected string concatenation.'
        ]
    ],
    [
        'prefer-template',
        'const a = "x"\n    + b;',
        [
            '1:11 Unexpected string concatenation.'
        ]
    ],
    [
        'prefer-template',
        'const a = 1 + "x" + 2;',
        [
            '1:11 Unexpected string concatenation.'
        ]
    ],
    [
        'prefer-template',
        'const a = "x" - b;',
        []
    ],
    [
        'prefer-template',
        'const n = +"1";',
        []
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { throw new Error("failed"); }',
        [
            '1:30 There is no `cause` attached to the symptom error being thrown.'
        ]
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { throw new Error("failed", {cause: err}); }',
        []
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { throw new Error("failed", {cause: other}); }',
        [
            '1:64 The symptom error is being thrown with an incorrect `cause`.'
        ]
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { throw new Error("failed", {cause}); }',
        [
            '1:57 The symptom error is being thrown with an incorrect `cause`.'
        ]
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { throw Error("failed"); }',
        [
            '1:30 There is no `cause` attached to the symptom error being thrown.'
        ]
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { throw new TypeError(); }',
        [
            '1:30 There is no `cause` attached to the symptom error being thrown.'
        ]
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { throw new AggregateError([], "failed"); }',
        [
            '1:30 There is no `cause` attached to the symptom error being thrown.'
        ]
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { throw new AggregateError([], "failed", {cause: err}); }',
        []
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { throw new AggregateError([], "failed", {cause: x}); }',
        [
            '1:77 The symptom error is being thrown with an incorrect `cause`.'
        ]
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { throw new Error("failed", options); }',
        []
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { throw new Error("failed", {...options}); }',
        []
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { throw new Error(...args); }',
        []
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { throw new Error("a", ...args); }',
        []
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { throw new AggregateError([], ...args); }',
        []
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { throw new Error("a", {cause: x, cause: err}); }',
        []
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { throw new Error("a", {cause: err, cause: x}); }',
        [
            '1:71 The symptom error is being thrown with an incorrect `cause`.'
        ]
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { throw new Error("a", {"cause": x}); }',
        [
            '1:61 The symptom error is being thrown with an incorrect `cause`.'
        ]
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { throw new Error("a", {[cause]: x}); }',
        [
            '1:30 There is no `cause` attached to the symptom error being thrown.'
        ]
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { throw new Error("a", {cause() {}}); }',
        [
            '1:57 The symptom error is being thrown with an incorrect `cause`.'
        ]
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch ({message}) { throw new Error(message); }',
        [
            '1:16 Re-throws cannot preserve the caught error as a part of it is being lost due to destructuring.'
        ]
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch ([first]) { throw new Error(first); }',
        [
            '1:16 Re-throws cannot preserve the caught error as a part of it is being lost due to destructuring.'
        ]
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch { throw new Error("failed"); }',
        []
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { throw new CustomError("failed"); }',
        []
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { throw new errors.Error("failed"); }',
        []
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { throw err; }',
        []
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { throw "failed"; }',
        []
    ],
    [
        'preserve-caught-error',
        'class Error {} try { foo(); } catch (err) { throw new Error("failed"); }',
        []
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { function g() { throw new Error("failed"); } }',
        []
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { arr.forEach(() => { throw new Error("failed"); }); }',
        []
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { class A { static { throw new Error("failed"); } } }',
        []
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { if (x) { throw new Error("failed", {cause: err}); } }',
        []
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { { const err = 1; throw new Error("failed", {cause: err}); } }',
        [
            '1:47 The caught error is being attached as `cause`, but is shadowed by a closer scoped redeclaration.'
        ]
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { try { bar(); } catch { throw new Error("failed"); } }',
        []
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { try { throw new Error("inner"); } finally { baz(); } }',
        [
            '1:36 There is no `cause` attached to the symptom error being thrown.'
        ]
    ],
    [
        'preserve-caught-error',
        'throw new Error("failed");',
        []
    ],
    [
        'preserve-caught-error',
        'function f() { throw new Error("failed"); }',
        []
    ],
    [
        'preserve-caught-error',
        'try { a(); } catch (error) { throw new EvalError("failed"); }\ntry { a(); } catch (error) { throw new RangeError' +
            '("failed"); }\ntry { a(); } catch (error) { throw new ReferenceError("failed"); }\ntry { a(); } catch (error) { ' +
            'throw new SyntaxError("failed"); }\ntry { a(); } catch (error) { throw new URIError("failed"); }',
        [
            '1:30 There is no `cause` attached to the symptom error being thrown.',
            '2:30 There is no `cause` attached to the symptom error being thrown.',
            '3:30 There is no `cause` attached to the symptom error being thrown.',
            '4:30 There is no `cause` attached to the symptom error being thrown.',
            '5:30 There is no `cause` attached to the symptom error being thrown.'
        ]
    ],
    [
        'preserve-caught-error',
        'try { a(); } catch (error) { throw new Error("failed", {}, ...rest); }',
        [
            '1:30 There is no `cause` attached to the symptom error being thrown.'
        ]
    ],
    [
        'quotes',
        'export const a = "x";',
        [
            '1:18 Strings must use singlequote.'
        ]
    ],
    [
        'quotes',
        'export const a = "x\'y";',
        []
    ],
    [
        'quotes',
        "export const a = 'x';",
        []
    ],
    [
        'quotes',
        'export const a = `x`;',
        []
    ],
    [
        'quotes',
        'import a from "x"; export {a};',
        [
            '1:15 Strings must use singlequote.'
        ]
    ],
    [
        'quotes',
        'export const a = {"b": 1};',
        [
            '1:19 Strings must use singlequote.'
        ]
    ],
    [
        'quotes',
        'export function f() { "use strict"; return 1; }',
        [
            '1:23 Strings must use singlequote.'
        ]
    ],
    [
        'quotes',
        'export const a = \'x"\';',
        []
    ],
    [
        'quotes',
        'export const a = "x\\"";',
        [
            '1:18 Strings must use singlequote.'
        ]
    ],
    [
        'quotes',
        'import a from \'x\' with {type: "json"}; export {a};',
        [
            '1:31 Strings must use singlequote.'
        ]
    ],
    [
        'quotes',
        'export {a as "b"} from \'x\';',
        [
            '1:14 Strings must use singlequote.'
        ]
    ],
    [
        'quotes',
        'export const a = <div />;',
        [
            "1:18 (parse) Parsing error: Unexpected token '<'"
        ]
    ],
    [
        'quotes',
        `export const a = \`a\${"b"}\`;`,
        [
            '1:22 Strings must use singlequote.'
        ]
    ],
    [
        'quotes',
        'export class A { "a"() {} }',
        [
            '1:18 Strings must use singlequote.'
        ]
    ],
    [
        'quotes',
        'export const a = "\\u0027";',
        [
            '1:18 Strings must use singlequote.'
        ]
    ],
    [
        'quotes',
        'export const a = "\\x27";',
        [
            '1:18 Strings must use singlequote.'
        ]
    ],
    [
        'quotes',
        'export const a = "\'";',
        []
    ],
    [
        'quotes',
        'export const a = "a";',
        [
            '1:18 Strings must use singlequote.'
        ]
    ],
    [
        'radix',
        'parseInt("10");',
        [
            '1:1 Missing radix parameter.'
        ]
    ],
    [
        'radix',
        'parseInt("10", 10);',
        []
    ],
    [
        'radix',
        'parseInt();',
        [
            '1:1 Missing parameters.'
        ]
    ],
    [
        'radix',
        'parseInt("10", 1);',
        [
            '1:1 Invalid radix parameter, must be an integer between 2 and 36.'
        ]
    ],
    [
        'radix',
        'parseInt("10", 37);',
        [
            '1:1 Invalid radix parameter, must be an integer between 2 and 36.'
        ]
    ],
    [
        'radix',
        'parseInt("10", 2);',
        []
    ],
    [
        'radix',
        'parseInt("10", 36);',
        []
    ],
    [
        'radix',
        'parseInt("10", 10.5);',
        [
            '1:1 Invalid radix parameter, must be an integer between 2 and 36.'
        ]
    ],
    [
        'radix',
        'parseInt("10", "10");',
        [
            '1:1 Invalid radix parameter, must be an integer between 2 and 36.'
        ]
    ],
    [
        'radix',
        'parseInt("10", -10);',
        [
            '1:1 Invalid radix parameter, must be an integer between 2 and 36.'
        ]
    ],
    [
        'radix',
        'parseInt("10", +10);',
        []
    ],
    [
        'radix',
        'parseInt("10", -"10");',
        []
    ],
    [
        'radix',
        'parseInt("10", ~10);',
        []
    ],
    [
        'radix',
        'parseInt("10", undefined);',
        [
            '1:1 Invalid radix parameter, must be an integer between 2 and 36.'
        ]
    ],
    [
        'radix',
        'parseInt("10", null);',
        [
            '1:1 Invalid radix parameter, must be an integer between 2 and 36.'
        ]
    ],
    [
        'radix',
        'parseInt("10", 10n);',
        [
            '1:1 Invalid radix parameter, must be an integer between 2 and 36.'
        ]
    ],
    [
        'radix',
        'parseInt("10", radix);',
        []
    ],
    [
        'radix',
        'parseInt(...args);',
        []
    ],
    [
        'radix',
        'parseInt("10", ...args);',
        []
    ],
    [
        'radix',
        'parseInt("10", 10, ...args);',
        []
    ],
    [
        'radix',
        'Number.parseInt("10");',
        [
            '1:1 Missing radix parameter.'
        ]
    ],
    [
        'radix',
        'Number.parseInt();',
        [
            '1:1 Missing parameters.'
        ]
    ],
    [
        'radix',
        'Number.parseInt("10", 10);',
        []
    ],
    [
        'radix',
        'Number["parseInt"]("10");',
        [
            '1:1 Missing radix parameter.'
        ]
    ],
    [
        'radix',
        'Number?.parseInt("10");',
        [
            '1:1 Missing radix parameter.'
        ]
    ],
    [
        'radix',
        '(Number?.parseInt)("10");',
        [
            '1:1 Missing radix parameter.'
        ]
    ],
    [
        'radix',
        'parseInt?.("10");',
        [
            '1:1 Missing radix parameter.'
        ]
    ],
    [
        'radix',
        'Number.parseFloat("10");',
        []
    ],
    [
        'radix',
        'foo.parseInt("10");',
        []
    ],
    [
        'radix',
        'const parseInt = (x) => x; parseInt("10");',
        []
    ],
    [
        'radix',
        'function f(parseInt) { return parseInt("10"); }',
        []
    ],
    [
        'radix',
        'const Number = {}; Number.parseInt("10");',
        []
    ],
    [
        'radix',
        'function f(undefined) { return parseInt("10", undefined); }',
        []
    ],
    [
        'radix',
        'new parseInt("10");',
        []
    ],
    [
        'radix',
        'const fn = parseInt; fn("10");',
        []
    ],
    [
        'radix',
        'window.parseInt("10");',
        []
    ],
    [
        'radix',
        'parseInt("10", base - 1);',
        []
    ],
    [
        'radix',
        'parseInt("10", void 0);',
        []
    ],
    [
        'radix',
        'parseInt("10", +37);',
        [
            '1:1 Invalid radix parameter, must be an integer between 2 and 36.'
        ]
    ],
    [
        'radix',
        'parseInt("10", 37, ...rest);',
        [
            '1:1 Invalid radix parameter, must be an integer between 2 and 36.'
        ]
    ],
    [
        'require-await',
        'async function f() { doSomething(); }',
        [
            "1:1 Async function 'f' has no 'await' expression."
        ]
    ],
    [
        'require-await',
        'async function f() { await doSomething(); }',
        []
    ],
    [
        'require-await',
        'async function f() {}',
        []
    ],
    [
        'require-await',
        'async function f() { return; }',
        [
            "1:1 Async function 'f' has no 'await' expression."
        ]
    ],
    [
        'require-await',
        'const f = async () => doSomething();',
        [
            "1:20 Async arrow function has no 'await' expression."
        ]
    ],
    [
        'require-await',
        'const f = async () => await doSomething();',
        []
    ],
    [
        'require-await',
        'const f = async () => {};',
        []
    ],
    [
        'require-await',
        'const f = async function() { doSomething(); };',
        [
            "1:11 Async function has no 'await' expression."
        ]
    ],
    [
        'require-await',
        'const f = async function named() { doSomething(); };',
        [
            "1:11 Async function 'named' has no 'await' expression."
        ]
    ],
    [
        'require-await',
        'async function f() { const g = async () => { await x; }; }',
        [
            "1:1 Async function 'f' has no 'await' expression."
        ]
    ],
    [
        'require-await',
        'async function f() { await (async () => { x(); })(); }',
        [
            "1:38 Async arrow function has no 'await' expression."
        ]
    ],
    [
        'require-await',
        'async function f() { for await (const x of y) {} }',
        []
    ],
    [
        'require-await',
        'async function f() { for (const x of y) {} }',
        [
            "1:1 Async function 'f' has no 'await' expression."
        ]
    ],
    [
        'require-await',
        'async function* f() { yield 1; }',
        []
    ],
    [
        'require-await',
        'function f() { doSomething(); }',
        []
    ],
    [
        'require-await',
        'const obj = {async method() { await x; }, a: 1};',
        []
    ],
    [
        'require-await',
        'const obj = {async method() { doSomething(); }};',
        [
            "1:14 Async method 'method' has no 'await' expression."
        ]
    ],
    [
        'require-await',
        "const obj = {async ['m']() { doSomething(); }, b: async () => { x(); }, c: async function() { x(); }};",
        [
            "1:14 Async method 'm' has no 'await' expression.",
            "1:48 Async method 'b' has no 'await' expression.",
            "1:73 Async method 'c' has no 'await' expression."
        ]
    ],
    [
        'require-await',
        'class A { async method() { doSomething(); } static async s() { x(); } async #p() { x(); } a = async () => { x(); }; }',
        [
            "1:11 Async method 'method' has no 'await' expression.",
            "1:45 Static async method 's' has no 'await' expression.",
            "1:71 Private async method #p has no 'await' expression.",
            "1:91 Async method 'a' has no 'await' expression."
        ]
    ],
    [
        'require-await',
        'await x; for await (const y of z) {}',
        []
    ],
    [
        'require-await',
        'async function f() { function g() { return 1; } }',
        [
            "1:1 Async function 'f' has no 'await' expression."
        ]
    ],
    [
        'require-await',
        'async function f() { class A { m() { return 1; } } }',
        [
            "1:1 Async function 'f' has no 'await' expression."
        ]
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres.go();',
        []
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();',
        []
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\n{ using res = acquire(); res.go(); }',
        []
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nfunction f() { { using res = acquire(); res.go(); } }\nf();',
        []
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres = 1;',
        []
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nres++;',
        []
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res = 1; }',
        []
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { res.go(); }',
        []
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nfor (using res = acquire(); ;) { res.go(); break; }',
        []
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nusing res = obj.res;\nres.go();',
        []
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nusing res = arr[0];\nres.go();',
        []
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { await using res = acquire(); res.go(); }',
        []
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { using res = acquire(); res.go(); }',
        [
            "2:8 Async function 'f' has no 'await' expression."
        ]
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nexport async function f() { for (await using res of list) { res.go(); } }',
        []
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nawait using res = acquire();\nres.go();',
        []
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nfor (const item of list) { using res = acquire(item); fns.push(() => res); }',
        []
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nfor (using res of list) { fns.push(() => res); }',
        []
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nlet count = 0;\nfor (const item of list) { using res = acquire(item);' +
            ' fns.push(() => res.go(count)); count += 1; }',
        []
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nusing res = undefined;\nres?.go();',
        []
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nusing res = acquire();\nexport function f() { using res = acquire(); ' +
            'return res; }\nres.go();',
        []
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nexport function f(a) { if (a) { return 1; } else { using res = acquir' +
            'e(); return res.go(); } }',
        []
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { return 1; using res = acquire(); }',
        []
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nusing fn = function () {};\nfn();',
        []
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nres.go();\nusing res = acquire();',
        []
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nexport function f() { let res; { using inner = acquire(); res = inner' +
            '.go(); } return res; }',
        []
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nexport class C { static { using res = acquire(); res.go(); } }',
        []
    ],
    [
        'require-await',
        '/* global acquire, list, fns, obj, arr */\nexport const f = async () => { await using res = acquire(); return re' +
            's.go(); };',
        []
    ],
    [
        'require-await',
        'async function outer() { await foo(); return async () => { await bar(); }; }',
        []
    ],
    [
        'require-yield',
        'export function* f() { x(); }',
        [
            "1:8 This generator function does not have 'yield'."
        ]
    ],
    [
        'require-yield',
        'export function* f() { yield 1; }',
        []
    ],
    [
        'require-yield',
        'export function* f() {}',
        []
    ],
    [
        'require-yield',
        'export function* f() { function g() { return 1; } return g; }',
        [
            "1:8 This generator function does not have 'yield'."
        ]
    ],
    [
        'require-yield',
        'export const o = {*m() { x(); }};',
        [
            "1:19 This generator function does not have 'yield'."
        ]
    ],
    [
        'require-yield',
        'export class A { *m() { x(); } }',
        [
            "1:18 This generator function does not have 'yield'."
        ]
    ],
    [
        'require-yield',
        'export const f = function* () { x(); };',
        [
            "1:18 This generator function does not have 'yield'."
        ]
    ],
    [
        'require-yield',
        'export function* f() { function* g() { yield 1; } return g; }',
        [
            "1:8 This generator function does not have 'yield'."
        ]
    ],
    [
        'sort-imports',
        "import a from 'a'; import b from 'b';",
        []
    ],
    [
        'sort-imports',
        "import b from 'b'; import a from 'a';",
        [
            '1:20 Imports should be sorted alphabetically.'
        ]
    ],
    [
        'sort-imports',
        "import {a, b} from 'x'; import c from 'c';",
        []
    ],
    [
        'sort-imports',
        "import c from 'c'; import {a, b} from 'x';",
        [
            "1:20 Expected 'multiple' syntax before 'single' syntax."
        ]
    ],
    [
        'sort-imports',
        "import * as ns from 'n'; import {a, b} from 'x';",
        []
    ],
    [
        'sort-imports',
        "import {a, b} from 'x'; import * as ns from 'n';",
        [
            "1:25 Expected 'all' syntax before 'multiple' syntax."
        ]
    ],
    [
        'sort-imports',
        "import 'side'; import a from 'a';",
        []
    ],
    [
        'sort-imports',
        "import a from 'a'; import 'side';",
        [
            "1:20 Expected 'none' syntax before 'single' syntax."
        ]
    ],
    [
        'sort-imports',
        "import {b, a} from 'x';",
        [
            "1:12 Member 'a' of the import declaration should be sorted alphabetically."
        ]
    ],
    [
        'sort-imports',
        "import {a, B} from 'x';",
        [
            "1:12 Member 'B' of the import declaration should be sorted alphabetically."
        ]
    ],
    [
        'sort-imports',
        "import {B, a} from 'x';",
        []
    ],
    [
        'sort-imports',
        "import {a as z, b as y} from 'x';",
        [
            "1:17 Member 'y' of the import declaration should be sorted alphabetically."
        ]
    ],
    [
        'sort-imports',
        "import {c, b, a} from 'x';",
        [
            "1:12 Member 'b' of the import declaration should be sorted alphabetically."
        ]
    ],
    [
        'sort-imports',
        "import A from 'a'; import b from 'b';",
        []
    ],
    [
        'sort-imports',
        "import b from 'b'; import A from 'a';",
        [
            '1:20 Imports should be sorted alphabetically.'
        ]
    ],
    [
        'sort-imports',
        "import a, {b, c} from 'x';",
        []
    ],
    [
        'sort-imports',
        "import a, * as ns from 'x';",
        []
    ],
    [
        'sort-imports',
        "import 'x'; import 'y';",
        []
    ],
    [
        'sort-imports',
        "import {a} from 'a'; export const x = 1; import {b} from 'b';",
        []
    ],
    [
        'sort-imports',
        "import {x as a} from 'a'; import {b} from 'b';",
        []
    ],
    [
        'sort-imports',
        "import a, {d, c} from 'x';",
        [
            "1:15 Member 'c' of the import declaration should be sorted alphabetically."
        ]
    ],
    [
        'sort-imports',
        "import * as ns from 'n'; import 'side';",
        [
            "1:26 Expected 'none' syntax before 'all' syntax."
        ]
    ],
    [
        'strict',
        "'use strict';",
        [
            "1:1 'use strict' is unnecessary inside of modules."
        ]
    ],
    [
        'strict',
        "'use strict'; foo();",
        [
            "1:1 'use strict' is unnecessary inside of modules."
        ]
    ],
    [
        'strict',
        '"use strict"; "use strict"; foo();',
        [
            "1:1 'use strict' is unnecessary inside of modules.",
            "1:15 'use strict' is unnecessary inside of modules."
        ]
    ],
    [
        'strict',
        'foo();',
        []
    ],
    [
        'strict',
        '',
        []
    ],
    [
        'strict',
        '// just a comment',
        []
    ],
    [
        'strict',
        "function f() { 'use strict'; return 1; }",
        [
            "1:16 'use strict' is unnecessary inside of modules."
        ]
    ],
    [
        'strict',
        "function f() { 'use strict'; 'use strict'; return 1; }",
        [
            "1:16 'use strict' is unnecessary inside of modules.",
            "1:30 'use strict' is unnecessary inside of modules."
        ]
    ],
    [
        'strict',
        "'use strict'; function f() { 'use strict'; return 1; }",
        [
            "1:1 'use strict' is unnecessary inside of modules.",
            "1:30 'use strict' is unnecessary inside of modules."
        ]
    ],
    [
        'strict',
        "const f = () => { 'use strict'; };",
        [
            "1:19 'use strict' is unnecessary inside of modules."
        ]
    ],
    [
        'strict',
        'const f = () => 1;',
        []
    ],
    [
        'strict',
        "const f = function() { 'use strict'; };",
        [
            "1:24 'use strict' is unnecessary inside of modules."
        ]
    ],
    [
        'strict',
        "function f(a = 1) { ('use strict'); }",
        [
            "1:21 'use strict' directive inside a function with non-simple parameter list throws a syntax error since ES2016."
        ]
    ],
    [
        'strict',
        "function f(a = 1) { ('use strict'); ('use strict'); }",
        [
            "1:21 'use strict' directive inside a function with non-simple parameter list throws a syntax error since ES2016.",
            "1:37 Multiple 'use strict' directives."
        ]
    ],
    [
        'strict',
        'function f(a = 1) { foo(); }',
        []
    ],
    [
        'strict',
        "function f() { foo(); 'use strict'; }",
        []
    ],
    [
        'strict',
        "'use asm'; 'use strict'; foo();",
        []
    ],
    [
        'strict',
        "'use strict'; 'use asm'; foo();",
        [
            "1:1 'use strict' is unnecessary inside of modules."
        ]
    ],
    [
        'strict',
        "class A { m() { 'use strict'; } }",
        [
            "1:17 'use strict' is unnecessary inside of modules."
        ]
    ],
    [
        'strict',
        "const obj = {m() { 'use strict'; }};",
        [
            "1:20 'use strict' is unnecessary inside of modules."
        ]
    ],
    [
        'strict',
        "('use strict'); foo();",
        [
            "1:1 'use strict' is unnecessary inside of modules."
        ]
    ],
    [
        'strict',
        "'use\\x20strict'; foo();",
        [
            "1:1 'use strict' is unnecessary inside of modules."
        ]
    ],
    [
        'strict',
        "function f({a}) { ('use strict'); }",
        [
            "1:19 'use strict' directive inside a function with non-simple parameter list throws a syntax error since ES2016."
        ]
    ],
    [
        'symbol-description',
        'const a = Symbol();',
        [
            '1:11 Expected Symbol to have a description.'
        ]
    ],
    [
        'symbol-description',
        "const a = Symbol('a');",
        []
    ],
    [
        'symbol-description',
        'const a = Symbol(desc);',
        []
    ],
    [
        'symbol-description',
        'const a = Symbol?.();',
        [
            '1:11 Expected Symbol to have a description.'
        ]
    ],
    [
        'symbol-description',
        'const a = new Symbol();',
        []
    ],
    [
        'symbol-description',
        'const a = window.Symbol();',
        []
    ],
    [
        'symbol-description',
        'const a = Symbol.for();',
        []
    ],
    [
        'symbol-description',
        'function f(Symbol) { return Symbol(); }',
        []
    ],
    [
        'symbol-description',
        'const Symbol = (x) => x;\nconst a = Symbol();',
        []
    ],
    [
        'symbol-description',
        'const a = Symbol(...args);',
        []
    ],
    [
        'symbol-description',
        'function f() { return [Symbol(), Symbol()]; }',
        [
            '1:24 Expected Symbol to have a description.',
            '1:34 Expected Symbol to have a description.'
        ]
    ],
    [
        'symbol-description',
        'const a = (Symbol)();',
        [
            '1:11 Expected Symbol to have a description.'
        ]
    ],
    [
        'symbol-description',
        'const s = Symbol; s();',
        []
    ],
    [
        'use-isnan',
        'export const a = (x) => x === NaN;',
        [
            '1:25 Use the isNaN function to compare with NaN.'
        ]
    ],
    [
        'use-isnan',
        'export const a = (x) => x < Number.NaN;',
        [
            '1:25 Use the isNaN function to compare with NaN.'
        ]
    ],
    [
        'use-isnan',
        'switch (NaN) { default: }',
        [
            "1:1 'switch(NaN)' can never match a case clause. Use Number.isNaN instead of the switch."
        ]
    ],
    [
        'use-isnan',
        'switch (x) { case NaN: break; default: }',
        [
            "1:14 'case NaN' can never match. Use Number.isNaN before the switch."
        ]
    ],
    [
        'use-isnan',
        'export const a = (x) => isNaN(x);',
        []
    ],
    [
        'use-isnan',
        'export function f(NaN) { return x === NaN; }',
        []
    ],
    [
        'use-isnan',
        'export const a = (x) => NaN === x;',
        [
            '1:25 Use the isNaN function to compare with NaN.'
        ]
    ],
    [
        'use-isnan',
        'export const a = (x) => x == globalThis.NaN;',
        []
    ],
    [
        'use-isnan',
        'export const a = (x) => x.indexOf(NaN);',
        []
    ],
    [
        'use-isnan',
        'export const a = (x) => x.lastIndexOf(NaN);',
        []
    ],
    [
        'use-isnan',
        'export const a = (x) => x.includes(NaN);',
        []
    ],
    [
        'use-isnan',
        'switch (Number.NaN) { default: }',
        [
            "1:1 'switch(NaN)' can never match a case clause. Use Number.isNaN instead of the switch."
        ]
    ],
    [
        'use-isnan',
        'switch (x) { case Number.NaN: break; default: }',
        [
            "1:14 'case NaN' can never match. Use Number.isNaN before the switch."
        ]
    ],
    [
        'use-isnan',
        'export const a = (x) => x === (1, NaN);',
        [
            '1:25 Use the isNaN function to compare with NaN.'
        ]
    ],
    [
        'use-isnan',
        'export const a = (x) => x === window.NaN;',
        []
    ],
    [
        'use-isnan',
        'export const a = (x) => x === Number["NaN"];',
        [
            '1:25 Use the isNaN function to compare with NaN.'
        ]
    ],
    [
        'use-isnan',
        'export const a = (x) => x === NaN.x;',
        []
    ],
    [
        'use-isnan',
        'const x = NaN + 1;',
        []
    ],
    [
        'use-isnan',
        'switch (foo) { case 1: break; default: break; }',
        []
    ],
    [
        'use-isnan',
        'export const a = (x) => x === Number?.NaN;',
        [
            '1:25 Use the isNaN function to compare with NaN.'
        ]
    ],
    [
        'use-isnan',
        'switch (Number?.NaN) { case 1: break; default: }',
        [
            "1:1 'switch(NaN)' can never match a case clause. Use Number.isNaN instead of the switch."
        ]
    ],
    [
        'use-isnan',
        'switch (a) { case Number?.NaN: break; default: }',
        [
            "1:14 'case NaN' can never match. Use Number.isNaN before the switch."
        ]
    ],
    [
        'valid-typeof',
        'export const a = (x) => typeof x === "strnig";',
        [
            '1:38 Invalid typeof comparison value.'
        ]
    ],
    [
        'valid-typeof',
        'export const a = (x) => typeof x === "string";',
        []
    ],
    [
        'valid-typeof',
        'export const a = (x) => "nunber" !== typeof x;',
        [
            '1:25 Invalid typeof comparison value.'
        ]
    ],
    [
        'valid-typeof',
        'export const a = (x) => typeof x === `foo`;',
        [
            '1:38 Invalid typeof comparison value.'
        ]
    ],
    [
        'valid-typeof',
        'export const a = (x) => typeof x === undefined;',
        [
            '1:38 Invalid typeof comparison value.'
        ]
    ],
    [
        'valid-typeof',
        'export const a = (x) => typeof x == "bigint";',
        []
    ],
    [
        'valid-typeof',
        'export const a = (x) => typeof x === typeof y;',
        []
    ],
    [
        'valid-typeof',
        'export const a = (x) => typeof x < "strnig";',
        []
    ],
    [
        'valid-typeof',
        `export const a = (x) => typeof x === \`str\${y}\`;`,
        []
    ],
    [
        'valid-typeof',
        'export const a = (x) => typeof x === y;',
        []
    ],
    [
        'valid-typeof',
        'export const a = (x) => typeof x === null;',
        [
            '1:38 Invalid typeof comparison value.'
        ]
    ],
    [
        'valid-typeof',
        'export const a = (x) => typeof x === 1;',
        [
            '1:38 Invalid typeof comparison value.'
        ]
    ],
    [
        'valid-typeof',
        'export const a = (x, undefined) => typeof x === undefined;',
        []
    ],
    [
        'valid-typeof',
        'typeof a === "boolean";\ntypeof a === "function";\ntypeof a === "number";\ntypeof a === "object";\ntypeof a === ' +
            '"symbol";\ntypeof a === "undefined";',
        []
    ],
    [
        'valid-typeof',
        '-a === "strnig";',
        []
    ],
    [
        'valid-typeof',
        'a === "strnig";',
        []
    ],
    [
        'yoda',
        'if (1 === a) {}',
        [
            '1:5 Expected literal to be on the right side of ===.'
        ]
    ],
    [
        'yoda',
        'if (a === 1) {}',
        []
    ],
    [
        'yoda',
        "if ('red' == color) {}",
        [
            '1:5 Expected literal to be on the right side of ==.'
        ]
    ],
    [
        'yoda',
        'if (null !== a) {}',
        [
            '1:5 Expected literal to be on the right side of !==.'
        ]
    ],
    [
        'yoda',
        'if (1 < a) {}',
        [
            '1:5 Expected literal to be on the right side of <.'
        ]
    ],
    [
        'yoda',
        'if (1 <= a) {}',
        [
            '1:5 Expected literal to be on the right side of <=.'
        ]
    ],
    [
        'yoda',
        'if (1 > a) {}',
        [
            '1:5 Expected literal to be on the right side of >.'
        ]
    ],
    [
        'yoda',
        'if (1 >= a) {}',
        [
            '1:5 Expected literal to be on the right side of >=.'
        ]
    ],
    [
        'yoda',
        'if (-1 < a) {}',
        [
            '1:5 Expected literal to be on the right side of <.'
        ]
    ],
    [
        'yoda',
        'if (a < -1) {}',
        []
    ],
    [
        'yoda',
        'if (-a < 1) {}',
        []
    ],
    [
        'yoda',
        'if (+1 < a) {}',
        []
    ],
    [
        'yoda',
        'if (`red` === a) {}',
        [
            '1:5 Expected literal to be on the right side of ===.'
        ]
    ],
    [
        'yoda',
        `if (\`red\${x}\` === a) {}`,
        []
    ],
    [
        'yoda',
        'if (1n === a) {}',
        [
            '1:5 Expected literal to be on the right side of ===.'
        ]
    ],
    [
        'yoda',
        'if (-1n === a) {}',
        [
            '1:5 Expected literal to be on the right side of ===.'
        ]
    ],
    [
        'yoda',
        'if (-(1) === a) {}',
        [
            '1:5 Expected literal to be on the right side of ===.'
        ]
    ],
    [
        'yoda',
        'if (1 === 2) {}',
        []
    ],
    [
        'yoda',
        'if (1 === -2) {}',
        []
    ],
    [
        'yoda',
        'if (`a` === -1) {}',
        []
    ],
    [
        'yoda',
        'if (a === b) {}',
        []
    ],
    [
        'yoda',
        'if (1 + a) {}',
        []
    ],
    [
        'yoda',
        'if (1 in a) {}',
        []
    ],
    [
        'yoda',
        'if (/re/ === a) {}',
        [
            '1:5 Expected literal to be on the right side of ===.'
        ]
    ],
    [
        'yoda',
        'if (true === a) {}',
        [
            '1:5 Expected literal to be on the right side of ===.'
        ]
    ],
    [
        'yoda',
        'if (0 <= x && x < 10) {}',
        [
            '1:5 Expected literal to be on the right side of <=.'
        ]
    ],
    [
        'yoda',
        'if (x < 0 || 10 <= x) {}',
        [
            '1:14 Expected literal to be on the right side of <=.'
        ]
    ],
    [
        'yoda',
        'if ((0 <= x) === (1 === y)) {}',
        [
            '1:6 Expected literal to be on the right side of <=.',
            '1:19 Expected literal to be on the right side of ===.'
        ]
    ],
    [
        'yoda',
        'const a = !(0 === b);',
        [
            '1:13 Expected literal to be on the right side of ===.'
        ]
    ],
    [
        'yoda',
        'if (1 === a.b) {}',
        [
            '1:5 Expected literal to be on the right side of ===.'
        ]
    ],
    [
        'yoda',
        'if (undefined === a) {}',
        []
    ],
    [
        'yoda',
        'if (a - 1 < b) {}',
        []
    ],
    [
        'yoda',
        'if (-"1" < a) {}',
        []
    ]
];


const ruleRangeTests = [
    [
        'accessor-pairs',
        'const obj = {set a(value) {}};',
        [
            '1:14-1:27'
        ]
    ],
    [
        'accessor-pairs',
        'const obj = {set a(value) {}, set a(value2) {}};',
        [
            '1:14-1:27',
            '1:31-1:45'
        ]
    ],
    [
        'accessor-pairs',
        'const obj = {set [a](value) {}, get [b]() { return 1; }};',
        [
            '1:14-1:29'
        ]
    ],
    [
        'array-callback-return',
        'export const a = [1].map((x) => { if (x) { return 1; } });',
        [
            '1:30-1:32'
        ]
    ],
    [
        'array-callback-return',
        'export const a = [1].filter(function (x) { x; });',
        [
            '1:29-1:42'
        ]
    ],
    [
        'array-callback-return',
        'export const a = [1].map((x) => { return; });',
        [
            '1:35-1:42'
        ]
    ],
    [
        'array-callback-return',
        'x.map((a) => // =>\n{ foo(a); });',
        [
            '1:11-1:13'
        ]
    ],
    [
        'arrow-body-style',
        'const f = () => { return 1; };',
        [
            '1:17-1:30'
        ]
    ],
    [
        'arrow-body-style',
        'const f = () => { return {a: 1}; };',
        [
            '1:17-1:35'
        ]
    ],
    [
        'arrow-body-style',
        'const f = () => { return () => { return 2; }; };',
        [
            '1:17-1:48',
            '1:32-1:45'
        ]
    ],
    [
        'camelcase',
        'const foo_bar = 1;',
        [
            '1:7-1:14'
        ]
    ],
    [
        'class-methods-use-this',
        'export class A { m() {} }',
        [
            '1:18-1:22'
        ]
    ],
    [
        'class-methods-use-this',
        'export class A { get a() { return 1; } }',
        [
            '1:18-1:26'
        ]
    ],
    [
        'class-methods-use-this',
        'export class A { set a(v) { x = v; } }',
        [
            '1:18-1:27'
        ]
    ],
    [
        'consistent-return',
        'export function f(x) { if (x) { return 1; } }',
        [
            '1:17-1:18'
        ]
    ],
    [
        'consistent-return',
        'export function f(x) { if (x) { return 1; } return; }',
        [
            '1:45-1:52'
        ]
    ],
    [
        'consistent-return',
        'export function f(x) { if (x) { return; } return 1; }',
        [
            '1:43-1:52'
        ]
    ],
    [
        'consistent-return',
        'export const f = (a) => /* a => b */ { if (a) { return 1; } };',
        [
            '1:22-1:24'
        ]
    ],
    [
        'consistent-return',
        'export const f = function() { if (a) { return 1; } };',
        [
            '1:18-1:26'
        ]
    ],
    [
        'consistent-return',
        'export const f = async function() { if (a) { return 1; } };',
        [
            '1:18-1:23'
        ]
    ],
    [
        'consistent-return',
        'export const o = {g: function*() { if (a) { return 1; } }};',
        [
            '1:22-1:30'
        ]
    ],
    [
        'consistent-return',
        'export const o = {get h() { if (a) { return 1; } }};',
        [
            '1:24-1:25'
        ]
    ],
    [
        'consistent-return',
        'export default function() { if (a) { return 1; } }',
        [
            '1:16-1:24'
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { } } class B {}',
        [
            '1:28-1:39'
        ]
    ],
    [
        'constructor-super',
        'export class A extends B { constructor() { for (;;) { if (a) { continue; } super(); break; } } }',
        []
    ],
    [
        'curly',
        'if (a) b();',
        [
            '1:8-1:12'
        ]
    ],
    [
        'default-case-last',
        'switch (a) { default: break; case 1: break; }',
        [
            '1:14-1:29'
        ]
    ],
    [
        'default-param-last',
        'function f(a = 1, b) {}',
        [
            '1:12-1:17'
        ]
    ],
    [
        'dot-notation',
        'a["b"];',
        [
            '1:3-1:6'
        ]
    ],
    [
        'eqeqeq',
        'export const a = (x) => x == 1;',
        [
            '1:27-1:29'
        ]
    ],
    [
        'eqeqeq',
        'a /* == */ == b;',
        [
            '1:12-1:14'
        ]
    ],
    [
        'for-direction',
        'for (let i = 0; i < 10; i--) { i; }',
        [
            '1:1-1:36'
        ]
    ],
    [
        'func-name-matching',
        'const foo = function bar() {};',
        [
            '1:7-1:30'
        ]
    ],
    [
        'func-style',
        'const f = function () {};',
        [
            '1:7-1:25'
        ]
    ],
    [
        'getter-return',
        'export const a = {get x() { }};',
        [
            '1:19-1:27'
        ]
    ],
    [
        'getter-return',
        'export class A { get x() { if (this) { return 1; } } }',
        [
            '1:18-1:26'
        ]
    ],
    [
        'getter-return',
        'Object.defineProperty({}, "x", {get() { }});',
        [
            '1:33-1:39'
        ]
    ],
    [
        'grouped-accessor-pairs',
        'const obj = {get a() { return 1; }, b: 1, set a(value) {}};',
        [
            '1:43-1:56'
        ]
    ],
    [
        'grouped-accessor-pairs',
        'const obj = {set a(value) {}, b, c, get a() { return 1; }};',
        [
            '1:37-1:45'
        ]
    ],
    [
        'grouped-accessor-pairs',
        'const obj = {get [a]() { return 1; }, b: 1, set [a](value) {}};',
        [
            '1:45-1:60'
        ]
    ],
    [
        'id-length',
        'const x = 1;',
        [
            '1:7-1:8'
        ]
    ],
    [
        'logical-assignment-operators',
        'a = a || b;',
        [
            '1:1-1:11'
        ]
    ],
    [
        'max-len',
        "export const value = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" +
            "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';\nexport const other = 1;",
        [
            '1:1-1:145'
        ]
    ],
    [
        'max-len',
        "\texport const value = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" +
            "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';",
        [
            '1:1-1:146'
        ]
    ],
    [
        'new-cap',
        'const a = new foo();',
        [
            '1:15-1:18'
        ]
    ],
    [
        'no-array-constructor',
        'const a = new Array();',
        [
            '1:11-1:22'
        ]
    ],
    [
        'no-async-promise-executor',
        'export const p = new Promise(async (resolve) => { resolve(); });',
        [
            '1:30-1:35'
        ]
    ],
    [
        'no-caller',
        'export function f() { return arguments.callee; }',
        [
            '1:30-1:46'
        ]
    ],
    [
        'no-case-declarations',
        'export function f(x) { switch (x) { case 1: let y = 1; return y; default: } return 0; }',
        [
            '1:45-1:55'
        ]
    ],
    [
        'no-class-assign',
        'class A {} A = 0;',
        [
            '1:12-1:13'
        ]
    ],
    [
        'no-class-call',
        'class A {} A();',
        [
            '1:12-1:15'
        ]
    ],
    [
        'no-compare-neg-zero',
        'export const a = (x) => x === -0;',
        [
            '1:25-1:33'
        ]
    ],
    [
        'no-cond-assign',
        'export function f(x) { let y; if (y = x) { return y; } return 0; }',
        [
            '1:35-1:40'
        ]
    ],
    [
        'no-confusing-precedence',
        'if (!a == b) { x(); }',
        [
            '1:5-1:12'
        ]
    ],
    [
        'no-const-assign',
        'const a = 1; a = 2;',
        [
            '1:14-1:15'
        ]
    ],
    [
        'no-constant-binary-expression',
        'export const a = (x) => (x + 1) ?? 2;',
        [
            '1:26-1:31'
        ]
    ],
    [
        'no-constant-condition',
        'if (true) { x(); }',
        [
            '1:5-1:9'
        ]
    ],
    [
        'no-constructor-return',
        'class A { constructor() { return 1; } }',
        [
            '1:27-1:36'
        ]
    ],
    [
        'no-control-regex',
        "const re = new RegExp('\\\\x1f', 'uu');",
        [
            '1:23-1:30'
        ]
    ],
    [
        'no-control-regex',
        'const re = /\\x0C\\u000a/;',
        [
            '1:12-1:24'
        ]
    ],
    [
        'no-control-regex',
        'const re = /[\\x00-\\x1f]/;',
        [
            '1:12-1:25'
        ]
    ],
    [
        'no-debugger',
        'debugger;',
        [
            '1:1-1:10'
        ]
    ],
    [
        'no-div-regex',
        'const ok = /=/g.test(s);',
        [
            '1:12-1:16'
        ]
    ],
    [
        'no-dupe-class-members',
        'export class A { a() {} a() {} }',
        [
            '1:25-1:26'
        ]
    ],
    [
        'no-dupe-else-if',
        'export function f(a, b) { if (a) { return 1; } else if (a) { return 2; } return 3; }',
        [
            '1:57-1:58'
        ]
    ],
    [
        'no-dupe-keys',
        'export const a = {a: 1, a: 2};',
        [
            '1:25-1:26'
        ]
    ],
    [
        'no-duplicate-case',
        'switch (a) { case 1: break; case 2: break; case 1: break; default: }',
        [
            '1:44-1:58'
        ]
    ],
    [
        'no-duplicate-imports',
        "import {a} from 'x'; import {b} from 'x'; export {a, b};",
        [
            '1:22-1:42'
        ]
    ],
    [
        'no-else-return',
        'function f(a) { if (a) { return 1; } else { return 2; } }',
        [
            '1:43-1:56'
        ]
    ],
    [
        'no-empty',
        'if (x) {}',
        [
            '1:8-1:10'
        ]
    ],
    [
        'no-empty',
        'switch (x) {}',
        [
            '1:12-1:14'
        ]
    ],
    [
        'no-empty',
        'if (x) { } else { }',
        [
            '1:8-1:11',
            '1:17-1:20'
        ]
    ],
    [
        'no-empty',
        'switch (a /* { */) /* { */ {}',
        [
            '1:28-1:30'
        ]
    ],
    [
        'no-empty-character-class',
        'export const a = /^abc[]/;',
        [
            '1:18-1:26'
        ]
    ],
    [
        'no-empty-pattern',
        'const {} = x;',
        [
            '1:7-1:9'
        ]
    ],
    [
        'no-empty-static-block',
        'class A { static {} }',
        [
            '1:18-1:20'
        ]
    ],
    [
        'no-empty-static-block',
        'export class A { static /* { */ {} }',
        [
            '1:33-1:35'
        ]
    ],
    [
        'no-eval',
        'eval("x");',
        [
            '1:1-1:5'
        ]
    ],
    [
        'no-ex-assign',
        'try { x(); } catch (e) { e = 1; }',
        [
            '1:26-1:27'
        ]
    ],
    [
        'no-extend-native',
        'Object.prototype.a = 1;',
        [
            '1:1-1:23'
        ]
    ],
    [
        'no-extra-bind',
        'const f = function() { foo(); }.bind(bar);',
        [
            '1:33-1:37'
        ]
    ],
    [
        'no-extra-boolean-cast',
        'if (!!a) {}',
        [
            '1:5-1:8'
        ]
    ],
    [
        'no-fallthrough',
        'export function f(x) { switch (x) { case 1: x(); case 2: break; default: } }',
        [
            '1:50-1:64'
        ]
    ],
    [
        'no-floating-promise',
        'async function f() {} async function g() { f(); }',
        [
            '1:44-1:47'
        ]
    ],
    [
        'no-floating-promise',
        'async function f() {} if (f()) { x(); }',
        [
            '1:27-1:30'
        ]
    ],
    [
        'no-floating-promise',
        '[1].forEach(async (x) => { await x; });',
        [
            '1:23-1:25'
        ]
    ],
    [
        'no-func-assign',
        'function f() {} f = 1;',
        [
            '1:17-1:18'
        ]
    ],
    [
        'no-global-assign',
        'Object = 1;',
        [
            '1:1-1:7'
        ]
    ],
    [
        'no-implied-eval',
        'setTimeout("x()", 1);',
        [
            '1:1-1:21'
        ]
    ],
    [
        'no-import-assign',
        "import a from 'x'; a = 1;",
        [
            '1:20-1:25'
        ]
    ],
    [
        'no-invalid-regexp',
        "RegExp('[');",
        [
            '1:1-1:12'
        ]
    ],
    [
        'no-invalid-sort-comparator',
        'arr.sort((a, b) => a > b);',
        [
            '1:10-1:25'
        ]
    ],
    [
        'no-invalid-this',
        'this.a = 1;',
        [
            '1:1-1:5'
        ]
    ],
    [
        'no-irregular-whitespace',
        'export const a = 1;\u00a0',
        [
            '1:20-1:21'
        ]
    ],
    [
        'no-irregular-whitespace',
        'export const a = 1; //\u00a0\nexport const b = 2;\u00a0',
        [
            '1:23-1:24',
            '2:20-2:21'
        ]
    ],
    [
        'no-labels',
        'label: for (;;) { break label; }',
        [
            '1:1-1:33',
            '1:19-1:31'
        ]
    ],
    [
        'no-lone-blocks',
        '{}',
        [
            '1:1-1:3'
        ]
    ],
    [
        'no-loop-func',
        'for (var i = 0; i < 10; i++) { arr.push(function () { return i; }); }',
        [
            '1:41-1:66'
        ]
    ],
    [
        'no-loop-func',
        'var a = 0, b = 0; for (;;) { arr.push(() => a + b + a); a++; b++; }',
        [
            '1:39-1:54'
        ]
    ],
    [
        'no-loss-of-precision',
        'export const a = 9007199254740993;',
        [
            '1:18-1:34'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /^[\u{1f44d}]$/;',
        [
            '1:21-1:23'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /^[\u2747\ufe0f]$/u;',
        [
            '1:21-1:23'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = /^[\u{1f476}\u{1f3fb}]$/u;',
        [
            '1:21-1:25'
        ]
    ],
    [
        'no-misleading-character-class',
        'export const a = new RegExp("[\\u{1F1EF}\\u{1F1F5}]", "u");',
        [
            '1:31-1:49'
        ]
    ],
    [
        'no-misleading-character-class',
        "export const a = new RegExp('[' + '\\u{1F44D}' + ']');",
        [
            '1:29-1:52'
        ]
    ],
    [
        'no-misleading-indentation',
        'if (x)\n    a();\nelse if (y)\n    b();\n    c();',
        [
            '5:5-5:9'
        ]
    ],
    [
        'no-multi-assign',
        'a = b = c;',
        [
            '1:5-1:10'
        ]
    ],
    [
        'no-multi-str',
        "const a = 'line one \\\n line two';",
        [
            '1:11-2:11'
        ]
    ],
    [
        'no-new',
        'new Foo();',
        [
            '1:1-1:11'
        ]
    ],
    [
        'no-new-func',
        'new Function("x");',
        [
            '1:1-1:18'
        ]
    ],
    [
        'no-new-native-nonconstructor',
        'new Symbol("x");',
        [
            '1:5-1:11'
        ]
    ],
    [
        'no-new-wrappers',
        'new String("x");',
        [
            '1:1-1:16'
        ]
    ],
    [
        'no-obj-calls',
        'Math();',
        [
            '1:1-1:7'
        ]
    ],
    [
        'no-object-constructor',
        'const a = new Object();',
        [
            '1:11-1:23'
        ]
    ],
    [
        'no-param-reassign',
        'export function f(a) { a = 1; }',
        [
            '1:24-1:25'
        ]
    ],
    [
        'no-promise-executor-return',
        'new Promise((resolve) => resolve(1));',
        [
            '1:26-1:36'
        ]
    ],
    [
        'no-proto',
        'const a = obj.__proto__;',
        [
            '1:11-1:24'
        ]
    ],
    [
        'no-prototype-builtins',
        'x.hasOwnProperty("a");',
        [
            '1:3-1:17'
        ]
    ],
    [
        'no-redeclare',
        'var a = 1; var a = 2;',
        [
            '1:16-1:17'
        ]
    ],
    [
        'no-redeclare',
        'var a; var a; var a;',
        [
            '1:12-1:13',
            '1:19-1:20'
        ]
    ],
    [
        'no-redeclare',
        '/* global Promise */\nexport const a = Promise;',
        [
            '1:11-1:18'
        ]
    ],
    [
        'no-regex-spaces',
        'const re = /a  b/;',
        [
            '1:12-1:18'
        ]
    ],
    [
        'no-regex-spaces',
        'const re = /a   b/;',
        [
            '1:12-1:19'
        ]
    ],
    [
        'no-return-assign',
        'export function f(a) { return a = 1; }',
        [
            '1:24-1:37'
        ]
    ],
    [
        'no-script-url',
        "location.href = 'javascript:void(0)';",
        [
            '1:17-1:37'
        ]
    ],
    [
        'no-self-assign',
        'let a = 1; a = a;',
        [
            '1:16-1:17'
        ]
    ],
    [
        'no-self-compare',
        'export const a = (x) => x === x;',
        [
            '1:25-1:32'
        ]
    ],
    [
        'no-sequences',
        'x(), y();',
        [
            '1:4-1:5'
        ]
    ],
    [
        'no-sequences',
        'a /* , */, b;',
        [
            '1:10-1:11'
        ]
    ],
    [
        'no-setter-return',
        'export const a = {set x(v) { return v; }};',
        [
            '1:30-1:39'
        ]
    ],
    [
        'no-shadow',
        'const a = 1; export function f() { const a = 2; return a; }',
        [
            '1:42-1:43'
        ]
    ],
    [
        'no-shadow-restricted-names',
        'export function f(undefined) { return 1; }',
        [
            '1:19-1:28'
        ]
    ],
    [
        'no-sparse-arrays',
        'export const a = [1, , 2];',
        [
            '1:22-1:23'
        ]
    ],
    [
        'no-sparse-arrays',
        'export const h = [a /* , */, , b];',
        [
            '1:30-1:31'
        ]
    ],
    [
        'no-tdz',
        'const [a = a] = x; export {a};',
        [
            '1:12-1:13'
        ]
    ],
    [
        'no-template-curly-in-string',
        `export const a = "\${x}";`,
        [
            '1:18-1:24'
        ]
    ],
    [
        'no-this-before-super',
        'export class A extends B { constructor() { this.a = 1; super(); } }',
        [
            '1:44-1:48'
        ]
    ],
    [
        'no-throw-literal',
        'throw "x";',
        [
            '1:1-1:11'
        ]
    ],
    [
        'no-unassigned-vars',
        'let a; export const b = a;',
        [
            '1:5-1:6'
        ]
    ],
    [
        'no-undef',
        'x();',
        [
            '1:1-1:2'
        ]
    ],
    [
        'no-undef',
        'export class A { m() { return foo; } foo() {} }',
        [
            '1:31-1:34'
        ]
    ],
    [
        'no-undef',
        'export function f() { return name; }',
        [
            '1:30-1:34'
        ]
    ],
    [
        'no-undef-init',
        'let a = undefined;',
        [
            '1:5-1:18'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = x\n(y);',
        [
            '2:1-2:2'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = x\n[y];',
        [
            '2:1-2:2'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = x\n`y`;',
        [
            '2:1-2:4'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = x\n/y/g.test(z);',
        [
            '2:1-2:2'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = x // c\r(y);\r',
        [
            '2:1-2:2'
        ]
    ],
    [
        'no-unexpected-multiline',
        'export const a = x /* c */\n/y/g;',
        [
            '2:1-2:2'
        ]
    ],
    [
        'no-unmodified-loop-condition',
        'let a = 1; while (a) { x(); }',
        [
            '1:19-1:20'
        ]
    ],
    [
        'no-unneeded-ternary',
        'const a = b ? true : false;',
        [
            '1:11-1:27'
        ]
    ],
    [
        'no-unreachable',
        'export function f() { return 1; x(); }',
        [
            '1:33-1:37'
        ]
    ],
    [
        'no-unreachable',
        'export function f(a) { return; x(); y(); }\nexport function g() { return; z(); }',
        [
            '1:32-1:41',
            '2:31-2:35'
        ]
    ],
    [
        'no-unreachable-loop',
        'while (x) { break; }',
        [
            '1:1-1:21'
        ]
    ],
    [
        'no-unresolved-import',
        "import {alpha, gamma} from './lib.js';\nexport {alpha, gamma};",
        [
            '1:16-1:21'
        ]
    ],
    [
        'no-unresolved-import',
        "import lib from './lib.js';\nexport {lib};",
        [
            '1:8-1:11'
        ]
    ],
    [
        'no-unresolved-import',
        "import {alpha} from './missing.js';\nexport {alpha};",
        [
            '1:21-1:35'
        ]
    ],
    [
        'no-unsafe-finally',
        'export function f() { try { x(); } finally { return 1; } }',
        [
            '1:46-1:55'
        ]
    ],
    [
        'no-unsafe-negation',
        'if (!a in b) { x(); }',
        [
            '1:5-1:7'
        ]
    ],
    [
        'no-unsafe-optional-chaining',
        '(x?.y)();',
        [
            '1:2-1:6'
        ]
    ],
    [
        'no-unused-expressions',
        'x;',
        [
            '1:1-1:3'
        ]
    ],
    [
        'no-unused-labels',
        'a: { x(); }',
        [
            '1:1-1:2'
        ]
    ],
    [
        'no-unused-private-class-members',
        'export class A { #a = 1; }',
        [
            '1:18-1:20'
        ]
    ],
    [
        'no-unused-result',
        'a.replace(b, c);',
        [
            '1:1-1:16'
        ]
    ],
    [
        'no-unused-vars',
        'const a = 1;',
        [
            '1:7-1:8'
        ]
    ],
    [
        'no-unused-vars',
        'export function f(a, b) { return a; }',
        [
            '1:22-1:23'
        ]
    ],
    [
        'no-unused-vars',
        'function f() { f(); }',
        [
            '1:10-1:11'
        ]
    ],
    [
        'no-useless-assignment',
        'export function f() { let v = "used"; doSomething(v); v = "unused"; }',
        [
            '1:55-1:56'
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /\\k<abc>(?<\\u0061bc>x)/;',
        [
            '1:12-1:35'
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /(?<\\ud835\\udc00>x)|\\k<\u{1d400}>/u;',
        [
            '1:12-1:40'
        ]
    ],
    [
        'no-useless-backreference',
        'const re = /(a\\1)/;',
        [
            '1:12-1:19'
        ]
    ],
    [
        'no-useless-call',
        'foo.call(undefined, 1);',
        [
            '1:1-1:23'
        ]
    ],
    [
        'no-useless-catch',
        'try { foo(); } catch (e) { throw e; }',
        [
            '1:1-1:38'
        ]
    ],
    [
        'no-useless-computed-key',
        "const a = {['b']: 1};",
        [
            '1:12-1:20'
        ]
    ],
    [
        'no-useless-concat',
        'const s = "a" + "b";',
        [
            '1:15-1:16'
        ]
    ],
    [
        'no-useless-concat',
        'const s = "a" + "b" + "c";',
        [
            '1:15-1:16',
            '1:21-1:22'
        ]
    ],
    [
        'no-useless-concat',
        "export const a = 'a' /* + */ + 'b';",
        [
            '1:30-1:31'
        ]
    ],
    [
        'no-useless-constructor',
        'class A { constructor() {} }',
        [
            '1:11-1:22'
        ]
    ],
    [
        'no-useless-escape',
        'const s = `\\a``x`;',
        [
            '1:12-1:13'
        ]
    ],
    [
        'no-useless-escape',
        'const s = \'\\"\';',
        [
            '1:12-1:13'
        ]
    ],
    [
        'no-useless-escape',
        'const s = "\\\'";',
        [
            '1:12-1:13'
        ]
    ],
    [
        'no-useless-rename',
        'const {a: a} = obj;',
        [
            '1:8-1:12'
        ]
    ],
    [
        'no-useless-return',
        'function f() { return; }',
        [
            '1:16-1:23'
        ]
    ],
    [
        'no-var',
        'var a = 1; export {a};',
        [
            '1:1-1:11'
        ]
    ],
    [
        'operator-assignment',
        'a = a + 1;',
        [
            '1:1-1:10'
        ]
    ],
    [
        'prefer-arrow-callback',
        'foo(function() {});',
        [
            '1:5-1:18'
        ]
    ],
    [
        'prefer-const',
        'let a = 1; export {a};',
        [
            '1:5-1:6'
        ]
    ],
    [
        'prefer-destructuring',
        'const a = b[0];',
        [
            '1:7-1:15'
        ]
    ],
    [
        'prefer-exponentiation-operator',
        'Math.pow(a, b);',
        [
            '1:1-1:15'
        ]
    ],
    [
        'prefer-numeric-literals',
        'parseInt("111110111", 2);',
        [
            '1:1-1:25'
        ]
    ],
    [
        'prefer-object-has-own',
        'Object.prototype.hasOwnProperty.call(obj, "a");',
        [
            '1:1-1:47'
        ]
    ],
    [
        'prefer-object-spread',
        'Object.assign({}, foo);',
        [
            '1:1-1:23'
        ]
    ],
    [
        'prefer-promise-reject-errors',
        'Promise.reject("x");',
        [
            '1:1-1:20'
        ]
    ],
    [
        'prefer-regex-literals',
        'new RegExp("abc");',
        [
            '1:1-1:18'
        ]
    ],
    [
        'prefer-rest-params',
        'function f() { arguments; }',
        [
            '1:16-1:25'
        ]
    ],
    [
        'prefer-spread',
        'foo.apply(undefined, args);',
        [
            '1:1-1:27'
        ]
    ],
    [
        'prefer-template',
        'const a = "x" + b;',
        [
            '1:11-1:18'
        ]
    ],
    [
        'preserve-caught-error',
        'try { foo(); } catch (err) { throw new Error("failed"); }',
        [
            '1:30-1:56'
        ]
    ],
    [
        'quotes',
        'export const a = "x";',
        [
            '1:18-1:21'
        ]
    ],
    [
        'radix',
        'parseInt("10");',
        [
            '1:1-1:15'
        ]
    ],
    [
        'require-await',
        'async function f() { doSomething(); }',
        [
            '1:1-1:20'
        ]
    ],
    [
        'require-await',
        'const f = async () => doSomething();',
        [
            '1:20-1:22'
        ]
    ],
    [
        'require-await',
        'const f = async function() { doSomething(); };',
        [
            '1:11-1:28'
        ]
    ],
    [
        'require-await',
        'export const f = async () => /* a => b */ 1;',
        [
            '1:27-1:29'
        ]
    ],
    [
        'require-yield',
        'export function* f() { x(); }',
        [
            '1:8-1:22'
        ]
    ],
    [
        'sort-imports',
        "import b from 'b'; import a from 'a';",
        [
            '1:20-1:38'
        ]
    ],
    [
        'strict',
        "'use strict';",
        [
            '1:1-1:14'
        ]
    ],
    [
        'symbol-description',
        'const a = Symbol();',
        [
            '1:11-1:19'
        ]
    ],
    [
        'use-isnan',
        'export const a = (x) => x === NaN;',
        [
            '1:25-1:34'
        ]
    ],
    [
        'valid-typeof',
        'export const a = (x) => typeof x === "strnig";',
        [
            '1:38-1:46'
        ]
    ],
    [
        'yoda',
        'if (1 === a) {}',
        [
            '1:5-1:12'
        ]
    ]
];
