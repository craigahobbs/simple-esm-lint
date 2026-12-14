// Licensed under the MIT License
// https://github.com/craigahobbs/fslint/blob/main/LICENSE

import {strict as assert} from 'node:assert';
import {lint} from '../lib/linter.js';
import {rules} from '../lib/rules.js';
import test from 'node:test';


// Lint source with a single rule - returns an array of "line:column message" strings
function lintRule(ruleName, source) {
    return lint(source, {'rules': new Set([ruleName])}).map(
        (message) => `${message.line}:${message.column}${message.ruleId === null ? ' (parse)' : ''} ${message.message}`
    );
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


test('rules, cases', () => {
    const ruleNames = new Set(rules.map((rule) => rule.name));
    for (const [ruleName, source, expected] of ruleTests) {
        assert.ok(ruleNames.has(ruleName), ruleName);
        assert.deepEqual(lintRule(ruleName, source), expected, `${ruleName}: ${source}`);
    }
});


const ruleTests = [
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
        'export class A { get #x() { } m() { return this.#x; } }',
        [
            '1:18 Expected to return a value in private getter #x.'
        ]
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
        [
            '1:5 Unexpected constant condition.'
        ]
    ],
    [
        'no-constant-condition',
        'if ("" + x) { x(); }',
        []
    ],
    [
        'no-constant-condition',
        `if (x + \`a\${y}\`) { x(); }`,
        [
            '1:5 Unexpected constant condition.'
        ]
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
        []
    ],
    [
        'no-empty-character-class',
        'export const a = /a[\\]]/;',
        []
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
            '1:1 Invalid regular expression: /[/v: Unterminated character class.'
        ]
    ],
    [
        'no-invalid-regexp',
        "RegExp('a', 'd');",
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
        'export class A { static set x(v) { if (v) { return 1; } } }',
        [
            '1:45 Setter cannot return a value.'
        ]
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
        'no-tdz',
        'var a = 1; var a = 2; export {a};',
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
        'throw undefined;',
        [
            '1:1 Do not throw undefined.'
        ]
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
        []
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
        'x?.y();',
        []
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
        'export function f(a, b) { return a; }',
        [
            "1:22 'b' is defined but never used. Allowed unused args must match /^_/u."
        ]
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
        []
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
        []
    ],
    [
        'prefer-const',
        'let a; ({a} = {}); export {a};',
        []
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
            "1:5 'a' is never reassigned. Use 'const' instead."
        ]
    ],
    [
        'prefer-const',
        'export function f() { let a; a = 1; return a; }',
        []
    ],
    [
        'prefer-const',
        'let a; x(); a = 1; export {a};',
        []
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
        []
    ],
    [
        'prefer-const',
        'let a, b = 1; [a, b] = [1, 2]; export {a, b};',
        []
    ],
    [
        'prefer-const',
        'let a; for (a of x) { x(); } export {a};',
        []
    ],
    [
        'prefer-const',
        'let a; a ||= 1; export {a};',
        []
    ],
    [
        'prefer-const',
        'let a; ({a = 1} = {}); export {a};',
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
        'Promise.reject(undefined);',
        [
            '1:1 Expected the Promise rejection reason to be an Error.'
        ]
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
    ]
];
