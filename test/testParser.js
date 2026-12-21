// Licensed under the MIT License
// https://github.com/craigahobbs/simple-esm-lint/blob/main/LICENSE

import {ParseError, getLineStarts, getLocation, getPatternIdentifiers, parse} from '../lib/parser.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


// Assert that parsing source throws a ParseError
function assertParseError(source, message, pos) {
    let error = null;
    try {
        parse(source);
    } catch (parseError) {
        error = parseError;
    }
    assert.ok(error instanceof ParseError, source);
    assert.deepEqual([error.message, error.pos], [message, pos], source);
}


// JSON-normalize an AST (bigint values become strings, RegExp values become empty objects)
function normalize(ast) {
    return JSON.parse(JSON.stringify(ast, (key, value) => (typeof value === 'bigint' ? `${value}n` : value)));
}


test('parse', () => {
    const source = '#!/usr/bin/env node\n// comment\nconst a = (b?.c ?? 1n), {d, ...e} = f;\n' +
        'x: for (const [g = /re/u] of h) { break x; }\n';
    assert.deepEqual(normalize(parse(source)), (
    {
        'type': 'Program',
        'start': 0,
        'end': 115,
        'body': [
            {
                'type': 'VariableDeclaration',
                'start': 31,
                'end': 69,
                'declarations': [
                    {
                        'type': 'VariableDeclarator',
                        'start': 37,
                        'end': 53,
                        'id': {
                            'type': 'Identifier',
                            'start': 37,
                            'end': 38,
                            'name': 'a'
                        },
                        'init': {
                            'type': 'LogicalExpression',
                            'start': 42,
                            'end': 52,
                            'left': {
                                'type': 'ChainExpression',
                                'start': 42,
                                'end': 46,
                                'expression': {
                                    'type': 'MemberExpression',
                                    'start': 42,
                                    'end': 46,
                                    'object': {
                                        'type': 'Identifier',
                                        'start': 42,
                                        'end': 43,
                                        'name': 'b'
                                    },
                                    'property': {
                                        'type': 'Identifier',
                                        'start': 45,
                                        'end': 46,
                                        'name': 'c'
                                    },
                                    'computed': false,
                                    'optional': true
                                }
                            },
                            'operator': '??',
                            'right': {
                                'type': 'Literal',
                                'start': 50,
                                'end': 52,
                                'value': '1n',
                                'raw': '1n',
                                'bigint': '1'
                            },
                            'parenthesized': 1
                        }
                    },
                    {
                        'type': 'VariableDeclarator',
                        'start': 55,
                        'end': 68,
                        'id': {
                            'type': 'ObjectPattern',
                            'start': 55,
                            'end': 64,
                            'properties': [
                                {
                                    'type': 'Property',
                                    'start': 56,
                                    'end': 57,
                                    'method': false,
                                    'computed': false,
                                    'key': {
                                        'type': 'Identifier',
                                        'start': 56,
                                        'end': 57,
                                        'name': 'd'
                                    },
                                    'shorthand': true,
                                    'value': {
                                        'type': 'Identifier',
                                        'start': 56,
                                        'end': 57,
                                        'name': 'd'
                                    },
                                    'kind': 'init'
                                },
                                {
                                    'type': 'RestElement',
                                    'start': 59,
                                    'end': 63,
                                    'argument': {
                                        'type': 'Identifier',
                                        'start': 62,
                                        'end': 63,
                                        'name': 'e'
                                    }
                                }
                            ]
                        },
                        'init': {
                            'type': 'Identifier',
                            'start': 67,
                            'end': 68,
                            'name': 'f'
                        }
                    }
                ],
                'kind': 'const'
            },
            {
                'type': 'LabeledStatement',
                'start': 70,
                'end': 114,
                'body': {
                    'type': 'ForOfStatement',
                    'start': 73,
                    'end': 114,
                    'left': {
                        'type': 'VariableDeclaration',
                        'start': 78,
                        'end': 95,
                        'declarations': [
                            {
                                'type': 'VariableDeclarator',
                                'start': 84,
                                'end': 95,
                                'id': {
                                    'type': 'ArrayPattern',
                                    'start': 84,
                                    'end': 95,
                                    'elements': [
                                        {
                                            'type': 'AssignmentPattern',
                                            'start': 85,
                                            'end': 94,
                                            'left': {
                                                'type': 'Identifier',
                                                'start': 85,
                                                'end': 86,
                                                'name': 'g'
                                            },
                                            'right': {
                                                'type': 'Literal',
                                                'start': 89,
                                                'end': 94,
                                                'value': {},
                                                'raw': '/re/u',
                                                'regex': {
                                                    'pattern': 're',
                                                    'flags': 'u'
                                                }
                                            }
                                        }
                                    ]
                                },
                                'init': null
                            }
                        ],
                        'kind': 'const'
                    },
                    'right': {
                        'type': 'Identifier',
                        'start': 99,
                        'end': 100,
                        'name': 'h'
                    },
                    'body': {
                        'type': 'BlockStatement',
                        'start': 102,
                        'end': 114,
                        'body': [
                            {
                                'type': 'BreakStatement',
                                'start': 104,
                                'end': 112,
                                'label': {
                                    'type': 'Identifier',
                                    'start': 110,
                                    'end': 111,
                                    'name': 'x'
                                }
                            }
                        ]
                    },
                    'await': false
                },
                'label': {
                    'type': 'Identifier',
                    'start': 70,
                    'end': 71,
                    'name': 'x'
                }
            }
        ],
        'sourceType': 'module',
        'comments': [
            {
                'type': 'Shebang',
                'value': '/usr/bin/env node',
                'start': 0,
                'end': 19
            },
            {
                'type': 'Line',
                'value': ' comment',
                'start': 20,
                'end': 30
            }
        ]
    }
    ));
});


test('parse, valid', () => {
    for (const source of validSources) {
        const ast = parse(source);
        assert.equal(ast.type, 'Program', source);
        assert.equal(ast.end, source.length, source);
    }
});


test('parse, invalid', () => {
    for (const [source, message, pos] of invalidSources) {
        assertParseError(source, message, pos);
    }
});


test('getLineStarts', () => {
    assert.deepEqual(getLineStarts(''), [0]);
    assert.deepEqual(getLineStarts('a\nb\r\nc\rd\u2028e\u2029f'), [0, 2, 5, 7, 9, 11]);
});


test('getLocation', () => {
    const lineStarts = getLineStarts('ab\ncd\nef');
    assert.deepEqual(getLocation(lineStarts, 0), {'line': 1, 'column': 0});
    assert.deepEqual(getLocation(lineStarts, 2), {'line': 1, 'column': 2});
    assert.deepEqual(getLocation(lineStarts, 3), {'line': 2, 'column': 0});
    assert.deepEqual(getLocation(lineStarts, 8), {'line': 3, 'column': 2});
});


test('getPatternIdentifiers', () => {
    const [{'declarations': [{id}]}] = parse('const [a, , {b, c: [d = 1], ...e}, ...f] = x;').body;
    assert.deepEqual(getPatternIdentifiers(id).map((ident) => ident.name), ['a', 'b', 'd', 'e', 'f']);
});


const validSources = [
    '[{a = 1}, b.c] = []',
    'class A { #a; foo() { super.a = this.#a; } }',
    'async function f(a = async () => await 1) { await a; }',
    'function* g(a = function* () { yield; }) {}',
    'x = a + (b => 1)',
    'x = !(a => 1)',
    '({...a /* , */} = {})',
    'a: b: for (;;) { continue a; }',
    'a: { break a; }',
    'x: while (1) { y: { continue x; } }',
    'for (const [a, b] of c) ;',
    'for (let {a = 1} of c) ;',
    'for ([a, b] of c) ;',
    'for ({a, b} in c) ;',
    'for (a.b of c) ;',
    'for await (const x of y) ;',
    'async function f() { for await (const x of y) ; }',
    'let async = 1; async;',
    'async\nfunction f() {}',
    'async x => x',
    'async (x, ...y) => x',
    'async (x = 1, {y}) => x',
    'async(a, b)',
    'async(...a)',
    '(a, b) => a',
    '(a, ...b) => a',
    '(...a) => a',
    '() => {}',
    '() => ({})',
    '(a = 1) => a',
    '({a = 1}) => a',
    '({a = 1} = b)',
    '[{a = 1}] = b',
    '({a: {b = 1}} = c)',
    '(a) = 1',
    '(a.b) = 1',
    '[(a)] = 1',
    '({a: (b)} = 1)',
    '({a: (b.c)} = 1)',
    'a?.[0]?.(1)?.c',
    '(a?.b).c',
    'a = b = c',
    'a ||= b',
    'a.b ??= c',
    'a\n++b',
    'x = a\n(b)',
    'x = function () {}\n(1)',
    '(a ?? b) || c',
    'a ?? (b || c)',
    '(-a) ** 2',
    'a ** -b',
    '2 ** 3 ** 2',
    'async function f() { (await a) ** 2 }',
    'class A { #x; m() { return #x in this; } }',
    'class A { get #x() {} set #x(v) {} }',
    'class A { static constructor() {} }',
    'class A { prototype = 1 }',
    'class A { static { this.x = 1; } }',
    'class A { static async *gen() {} }',
    'class A { static; }',
    'class A { static = 1; get; set; async; }',
    'class A { get\na() {} }',
    'class A { async\na() {} }',
    "class A { 'a' = 1; 1 = 2; [x] = 3; #y = 4; static #z }",
    'class A { a = 1\nb = 2 }',
    'class A extends B { constructor() { super(); } }',
    'class A { m() { super.x; } }',
    '({ m() { super.x; } })',
    'class A extends B { constructor() { (() => super())(); } }',
    'class A extends (B, C) {}',
    'class A extends B.c() {}',
    '(class extends B {})',
    'function f() { new.target; }',
    'function f() { () => new.target; }',
    'class A { x = new.target; }',
    'import.meta',
    'import.meta.url',
    'import(x)',
    "import(x, {with: {type: 'json'}})",
    'import(x,)',
    "import x from 'y'",
    "import x, {y} from 'z'",
    "import x, * as y from 'z'",
    "import * as y from 'z'",
    "import {a as b, c, 'd e' as f} from 'z'",
    "import {default as x} from 'z'",
    "import 'x'",
    "import x from 'y' with {type: 'json'}",
    "export * from 'x'",
    "export * as y from 'x'",
    "export * as 'y z' from 'x'",
    'export {a, b as c}; let a, b;',
    "export {a as 'b c'}; let a;",
    "export {'a' as b} from 'x'",
    "export {default} from 'x'",
    'export default 1',
    'export default function () {}',
    'export default function f() {}',
    'export default async function () {}',
    'export default class {}',
    'export default class A {}',
    'export default (a, b) => a',
    'export default a = 1',
    'export var a = 1, {b, c: [d]} = e',
    'export async function f() {}',
    '0o17',
    '0b101',
    '0x1F',
    '1_000_000',
    '1n',
    '0x1fn',
    '.5',
    '5.',
    '5..toString()',
    '5 .toString()',
    "'\\0'",
    "'\\u{1F600}'",
    "'\u{1f600}'",
    "'line\\\ncontinue'",
    "'a\u2028b'",
    'x = /a/g',
    'x = /[/]/',
    'x = /a\\/b/',
    'x = /\\p{L}/u',
    'x = /[\\p{L}--\\p{N}]/v',
    'x = a / b / c',
    'x = a\n/b/g',
    'x = {}/1/g',
    'x = ++/1/.lastIndex',
    'x = (a) / 2',
    'x = a++ / 2',
    'x = [] / 2',
    'x = this / 2',
    'if (a) /b/.test(c)',
    'a = 1',
    '\\u{61}bc = 1',
    'var x = 1',
    'a  = 1',
    'if (1) {}',
    'var \u212e = 1',
    'var x\u200c = 1',
    'var \u{10000} = 1',
    '#!/usr/bin/env node\nx',
    'delete x.y',
    "function f(a) { 'use strict'; }",
    'const [a] = b;',
    'let a = 1, b;',
    'function* g() { yield; yield 1; yield* x; yield\n1; }',
    'function* g() { f(yield, yield a) }',
    'function* g() { yield /a/g }',
    'function* g() { yield\n/a/g }',
    'async function f() { await x; }',
    'await x',
    'async () => await x',
    'async function* f() { yield await x; for await (x of y); }',
    '({async, get, set})',
    '({async a() {}, get a() {}, set a(v) {}, *a() {}, async *a() {}})',
    '({get() {}, set() {}, async() {}, static() {}})',
    '({__proto__: 1, __proto__})',
    "({__proto__: 1, ['__proto__']: 2})",
    '({if: 1, class: 2, null: 3})',
    "({1: 2, 'a': 3, 1n: 4, [x]: 5})",
    '({a, b} = c)',
    '({a: b.c} = d)',
    '[a, , b] = c',
    '[, , ] = c',
    '[a, b,] = c',
    'x = [, , 1, ...a,]',
    '(a, b)',
    '(a,) => 1',
    '() => {} \n(1)',
    'x = a => b, c',
    'x = (a) => (b) => c',
    'f(a => b, c => d)',
    'new f',
    'new f()',
    'new f.g()',
    'new f().g',
    'new (f())',
    'new new f()()',
    'new f()()',
    'new (a?.b)()',
    'switch (a) { case 1: let x; case 2: x; default: break; }',
    'switch (a) { case 1: }',
    'try {} catch {}',
    'try {} catch (e) {}',
    'try {} catch ([a, b]) {}',
    'try {} finally {}',
    'throw x',
    'function f() { return\nx }',
    'while (1) break',
    'debugger',
    'do x; while (y) z',
    'do x\nwhile (y)',
    'do ; while (0) 0',
    ';;;',
    '{}',
    '{ a: 1 }',
    '{ let x; } { let x; }',
    'var x; var x;',
    '"\\u{FFFF}"',
    'x = 1 // comment',
    '/* a */ x /* b */ = /* c */ 1',
    'x\n/* multi\nline */\n++y',
    'x = 1;;',
    '.5.toString()',
    "'\\c'",
    '1.e3',
    '1..e3',
    '0.e-5_0',
    'x = a ? b : c ? d : e',
    'x = a ? b = 1 : c = 2',
    'x = (a, b) ? c : d',
    'x = typeof typeof a',
    'x = void 0, delete a.b',
    'x = !-~+a',
    'x = a-- - --b',
    'x = a+++b',
    'x = a in b instanceof c',
    'for (x = (a in b);;) ;',
    'for (let [x] = [a in b];;) ;',
    'for (x in a, b) ;',
    'let\nx',
    'let\n[x] = y',
    'var {x, ...y} = z',
    'function f(a,) {}',
    '(function f() {})',
    '(function () {}) ()',
    '(function* () {})',
    '(async function () {})',
    '(async function* () {})',
    'x = {a: 1, ...b, c}',
    'x = [...a, ...b]',
    'f(...a, ...b,)',
    'a?.b.c?.d',
    'a?.b()',
    'a.b?.()',
    'a?.()',
    'class A { #b; m() { a?.#b; a?.b.#b; } }',
    'x = { get: 1, set: 2, async: 3, await: 4 }',
    'x = class { static async *[Symbol.iterator]() {} }',
    'x = class A { static #a = A; static { A.#a; } }',
    "o = { 'a'() {}, 1() {}, [b]() {}, get 'c'() {}, set 2(v) {} }",
    'a\u200cb',
    'a\u200db',
    'a?.5:1',
    '\\u0061bc',
    'a\\u{62}c',
    "'\\n\\t\\r\\b\\v\\f'",
    "'a\\\r\nb'",
    "'a\\\rb'",
    "'a\\\nb'",
    'tag`\\x`',
    'tag`\\u{110000}`',
    '`\\u0041`',
    'tag`\\01`',
    '`\\x41`',
    "'\\x41'",
    'tag`\\u{41}`',
    "'\\\u{1f600}'",
    `\`\${a}\\n\``,
    `\`\${a}\``,
    '`a\\\r\nb`',
    'const {a,} = b;',
    'class A { ; }',
    'class A { set #a(v) {} get #a() {} }',
    'class A { static get #a() {} static set #a(v) {} }',
    "import a from 'b' with {'type': 'json'};",
    '({__proto__: a, __proto__: b} = c);',
    'class A { m() { super.a; } }',
    'class A extends B { m() { super[a]; } }',
    '(a = function () {}) => 1',
    '(a = class {}) => 1',
    '(a = [,]) => 1',
    '(a = null) => 1',
    '({...(a)} = b);',
    '[a, ...b] = c;',
    '({a,});',
    '({a = 1} = b);',
    'async ({a = 1}) => a',
    '[{a = 1}] = b;',
    'for ({a = 1} of b);',
    '({a: {b = 1}} = c);',
    'f(...a, ...b)',
    'import(a, b)',
    'class A { async *m() {} }',
    'class A { static async *#m() {} }',
    'class A { static = 1; }',
    'class A { get; set; async; }',
    'class A { "constructor"() {} }',
    'class A { static static() {} }',
    'class A { accessor = 1; }',
    'class A { #a; static m() { return #a in A; } }',
    'class A { #a; m() { this?.#a; } }',
    '({m() { super.x; }})',
    'class A { static { var a; let b; } }',
    'class A { [await 1] = 1; }',
    'async function f() { class A { [await 1] = 1; } }',
    'function* g() { yield\n1; }',
    'function* g() { yield* a; }',
    'function* g() { yield a, b; }',
    'x = { get a() {}, set a(v) {} }',
    'x = { async *a() {} }',
    'x = { a() {}, b: 1, [c]: 2, ...d, e }',
    'x = { "a": 1, 1: 2, 1n: 3, [a]: 4 }',
    'x = {async: 1, get: 2, set: 3}',
    'x = {if: 1, class: 2}',
    'x = {eval}',
    'x = {arguments}',
    'a += b -= c',
    'a **= b',
    'a ??= b',
    'a &&= b',
    'a >>>= b',
    '((a)) = 1',
    '[(a.b)] = 1',
    '[...(a)] = 1',
    '(-a) ** b',
    'a in b',
    'for (a in b);',
    'for (a of b);',
    'for (let a in b);',
    'for (let [a] of b);',
    'for (async of => 1;;);',
    'for ((async) of b);',
    'async function f() { for await (async of b); }',
    'for ((a) in b);',
    'for (a.b in c);',
    'for (const a = 1;;);',
    'for (let a, b;;);',
    'for (;;) {}',
    'for (; a; ) {}',
    'for (a in b, c);',
    'for (a ? b in c : d;;);',
    'for ((a in b);;);',
    'for (() => { a in b };;);',
    'for (function () { a in b };;);',
    'for ([a in b];;);',
    'for (a = (b in c);;);',
    `for (\`\${a in b}\`;;);`,
    'for (a[b in c];;);',
    'for (a(b in c);;);',
    'delete a.b',
    'a\n++\nb',
    'a++\nb',
    'throw a',
    'var a\n= 1',
    'let \n[a] = b',
    'let\na',
    'a\n(b)',
    'a\n`b`',
    'x = function* () { yield; }',
    'x = async function () { await a; }',
    'x = async () => { await a; }',
    'x = async a => a',
    'x = async\na => a',
    'x = () => {}\n(a)',
    'x = (a, b,) => 1',
    'x = ([a], {b}) => 1',
    'x = ([a] = []) => 1',
    'x = ({a} = {}) => 1',
    'x = (a) => { "use strict"; }',
    'x = function () { "a"; "use strict"; }',
    '0B1',
    '0O1',
    '0X1',
    '1e10',
    '1E+10',
    '1e-10',
    '5.e1',
    '1_000',
    '0x1_F',
    '0x1n',
    '0n',
    "'\\uD83D\\uDE00'",
    `\`\${\`\${a}\`}\``,
    `\`\${a}\${b}\``,
    `\`a\${b}c\${d}e\``,
    `tag\`a\${b}c\``,
    'a.b`c`',
    'new a`b`',
    'a`b`.c',
    'a`b``c`',
    '/(?<a>.)\\k<a>/',
    '/a/v',
    '/[a&&b]/v',
    '/\\p{L}/u',
    '/a/d',
    '/(?i:a)/',
    '/a/.test(b)',
    'a / b / c',
    'a /= b',
    '/=/',
    '/=a/g',
    'a = /=/',
    '(/a/)',
    '[a, b] = [b, a]',
    '[, a] = b',
    '[a = 1] = b',
    '[[a]] = b',
    '[{a}] = b',
    '[...[a]] = b',
    '[...{a}] = b',
    '({a: [b]} = c)',
    '({...a} = b)',
    '({...a.b} = c)',
    '({a: b = 1} = c)',
    '({[a]: b} = c)',
    '({"a": b} = c)',
    '({1: b} = c)',
    '[a.b] = c',
    '[a[b]] = c',
    'export default a',
    'export default (a)',
    'export default function* () {}',
    'export default async () => 1',
    'export {a as default}; const a = 1;',
    'export * as "a b" from "x";',
    'export * from "x";',
    'export {a as "b c"}; const a = 1;',
    'export {"a" as b} from "x";',
    'export {"a"} from "x";',
    'export {a};',
    'export {undefined};',
    'export {a as b} from "x"',
    'export var a = 1;',
    'export let [a, {b}] = c;',
    'export function f() {}',
    'export class A {}',
    'export function* g() {}',
    'export let a',
    'export {a,} from "x"',
    'export {} from "x"',
    'export {}',
    'export * as default from "x";',
    'import a from "x"',
    'import a, {b} from "x"',
    'import a, * as b from "x"',
    'import {a as b, c} from "x"',
    'import {"a b" as c} from "x"',
    'import {a,} from "x"',
    'import {} from "x"',
    'import "x"',
    'import * as a from "x"',
    'import {default as a} from "x"',
    'import {if as a} from "x"',
    'import {a} from "x" with {}',
    'import {a} from "x" with {type: "json",}',
    'export {a} from "x" with {type: "json"}',
    'export * from "x" with {type: "json"}',
    'import("x", {with: {type: "json"}})',
    'import {a} from "x"; let a;',
    'import {a, a} from "x"',
    'import a, {a} from "x"',
    'await 1;',
    'await\n1;',
    'async function f() { async () => await 1; }',
    'var undefined;',
    'var NaN;',
    'var async;',
    'var of;',
    'var get;',
    'var a\\u0062;',
    'var \\u0061;',
    'var \\u{61};',
    'var a\u01c5;',
    'var \u2118;',
    'var \u309b;',
    'var \u{10000};',
    'var a\u{10000};',
    'var $a_;',
    'var _;',
    'a.if',
    'a.class',
    'a?.if',
    'class A { #b; m() { a.#b; } }',
    'class A { #b; m() { a?.#b; } }',
    'class A { #b; m() { class B { n() { a.#b; } } } }',
    'class A { #b; m() { this.#b(); } }',
    'class A { #b; m() { this.#b = 1; } }',
    'class A { #b = 1; static #c = 2; static m() { return A.#c; } }',
    'class A { static async #b() {} }',
    'class A { static *#b() {} }',
    'class A extends B.C {}',
    'class A extends B() {}',
    'class A extends (class {}) {}',
    'class A extends null {}',
    'class A { "use strict"; }',
    'class A { static {} static {} }',
    'class A { static { super.x; } }',
    'class A { x = super.x; }',
    'class A { x = function () { arguments; }; }',
    'class A { [arguments] = 1; }',
    'function f() { class A { [arguments] = 1; } }',
    'class A { x = this; }',
    'class A { "a" = 1; 1 = 2; [a] = 3; }',
    'class A { a\n= 1 }',
    'class A { a\nb }',
    'class A { static\na() {} }',
    'class A { *\na() {} }',
    'class A { a = 1; b = 2 }',
    'class A { a() {}; b() {}; }',
    'class A { [a]; [b] = 1; }',
    'class A { static a; static [b]; static #c; }',
    'new A',
    'new A()',
    'new A.b()',
    'new (A())()',
    'new A()()',
    'new new A()()',
    'new (A?.b)()',
    'new A()?.b',
    'new import.meta',
    'a?.[b]',
    'a?.b.c',
    'a?.(b)?.c',
    'a?.b?.c',
    'arguments',
    'x => arguments',
    'x = 0.8',
    'x = 1_0.0_1',
    'x = 1e1_0',
    'x = 0.0_1e1',
    'a --> b',
    '#!hashbang',
    '// line\n',
    '/**/a',
    'a\u2028b',
    'a\u2029b',
    '~a',
    '!a',
    '+a',
    '-a',
    'void a',
    'typeof a',
    'a ? b : c',
    'a ? b : c ? d : e',
    'a ? (b, c) : d',
    'a ? b = 1 : c = 2',
    'a ? b : (c, d)',
    'a ?.5 : 1',
    'a ? .5 : 1',
    'a, b',
    '(a, b, c)',
    'a = (b, c)',
    'a(b, c,)',
    '[a, b,]',
    '[,]',
    '[,,]',
    '[a,,b]',
    '{a}',
    '{a;}',
    '{a; b}',
    ';',
    ';;',
    'if (a) ; else ;',
    'if (a) b; else c;',
    'if (a) {} else if (b) {} else {}',
    'while (a);',
    'do ; while (a)',
    'do ; while (a) b',
    'do a; while (b);',
    'do {} while (a) a',
    'try {} catch (e) {} finally {}',
    'try {} catch ({a, b}) {}',
    'try {} catch (e) { let e; }',
    'try {} catch (e) { var e; }',
    'try {} catch ([e]) { var e; }',
    'switch (a) {}',
    'switch (a) { case 1: let b; case 2: let b; }',
    'switch (a) { case 1: break; default: }',
    'switch (a) { case 1: { let b; } case 2: { let b; } }',
    'debugger;',
    'debugger\na',
    'throw a\nb',
    'label: for (;;) break label;',
    'label: for (;;) continue label;',
    'label: { break label; }',
    'label: while (a) { label2: { continue label; } }',
    'a: b: c: for (;;) { continue b; }',
    'a: { b: { break a; } }',
    'class A { #a; m(x, y) { #a in y in x; } }',
    'export default async function(){}',
    'export default async\nfunction f(){}',
    'async (...a) => 1',
    'async(...a, b)',
    'async(...a,)',
    'async (x = [...a, b]) => 1',
    'async (x = f(...a, b)) => 1',
    'async (a, ...b) => 1',
    'async (...a, b)',
    '[...a, b]',
    'f(...a, b)',
    'x = async (...a) => [...a, 1]',
    'let\nfoo',
    'let [a] = b;',
    'let {a} = b;',
    'for (let[a] in b);',
    'var Object = 1;',
    'function f() { function a() {} function a() {} }',
    '{ function a() {} function a() {} }',
    'var a; function a() {}',
    'let a; { var a; }',
    'function f() { let a; var a; }',
    'function f(a) { let a; }',
    'function f() { var a; let a; }',
    '{ let a; var a; }',
    'for (var a;;) { let a; }',
    'for (let a;;) { var a; }',
    'for (let a of b) { var a; }',
    'try {} catch (a) { var a; }',
    'try {} catch ([a]) { var a; }',
    'try {} catch (a) { for (var a of b); }',
    'try {} catch (a) { for (var a in b); }',
    'var a; var a;',
    'function a() {} var a;',
    'function a() {} let a;',
    'class a {} var a;',
    'switch (a) { case 1: var b; case 2: let b; }',
    'var NaN = 1;',
    'var undefined = 1;',
    'function f() { return; }',
    'async function f() { await 1; }',
    'function f() { "use strict"; 1; }',
    'function f() { "use strict"; "use strict"; }',
    'if (a) l: b;',
    '{ using x = f(); }',
    'using x = f();',
    'async function f() { await using x = g(); }',
    'for (using x of y) {}',
    'for (using of y) {}',
    'switch (a) { case 1: { using x = f(); } }',
    'using [a] = b;',
    'using\nx = 1;',
    'for (using x = f();;) {}',
    'for (await using x of y) {}',
    'await using x = f();',
    'using x = f(), y = g();',
    'class C { static { using x = f(); } }',
    'using using = f();',
    'await using\nx = f();',
    'for (using \\u0061 of y) {}',
    'using x = f()\nusing y = g()',
    'for await (using x of y) {}',
    'for (using x = a, y = b; ;) {}',
    'using = 1;',
    'using(x);',
    'using.x = 1;',
    'using in x;',
    'using instanceof x;',
    'using\n[a] = b;',
    'using => 1;',
    'using: x();',
    'let using = 1;',
    'function using() {}',
    'for (using x of y) { using z = x; }',
    'for (using of = f();;) {}',
    'for (await using of of y) {}',
    'for (await using x = f();;) {}',
    'async function* g() { await using x = f(); yield x; }',
    'const f = async () => { await using x = g(); };',
    'using x = f(); using x = g();',
    'using x = f(); let x;',
    'var x; { using x = f(); }',
    'using x = x;',
    'using x = f(), x = g();',
    'using x = async () => { await using y = f(); };',
    'function f() { using x = g(); return x; }',
    '() => { using x = g(); }',
    'using /* c */ x = f();',
    'await /* c */ using /* d */ x = f();',
    'using // c\nx = f();',
    'await using // c\nx = f();',
    'try { using x = f(); } catch { using y = g(); } finally { using z = h(); }',
    'using async = f();',
    'using of = f();',
    'for (using [a] of b) {}',
    'for (using.x of y) {}',
    'for (using in y) {}',
    'for (using x of of) {}',
    'await using;',
    'await using in x;',
    'await using instanceof x;',
    'await using(x);',
    'await using.x;',
    'await using [x];',
    'using x = 1; export {x};',
    'export default using;',
    'import using from "x"; using y = using;',
    'using x\n= f();',
    'using\tx = f();',
    'using x = f();;'
];


const invalidSources = [
    [
        'a: { continue a; }',
        'Unsyntactic continue',
        5
    ],
    [
        'for (let x = 1 of y) ;',
        'for-of loop variable declaration may not have an initializer',
        5
    ],
    [
        'for (var x = 1 in y) ;',
        'for-in loop variable declaration may not have an initializer',
        5
    ],
    [
        'for (let in x) ;',
        "Unexpected keyword 'in'",
        9
    ],
    [
        'for (x in y; ;) ;',
        "Unexpected token ';'",
        11
    ],
    [
        '(a, ...b, c) => a',
        'Comma is not permitted after the rest element',
        8
    ],
    [
        '({a = 1})',
        'Shorthand property assignments are valid only in destructuring patterns',
        4
    ],
    [
        '({a = 1}, {b = 2} = c)',
        'Shorthand property assignments are valid only in destructuring patterns',
        4
    ],
    [
        'f({a = 1})',
        'Shorthand property assignments are valid only in destructuring patterns',
        5
    ],
    [
        '({a}) = 1',
        'Invalid destructuring assignment target',
        1
    ],
    [
        '([a]) = 1',
        'Invalid destructuring assignment target',
        1
    ],
    [
        '[(a = 1)] = 1',
        'Invalid destructuring assignment target',
        2
    ],
    [
        '[...a, b] = c',
        'Invalid rest element',
        4
    ],
    [
        '[...a = 1] = c',
        'Invalid rest element',
        4
    ],
    [
        '({...a, b} = c)',
        'Invalid rest element',
        5
    ],
    [
        '({...{a}} = c)',
        'Invalid rest element',
        5
    ],
    [
        'a?.b = 1',
        'Optional chaining cannot appear in left-hand side',
        0
    ],
    [
        'a?.b++',
        'Optional chaining cannot appear in left-hand side',
        0
    ],
    [
        'new a?.b()',
        'Optional chaining cannot appear in the callee of new expressions',
        5
    ],
    [
        'a?.b\\`x\\`',
        'Expected Unicode escape sequence \\uXXXX',
        4
    ],
    [
        'f() = 1',
        'Invalid destructuring assignment target',
        0
    ],
    [
        'f() += 1',
        'Invalid left-hand side in assignment',
        0
    ],
    [
        '++f()',
        'Invalid left-hand side in assignment',
        2
    ],
    [
        'a ?? b || c',
        'Logical expressions and coalesce expressions cannot be mixed. Wrap either by parentheses',
        0
    ],
    [
        'a || b ?? c',
        'Logical expressions and coalesce expressions cannot be mixed. Wrap either by parentheses',
        0
    ],
    [
        'a && b ?? c',
        'Logical expressions and coalesce expressions cannot be mixed. Wrap either by parentheses',
        0
    ],
    [
        '-a ** 2',
        'Unary operator used immediately before exponentiation expression',
        0
    ],
    [
        'typeof a ** 2',
        'Unary operator used immediately before exponentiation expression',
        0
    ],
    [
        'async function f() { await a ** 2 }',
        'Unary operator used immediately before exponentiation expression',
        21
    ],
    [
        '#x in y',
        "Private field '#x' must be declared in an enclosing class",
        0
    ],
    [
        'class A { #x; m() { return #y in this; } }',
        "Private field '#y' must be declared in an enclosing class",
        27
    ],
    [
        'class A { m() { this.#x; } }',
        "Private field '#x' must be declared in an enclosing class",
        21
    ],
    [
        'class A { #x; #x; }',
        "Identifier '#x' has already been declared",
        14
    ],
    [
        'class A { get #x() {} get #x() {} }',
        "Identifier '#x' has already been declared",
        26
    ],
    [
        'class A { static get #x() {} set #x(v) {} }',
        "Identifier '#x' has already been declared",
        33
    ],
    [
        'class A { #constructor() {} }',
        "Classes can't have an element named '#constructor'",
        10
    ],
    [
        'class A { constructor() {} constructor() {} }',
        'Duplicate constructor in the same class',
        27
    ],
    [
        'class A { get constructor() {} }',
        "Constructor can't be a special method",
        14
    ],
    [
        'class A { async constructor() {} }',
        "Constructor can't be a special method",
        16
    ],
    [
        'class A { *constructor() {} }',
        "Constructor can't be a special method",
        11
    ],
    [
        'class A { constructor = 1 }',
        "Classes can't have a field named 'constructor'",
        10
    ],
    [
        "class A { 'constructor' = 1 }",
        "Classes can't have a field named 'constructor'",
        10
    ],
    [
        'class A { static prototype() {} }',
        'Classes may not have a static property named prototype',
        17
    ],
    [
        'class A { static prototype = 1 }',
        "Classes can't have a field named 'prototype'",
        17
    ],
    [
        'class A { static { await; } }',
        'Cannot use await in class static initialization block',
        19
    ],
    [
        'class A { static { return; } }',
        "'return' outside of function",
        19
    ],
    [
        'class A { x = arguments; }',
        "Cannot use 'arguments' in class field initializer",
        14
    ],
    [
        'class A { a = 1 b = 2 }',
        "Unexpected token 'b'",
        16
    ],
    [
        'class A { constructor() { super(); } }',
        "'super' keyword outside a method",
        26
    ],
    [
        'class A extends B { m() { super(); } }',
        "'super' keyword outside a method",
        26
    ],
    [
        'function f() { super.x; }',
        "'super' keyword outside a method",
        15
    ],
    [
        '({ f: function () { super.x; } })',
        "'super' keyword outside a method",
        20
    ],
    [
        'class extends B {}',
        "Unexpected token 'extends'",
        6
    ],
    [
        'class let {}',
        "The keyword 'let' is reserved",
        6
    ],
    [
        'class A { m() { let static = 1; } }',
        "The keyword 'static' is reserved",
        20
    ],
    [
        'new.target',
        "'new.target' can only be used in functions and class static block",
        0
    ],
    [
        'import.metal',
        "The only valid meta property for import is 'import.meta'",
        7
    ],
    [
        'new.targets',
        "The only valid meta property for new is 'new.target'",
        4
    ],
    [
        'import()',
        "Unexpected token ')'",
        7
    ],
    [
        'new import(x)',
        "Unexpected token '('",
        10
    ],
    [
        "import {'d e'} from 'z'",
        "Unexpected token '}'",
        13
    ],
    [
        "import {default} from 'z'",
        "Unexpected keyword 'default'",
        8
    ],
    [
        "import x from 'y' with {type: 'json', type: 'css'}",
        "Duplicate attribute key 'type'",
        38
    ],
    [
        "import {eval} from 'x'",
        "Binding 'eval' in strict mode",
        8
    ],
    [
        "import {a as arguments} from 'x'",
        "Binding 'arguments' in strict mode",
        13
    ],
    [
        "export {'a' as b}",
        'A string literal cannot be used as an exported binding without `from`',
        8
    ],
    [
        'export {default}',
        "Unexpected keyword 'default'",
        8
    ],
    [
        'export {if}',
        "Unexpected keyword 'if'",
        8
    ],
    [
        'export let a; export let a;',
        "Duplicate export 'a'",
        25
    ],
    [
        'export {a, a}; let a;',
        "Duplicate export 'a'",
        11
    ],
    [
        'export default 1; export default 2;',
        "Duplicate export 'default'",
        25
    ],
    [
        'export {a as default}; export default 1; let a;',
        "Duplicate export 'default'",
        30
    ],
    [
        'export async x => x',
        'Unexpected end of input',
        7
    ],
    [
        'export function () {}',
        "Unexpected token '('",
        16
    ],
    [
        'export class {}',
        "Unexpected token '{'",
        13
    ],
    [
        "if (a) { import x from 'y' }",
        "'import' and 'export' may only appear at the top level",
        9
    ],
    [
        'function f() { export default 1 }',
        "'import' and 'export' may only appear at the top level",
        15
    ],
    [
        '"use strict"; 010',
        'Octal literal in strict mode',
        14
    ],
    [
        '010',
        'Octal literal in strict mode',
        0
    ],
    [
        '08',
        'Octal literal in strict mode',
        0
    ],
    [
        '1__0',
        'Invalid numeric separator',
        2
    ],
    [
        '1_',
        'Invalid numeric separator',
        1
    ],
    [
        '0x_1',
        'Invalid numeric separator',
        2
    ],
    [
        '1.5n',
        'Identifier directly after number',
        3
    ],
    [
        '1e3n',
        'Identifier directly after number',
        3
    ],
    [
        '1e',
        'Invalid number',
        0
    ],
    [
        '1e+',
        'Invalid number',
        0
    ],
    [
        '1in x',
        'Identifier directly after number',
        1
    ],
    [
        '3in[]',
        'Identifier directly after number',
        1
    ],
    [
        "'\\01'",
        'Octal escape sequences are not allowed in strict mode',
        1
    ],
    [
        "'\\8'",
        '\\8 and \\9 are not allowed in strict mode',
        1
    ],
    [
        "'\\x4'",
        'Invalid hexadecimal escape sequence',
        1
    ],
    [
        "'\\u{110000}'",
        'Invalid Unicode escape sequence',
        1
    ],
    [
        '\\`\\u{\\`',
        'Expected Unicode escape sequence \\uXXXX',
        0
    ],
    [
        'tag\\`\\u{\\`',
        'Expected Unicode escape sequence \\uXXXX',
        3
    ],
    [
        'tag\\`\\01\\`',
        'Expected Unicode escape sequence \\uXXXX',
        3
    ],
    [
        '\\`\\01\\`',
        'Expected Unicode escape sequence \\uXXXX',
        0
    ],
    [
        '\\`\\0\\`',
        'Expected Unicode escape sequence \\uXXXX',
        0
    ],
    [
        `\\\`a\\\${b}c\\\${d}e\\\``,
        'Expected Unicode escape sequence \\uXXXX',
        0
    ],
    [
        `\\\`a\\\${\\\`b\\\${c}\\\`}\\\``,
        'Expected Unicode escape sequence \\uXXXX',
        0
    ],
    [
        `\\\`\\\${{a: 1}}\\\``,
        'Expected Unicode escape sequence \\uXXXX',
        0
    ],
    [
        '\\`\\r\n\\`',
        'Expected Unicode escape sequence \\uXXXX',
        0
    ],
    [
        'x = /(/',
        'Invalid regular expression: /(/: Unterminated group',
        4
    ],
    [
        'x = /a/gg',
        "Invalid regular expression: /a/gg: Invalid flags supplied to RegExp constructor 'gg'",
        4
    ],
    [
        'x = /a/z',
        "Invalid regular expression: /a/z: Invalid flags supplied to RegExp constructor 'z'",
        4
    ],
    [
        'var \\u{1F600} = 1',
        'Invalid Unicode escape',
        4
    ],
    [
        'x\n#!/usr/bin/env node',
        "Unexpected character '#'",
        2
    ],
    [
        'with (a) {}',
        "'with' in strict mode",
        0
    ],
    [
        'delete x',
        'Deleting local variable in strict mode',
        0
    ],
    [
        'delete (x)',
        'Deleting local variable in strict mode',
        0
    ],
    [
        'delete this.#x',
        "Private field '#x' must be declared in an enclosing class",
        12
    ],
    [
        'class A { #x; m() { delete this.#x; } }',
        'Private fields can not be deleted',
        20
    ],
    [
        'eval = 1',
        "Binding 'eval' in strict mode",
        0
    ],
    [
        'arguments = 1',
        "Binding 'arguments' in strict mode",
        0
    ],
    [
        'var eval = 1',
        "Binding 'eval' in strict mode",
        4
    ],
    [
        'function eval() {}',
        "Binding 'eval' in strict mode",
        9
    ],
    [
        'function f(eval) {}',
        "Binding 'eval' in strict mode",
        11
    ],
    [
        'function f(a, a) {}',
        'Argument name clash',
        14
    ],
    [
        'function f(a, [a]) {}',
        'Argument name clash',
        15
    ],
    [
        '(a, a) => 1',
        'Argument name clash',
        4
    ],
    [
        "function f(a = 1) { 'use strict'; }",
        "Illegal 'use strict' directive in function with non-simple parameter list",
        20
    ],
    [
        "function f() { 'use strict'; 010 }",
        'Octal literal in strict mode',
        29
    ],
    [
        "'use strict'; with (a) {}",
        "'with' in strict mode",
        14
    ],
    [
        'let let = 1',
        "The keyword 'let' is reserved",
        4
    ],
    [
        'var let = 1',
        "The keyword 'let' is reserved",
        4
    ],
    [
        'let [let] = 1',
        "The keyword 'let' is reserved",
        5
    ],
    [
        'const a;',
        'Missing initializer in declaration',
        7
    ],
    [
        'let [a];',
        'Missing initializer in declaration',
        7
    ],
    [
        'var {a};',
        'Missing initializer in declaration',
        7
    ],
    [
        'for (const a;;) ;',
        'Missing initializer in declaration',
        12
    ],
    [
        'for (let [a];;) ;',
        'Missing initializer in declaration',
        12
    ],
    [
        'yield = 1',
        "The keyword 'yield' is reserved",
        0
    ],
    [
        'function* g() { var yield; }',
        "The keyword 'yield' is reserved",
        20
    ],
    [
        'function* g() { (yield) => 1 }',
        'Invalid destructuring assignment target',
        17
    ],
    [
        'function* g() { yield ? 1 : 2 }',
        "Unexpected token '?'",
        22
    ],
    [
        'function* g() { x = yield in y }',
        "Unexpected token 'in'",
        26
    ],
    [
        'async function f() { var await; }',
        "Cannot use 'await' as identifier inside an async function",
        25
    ],
    [
        'function f() { await x; }',
        "Cannot use 'await' as identifier inside an async function",
        15
    ],
    [
        'await',
        'Unexpected end of input',
        5
    ],
    [
        'async (await) => 1',
        "Unexpected token ')'",
        12
    ],
    [
        'async (x = await 1) => 1',
        'Await expression cannot be a default value',
        11
    ],
    [
        'function* g() { (x = yield) => 1 }',
        'Yield expression cannot be a default value',
        21
    ],
    [
        '({get a(x) {}})',
        'Getter must not have any formal parameters',
        7
    ],
    [
        '({set a() {}})',
        'Setter must have exactly one formal parameter',
        7
    ],
    [
        '({set a(...x) {}})',
        'Setter must have exactly one formal parameter',
        7
    ],
    [
        '({async\na() {}})',
        "Unexpected token 'a'",
        8
    ],
    [
        '({__proto__: 1, __proto__: 2})',
        'Redefinition of __proto__ property',
        16
    ],
    [
        "({__proto__: 1, '__proto__': 2})",
        'Redefinition of __proto__ property',
        16
    ],
    [
        '({__proto__: 1, __proto__: 2} = x)',
        'Invalid destructuring assignment target',
        13
    ],
    [
        '({if})',
        "Unexpected keyword 'if'",
        2
    ],
    [
        '({a() {}} = b)',
        "Object pattern can't contain getter, setter, or method",
        2
    ],
    [
        '({get a() {}} = b)',
        "Object pattern can't contain getter, setter, or method",
        6
    ],
    [
        '[a, ...b,] = c',
        'Invalid rest element',
        7
    ],
    [
        '(a, b,)',
        'Unexpected end of input',
        5
    ],
    [
        '()',
        'Unexpected end of input',
        1
    ],
    [
        '(...a)',
        'Unexpected end of input',
        1
    ],
    [
        '(a, b) \n=> 1',
        "Unexpected token '=>'",
        8
    ],
    [
        'a \n=> 1',
        "Unexpected token '=>'",
        3
    ],
    [
        'async a \n=> 1',
        "Unexpected token '=>'",
        9
    ],
    [
        'async (a) \n=> 1',
        "Unexpected token '=>'",
        11
    ],
    [
        '() => {}(1)',
        "Unexpected token '('",
        8
    ],
    [
        'x = () => {} ? 1 : 2',
        "Unexpected token '?'",
        13
    ],
    [
        'new f.g\\`x\\`',
        'Expected Unicode escape sequence \\uXXXX',
        7
    ],
    [
        'new f?.()',
        'Optional chaining cannot appear in the callee of new expressions',
        5
    ],
    [
        'switch (a) { default: default: }',
        'Multiple default clauses',
        22
    ],
    [
        'switch (a) { foo }',
        "Unexpected token 'foo'",
        13
    ],
    [
        'try {}',
        'Missing catch or finally clause',
        0
    ],
    [
        'throw\nx',
        'Illegal newline after throw',
        5
    ],
    [
        'return x',
        "'return' outside of function",
        0
    ],
    [
        'break',
        'Unsyntactic break',
        0
    ],
    [
        'continue',
        'Unsyntactic continue',
        0
    ],
    [
        'while (1) { function f() { break; } }',
        'Unsyntactic break',
        27
    ],
    [
        'if (a) function f() {}',
        'Function declarations are not allowed in a single-statement context',
        7
    ],
    [
        'if (a) let x = 1;',
        'Lexical declaration cannot appear in a single-statement context',
        7
    ],
    [
        'if (a) const x = 1;',
        'Lexical declaration cannot appear in a single-statement context',
        7
    ],
    [
        'if (a) class A {}',
        "Unexpected token 'class'",
        7
    ],
    [
        'while (1) let\nx',
        'Lexical declaration cannot appear in a single-statement context',
        10
    ],
    [
        'label: function f() {}',
        'Function declarations are not allowed in a single-statement context',
        7
    ],
    [
        'a: a: ;',
        "Label 'a' is already declared",
        3
    ],
    [
        "'unterminated",
        'Unterminated string constant',
        0
    ],
    [
        '"also\nunterminated"',
        'Unterminated string constant',
        0
    ],
    [
        '/* unterminated',
        'Unterminated comment',
        0
    ],
    [
        '@',
        "Unexpected token '@'",
        0
    ],
    [
        '#',
        "Unexpected character '#'",
        0
    ],
    [
        'a #b',
        "Unexpected token '#b'",
        2
    ],
    [
        'x = 1 0',
        "Unexpected token '0'",
        6
    ],
    [
        'x = .',
        "Unexpected token '.'",
        4
    ],
    [
        "'\\u{}'",
        'Invalid Unicode escape sequence',
        1
    ],
    [
        "'\\u{zz}'",
        'Invalid Unicode escape sequence',
        1
    ],
    [
        "'\\u12'",
        'Invalid Unicode escape sequence',
        1
    ],
    [
        "'\\x'",
        'Invalid hexadecimal escape sequence',
        1
    ],
    [
        'ab\\u00',
        'Invalid Unicode escape sequence',
        2
    ],
    [
        '1.toString()',
        'Identifier directly after number',
        2
    ],
    [
        '0_1',
        'Numeric separator is not allowed after a leading zero',
        0
    ],
    [
        '08.5',
        'Octal literal in strict mode',
        0
    ],
    [
        '09e1',
        'Octal literal in strict mode',
        0
    ],
    [
        '0b2',
        'Invalid number',
        0
    ],
    [
        '0o9',
        'Invalid number',
        0
    ],
    [
        '0xg',
        'Invalid number',
        0
    ],
    [
        'for (x = a in b;;) ;',
        'Invalid left-hand side in assignment',
        5
    ],
    [
        'for (const x = () => a in b;;) ;',
        'for-in loop variable declaration may not have an initializer',
        5
    ],
    [
        'for (x of a, b) ;',
        "Unexpected token ','",
        11
    ],
    [
        'for (async of x) ;',
        "Unexpected token 'x'",
        14
    ],
    [
        'for (let.x of y) ;',
        "Unexpected token '.'",
        8
    ],
    [
        'for (let of x) ;',
        "Unexpected token 'x'",
        12
    ],
    [
        'var [x, ...y,] = z',
        'Comma is not permitted after the rest element',
        12
    ],
    [
        'var {x, ...{y}} = z',
        "Unexpected token '{'",
        11
    ],
    [
        'var {...x,} = z',
        'Comma is not permitted after the rest element',
        9
    ],
    [
        'function f(...a,) {}',
        'Comma is not permitted after the rest element',
        15
    ],
    [
        'function f(...a = 1) {}',
        "Unexpected token '='",
        16
    ],
    [
        'function f(,) {}',
        "Unexpected token ','",
        11
    ],
    [
        '(function* yield() {})',
        "Unexpected token 'yield'",
        11
    ],
    [
        '(async function await() {})',
        "Unexpected token 'await'",
        16
    ],
    [
        'function* yield() {}',
        "The keyword 'yield' is reserved",
        10
    ],
    [
        'async function await() {}',
        "Cannot use 'await' as identifier inside an async function",
        15
    ],
    [
        'f(,)',
        "Unexpected token ','",
        2
    ],
    [
        'f(a,,)',
        "Unexpected token ','",
        4
    ],
    [
        'a?.#b',
        "Private field '#b' must be declared in an enclosing class",
        3
    ],
    [
        'x = a\\`b\\`\\`c\\`',
        'Expected Unicode escape sequence \\uXXXX',
        5
    ],
    [
        `x = \\\`\\\${a}\\\`\\\`b\\\``,
        'Expected Unicode escape sequence \\uXXXX',
        4
    ],
    [
        '\\`\\`',
        'Expected Unicode escape sequence \\uXXXX',
        0
    ],
    [
        `\\\`\\\${a}\\\``,
        'Expected Unicode escape sequence \\uXXXX',
        0
    ],
    [
        `\\\`\\\${}\\\``,
        'Expected Unicode escape sequence \\uXXXX',
        0
    ],
    [
        'x = { await }',
        "Cannot use 'await' as identifier inside an async function",
        6
    ],
    [
        'x = { yield }',
        "The keyword 'yield' is reserved",
        6
    ],
    [
        'a @ b',
        "Unexpected token '@'",
        2
    ],
    [
        'a\\u0020',
        'Invalid Unicode escape',
        1
    ],
    [
        '\\u{12',
        'Invalid Unicode escape sequence',
        0
    ],
    [
        "'\\",
        'Unterminated escape sequence',
        1
    ],
    [
        '`\\01`',
        'Bad escape sequence in untagged template literal',
        1
    ],
    [
        '`abc',
        'Unterminated template',
        0
    ],
    [
        '/a\\\n/',
        'Unterminated regular expression',
        0
    ],
    [
        '/[\n]/',
        'Unterminated regular expression',
        0
    ],
    [
        '/abc',
        'Unterminated regular expression',
        0
    ],
    [
        '/a/\\u0067',
        "Unexpected token '\\u0067'",
        3
    ],
    [
        "import x fro 'y'",
        "Unexpected token 'fro'",
        9
    ],
    [
        "export * fro 'y'",
        "Unexpected token 'fro'",
        9
    ],
    [
        "import * a from 'x'",
        "Unexpected token 'a'",
        9
    ],
    [
        'if (x) async function f() {}',
        "Unexpected token 'async'",
        7
    ],
    [
        '{ a;',
        'Unexpected end of input',
        4
    ],
    [
        'for(;;) { break 1; }',
        "Unexpected token '1'",
        16
    ],
    [
        'async function f() { for await (;;); }',
        "Unexpected token ';'",
        32
    ],
    [
        'async function f() { for await (var a;;); }',
        "Unexpected token ';'",
        37
    ],
    [
        'async function f() { for await (a;;); }',
        "Unexpected token ';'",
        33
    ],
    [
        'async function f() { for await (a in b); }',
        "Unexpected token 'in'",
        34
    ],
    [
        'switch (a) { case 1: b',
        'Unexpected end of input',
        22
    ],
    [
        'const {[a]} = b;',
        "Unexpected token '}'",
        10
    ],
    [
        'const {"a"} = b;',
        "Unexpected token '}'",
        10
    ],
    [
        'class A { get #a() {} static set #a(v) {} }',
        "Identifier '#a' has already been declared",
        33
    ],
    [
        'class A { static { a',
        'Unexpected end of input',
        20
    ],
    [
        '({%: 1})',
        "Unexpected token '%'",
        2
    ],
    [
        "export {a as '\\uD800'}; const a = 1;",
        'An export name cannot include a lone surrogate',
        13
    ],
    [
        'import a from b;',
        "Unexpected token 'b'",
        14
    ],
    [
        "import a from 'b' with {type: 'json', type: 'json'};",
        "Duplicate attribute key 'type'",
        38
    ],
    [
        "import a from 'b' with {type: json};",
        "Unexpected token 'json'",
        30
    ],
    [
        'class A { #a; m() { #a + 1; } }',
        "Unexpected token '+'",
        23
    ],
    [
        'class A { #a; m() { #a; } }',
        "Unexpected token ';'",
        22
    ],
    [
        'a?.b`c`',
        'Optional chaining cannot appear in the tag of tagged template expressions',
        4
    ],
    [
        `\`\${a b}\``,
        "Unexpected token 'b'",
        5
    ],
    [
        'class A { m() { super; } }',
        "Unexpected token ';'",
        21
    ],
    [
        'async (a = await 1) => 1',
        'Await expression cannot be a default value',
        11
    ],
    [
        'function* g() { (a = yield) => 1; }',
        'Yield expression cannot be a default value',
        21
    ],
    [
        'const [(a)] = b;',
        "Unexpected token '('",
        7
    ],
    [
        'const [a.b] = c;',
        "Unexpected token '.'",
        8
    ],
    [
        '({...a, b} = c);',
        'Invalid rest element',
        5
    ],
    [
        '({...[a]} = b);',
        'Invalid rest element',
        5
    ],
    [
        '[...a, b] = c;',
        'Invalid rest element',
        4
    ],
    [
        '[...a,] = c;',
        'Invalid rest element',
        4
    ],
    [
        'f({__proto__: 1, __proto__: 2});',
        'Redefinition of __proto__ property',
        17
    ],
    [
        '({__proto__: 1, __proto__: 2}).a;',
        'Redefinition of __proto__ property',
        16
    ],
    [
        'x = {__proto__: 1, __proto__: 2};',
        'Redefinition of __proto__ property',
        19
    ],
    [
        `\`\${{a = 1}}\``,
        'Shorthand property assignments are valid only in destructuring patterns',
        6
    ],
    [
        'f({a = 1});',
        'Shorthand property assignments are valid only in destructuring patterns',
        5
    ],
    [
        '({+});',
        "Unexpected token '+'",
        2
    ],
    [
        '({1});',
        "Unexpected token '}'",
        3
    ],
    [
        'function f() { new.foo; }',
        "The only valid meta property for new is 'new.target'",
        19
    ],
    [
        'import.foo',
        "The only valid meta property for import is 'import.meta'",
        7
    ],
    [
        'import(a, b, c)',
        "Unexpected token 'c'",
        13
    ],
    [
        'import(...a)',
        "Unexpected token '...'",
        7
    ],
    [
        'class A { static prototype = 1; }',
        "Classes can't have a field named 'prototype'",
        17
    ],
    [
        'class A { constructor = 1; }',
        "Classes can't have a field named 'constructor'",
        10
    ],
    [
        'class A { #constructor; }',
        "Classes can't have an element named '#constructor'",
        10
    ],
    [
        'class A { m() { return #b in this; } }',
        "Private field '#b' must be declared in an enclosing class",
        23
    ],
    [
        'class A { #a; m() { delete this.#a; } }',
        'Private fields can not be deleted',
        20
    ],
    [
        '({m: function () { super.x; }})',
        "'super' keyword outside a method",
        19
    ],
    [
        'class A { static { arguments; } }',
        "Cannot use 'arguments' in class field initializer",
        19
    ],
    [
        'yield',
        "The keyword 'yield' is reserved",
        0
    ],
    [
        'function* g() { function yield() {} }',
        "The keyword 'yield' is reserved",
        25
    ],
    [
        'async () => await',
        'Unexpected end of input',
        17
    ],
    [
        'async function f() { await; }',
        "Unexpected token ';'",
        26
    ],
    [
        'async function f() { (await) => 1; }',
        "Unexpected token ')'",
        27
    ],
    [
        'function f(a = await 1) {}',
        "Cannot use 'await' as identifier inside an async function",
        15
    ],
    [
        'if (a) label: function f() {}',
        'Function declarations are not allowed in a single-statement context',
        14
    ],
    [
        'while (a) function f() {}',
        'Function declarations are not allowed in a single-statement context',
        10
    ],
    [
        'if (a) const b = 1;',
        'Lexical declaration cannot appear in a single-statement context',
        7
    ],
    [
        'if (a) let b = 1;',
        'Lexical declaration cannot appear in a single-statement context',
        7
    ],
    [
        'do function f() {} while (a)',
        'Function declarations are not allowed in a single-statement context',
        3
    ],
    [
        'a: { a: ; }',
        "Label 'a' is already declared",
        5
    ],
    [
        'break;',
        'Unsyntactic break',
        0
    ],
    [
        'continue;',
        'Unsyntactic continue',
        0
    ],
    [
        'while (a) { b: { continue b; } }',
        'Unsyntactic continue',
        17
    ],
    [
        'x = { get a(b) {} }',
        'Getter must not have any formal parameters',
        11
    ],
    [
        'x = { set a() {} }',
        'Setter must have exactly one formal parameter',
        11
    ],
    [
        'x = { set a(...b) {} }',
        'Setter must have exactly one formal parameter',
        11
    ],
    [
        'x = { set a(b, c) {} }',
        'Setter must have exactly one formal parameter',
        11
    ],
    [
        'x = { async get a() {} }',
        "Unexpected token 'a'",
        16
    ],
    [
        'x = { get *a() {} }',
        "Unexpected token '*'",
        10
    ],
    [
        'x = {async, get, set, static}',
        "The keyword 'static' is reserved",
        22
    ],
    [
        'x = {await}',
        "Cannot use 'await' as identifier inside an async function",
        5
    ],
    [
        'async function f() { x = {await}; }',
        "Cannot use 'await' as identifier inside an async function",
        26
    ],
    [
        'x = {yield}',
        "The keyword 'yield' is reserved",
        5
    ],
    [
        'function* g() { x = {yield}; }',
        "The keyword 'yield' is reserved",
        21
    ],
    [
        'x = {if}',
        "Unexpected keyword 'if'",
        5
    ],
    [
        '({eval} = a)',
        "Binding 'eval' in strict mode",
        2
    ],
    [
        '({arguments} = a)',
        "Binding 'arguments' in strict mode",
        2
    ],
    [
        '[eval] = a',
        "Binding 'eval' in strict mode",
        1
    ],
    [
        'arguments++',
        "Binding 'arguments' in strict mode",
        0
    ],
    [
        '++eval',
        "Binding 'eval' in strict mode",
        2
    ],
    [
        'class eval {}',
        "Binding 'eval' in strict mode",
        6
    ],
    [
        'let eval;',
        "Binding 'eval' in strict mode",
        4
    ],
    [
        'try {} catch (eval) {}',
        "Binding 'eval' in strict mode",
        14
    ],
    [
        '(eval) => 1',
        "Binding 'eval' in strict mode",
        1
    ],
    [
        'import eval from "x";',
        "Binding 'eval' in strict mode",
        7
    ],
    [
        '(a, b) = 1',
        'Invalid destructuring assignment target',
        1
    ],
    [
        '({(a)} = 1)',
        "Unexpected token '('",
        2
    ],
    [
        '1 = a',
        'Invalid destructuring assignment target',
        0
    ],
    [
        'a() = 1',
        'Invalid destructuring assignment target',
        0
    ],
    [
        'a++ = 1',
        'Invalid destructuring assignment target',
        0
    ],
    [
        'new a = 1',
        'Invalid destructuring assignment target',
        0
    ],
    [
        '++a?.b',
        'Optional chaining cannot appear in left-hand side',
        2
    ],
    [
        'for (a?.b of c);',
        'Optional chaining cannot appear in left-hand side',
        5
    ],
    [
        '[a?.b] = c',
        'Optional chaining cannot appear in left-hand side',
        1
    ],
    [
        'a + b = c',
        'Invalid destructuring assignment target',
        0
    ],
    [
        '-a ** b',
        'Unary operator used immediately before exponentiation expression',
        0
    ],
    [
        'typeof a ** b',
        'Unary operator used immediately before exponentiation expression',
        0
    ],
    [
        'for (let.a in b);',
        "Unexpected token '.'",
        8
    ],
    [
        'for (async of b);',
        "Unexpected token 'b'",
        14
    ],
    [
        'for (var a, b in c);',
        "Unexpected token 'in'",
        14
    ],
    [
        'for (let a = 1, b in c);',
        "Unexpected token 'in'",
        18
    ],
    [
        'for (a, b in c);',
        'Invalid left-hand side in assignment',
        5
    ],
    [
        'for (a = 1 of b);',
        'Invalid left-hand side in assignment',
        5
    ],
    [
        'for ([a] = 1 of b);',
        'Invalid left-hand side in assignment',
        5
    ],
    [
        'for ((a = 1) in b);',
        'Invalid left-hand side in assignment',
        6
    ],
    [
        'for (a() in b);',
        'Invalid left-hand side in assignment',
        5
    ],
    [
        'for (let in b);',
        "Unexpected keyword 'in'",
        9
    ],
    [
        'for (let of b);',
        "Unexpected token 'b'",
        12
    ],
    [
        'for (let.a of b);',
        "Unexpected token '.'",
        8
    ],
    [
        'for (const a;;);',
        'Missing initializer in declaration',
        12
    ],
    [
        'for (a of b, c);',
        "Unexpected token ','",
        11
    ],
    [
        'for (a = b in c;;);',
        'Invalid left-hand side in assignment',
        5
    ],
    [
        'for (let a = b in c;;);',
        'for-in loop variable declaration may not have an initializer',
        5
    ],
    [
        'for (a => b in c;;);',
        'Invalid left-hand side in assignment',
        5
    ],
    [
        'delete a',
        'Deleting local variable in strict mode',
        0
    ],
    [
        'delete (a)',
        'Deleting local variable in strict mode',
        0
    ],
    [
        'delete ((a))',
        'Deleting local variable in strict mode',
        0
    ],
    [
        'delete this.#a',
        "Private field '#a' must be declared in an enclosing class",
        12
    ],
    [
        'class A { #a; m() { delete (this.#a); } }',
        'Private fields can not be deleted',
        20
    ],
    [
        'class A { #a; m() { delete this?.#a; } }',
        'Private fields can not be deleted',
        20
    ],
    [
        'return',
        "'return' outside of function",
        0
    ],
    [
        'throw\na',
        'Illegal newline after throw',
        5
    ],
    [
        'x = async (a)\n=> a',
        "Unexpected token '=>'",
        14
    ],
    [
        'x = (a)\n=> a',
        "Unexpected token '=>'",
        8
    ],
    [
        'x = a\n=> a',
        "Unexpected token '=>'",
        6
    ],
    [
        'x = () => {}.a',
        "Unexpected token '.'",
        12
    ],
    [
        'x = () => {} + 1',
        "Unexpected token '+'",
        13
    ],
    [
        'x = (a, ...b,) => 1',
        'Comma is not permitted after the rest element',
        12
    ],
    [
        'x = (...a = 1) => 1',
        "Unexpected token '='",
        10
    ],
    [
        'x = (a.b) => 1',
        'Invalid destructuring assignment target',
        5
    ],
    [
        'x = (a = 1, a) => 1',
        'Argument name clash',
        12
    ],
    [
        'x = ({a, a}) => 1',
        'Argument name clash',
        9
    ],
    [
        'x = (a = 1) => { "use strict"; }',
        "Illegal 'use strict' directive in function with non-simple parameter list",
        17
    ],
    [
        'function f(a = 1) { "use strict"; }',
        "Illegal 'use strict' directive in function with non-simple parameter list",
        20
    ],
    [
        'function f({a}) { "use strict"; }',
        "Illegal 'use strict' directive in function with non-simple parameter list",
        18
    ],
    [
        'function f(...a) { "use strict"; }',
        "Illegal 'use strict' directive in function with non-simple parameter list",
        19
    ],
    [
        'function eval() { "use strict"; }',
        "Binding 'eval' in strict mode",
        9
    ],
    [
        'x = function () { "use strict"; 010; }',
        'Octal literal in strict mode',
        32
    ],
    [
        'x = function () { "\\01"; "use strict"; }',
        'Octal escape sequences are not allowed in strict mode',
        19
    ],
    [
        '1._0',
        'Identifier directly after number',
        2
    ],
    [
        '1e_1',
        'Invalid numeric separator',
        2
    ],
    [
        '0b',
        'Invalid number',
        0
    ],
    [
        '0x',
        'Invalid number',
        0
    ],
    [
        '0o',
        'Invalid number',
        0
    ],
    [
        '0o8',
        'Invalid number',
        0
    ],
    [
        '1e1n',
        'Identifier directly after number',
        3
    ],
    [
        '01n',
        'Octal literal in strict mode',
        0
    ],
    [
        '00',
        'Octal literal in strict mode',
        0
    ],
    [
        '09.5',
        'Octal literal in strict mode',
        0
    ],
    [
        '1a',
        'Identifier directly after number',
        1
    ],
    [
        '3in a',
        'Identifier directly after number',
        1
    ],
    [
        '0b1a',
        'Identifier directly after number',
        3
    ],
    [
        "'\\x1'",
        'Invalid hexadecimal escape sequence',
        1
    ],
    [
        "'\\00'",
        'Octal escape sequences are not allowed in strict mode',
        1
    ],
    [
        "'\\08'",
        'Octal escape sequences are not allowed in strict mode',
        1
    ],
    [
        "'\\1'",
        'Octal escape sequences are not allowed in strict mode',
        1
    ],
    [
        "'\\9'",
        '\\8 and \\9 are not allowed in strict mode',
        1
    ],
    [
        "'a\nb'",
        'Unterminated string constant',
        0
    ],
    [
        "'abc",
        'Unterminated string constant',
        0
    ],
    [
        '"abc',
        'Unterminated string constant',
        0
    ],
    [
        '/(?<a>.)(?<a>.)/',
        'Invalid regular expression: /(?<a>.)(?<a>.)/: Duplicate capture group name',
        0
    ],
    [
        '/a/gg',
        "Invalid regular expression: /a/gg: Invalid flags supplied to RegExp constructor 'gg'",
        0
    ],
    [
        '/a/z',
        "Invalid regular expression: /a/z: Invalid flags supplied to RegExp constructor 'z'",
        0
    ],
    [
        '/[/',
        'Unterminated regular expression',
        0
    ],
    [
        '/\\p{Foo}/u',
        'Invalid regular expression: /\\p{Foo}/u: Invalid property name',
        0
    ],
    [
        '/a{2,1}/',
        'Invalid regular expression: /a{2,1}/: numbers out of order in {} quantifier',
        0
    ],
    [
        '/a**/',
        'Invalid regular expression: /a**/: Nothing to repeat',
        0
    ],
    [
        'x = /a/\n/b/',
        'Unexpected end of input',
        11
    ],
    [
        '[...a = 1] = b',
        'Invalid rest element',
        4
    ],
    [
        '({...{a}} = b)',
        'Invalid rest element',
        5
    ],
    [
        '({a: 1} = b)',
        'Invalid destructuring assignment target',
        5
    ],
    [
        '({a: b()} = d)',
        'Invalid destructuring assignment target',
        5
    ],
    [
        '[a()] = b',
        'Invalid destructuring assignment target',
        1
    ],
    [
        '[1] = b',
        'Invalid destructuring assignment target',
        1
    ],
    [
        '[this] = a',
        'Invalid destructuring assignment target',
        1
    ],
    [
        '[new.target] = a',
        "'new.target' can only be used in functions and class static block",
        1
    ],
    [
        '({a} += b)',
        'Invalid left-hand side in assignment',
        1
    ],
    [
        '[a] += b',
        'Invalid left-hand side in assignment',
        0
    ],
    [
        'export {a}; export {a};',
        "Duplicate export 'a'",
        20
    ],
    [
        'export const a = 1; export {a};',
        "Duplicate export 'a'",
        28
    ],
    [
        'export * as a from "x"; export const a = 1;',
        "Duplicate export 'a'",
        37
    ],
    [
        'export {"a"};',
        'A string literal cannot be used as an exported binding without `from`',
        8
    ],
    [
        'export a',
        "Unexpected token 'a'",
        7
    ],
    [
        'export {a b}',
        "Unexpected token 'b'",
        10
    ],
    [
        'import {"a"} from "x"',
        "Unexpected token '}'",
        11
    ],
    [
        'import {a as default} from "x"',
        "Unexpected keyword 'default'",
        13
    ],
    [
        'import {if} from "x"',
        "Unexpected keyword 'if'",
        8
    ],
    [
        'import a, b from "x"',
        "Unexpected token 'b'",
        10
    ],
    [
        'if (1) import "x";',
        "'import' and 'export' may only appear at the top level",
        7
    ],
    [
        'function f() { import "x"; }',
        "'import' and 'export' may only appear at the top level",
        15
    ],
    [
        'function f() { export const a = 1; }',
        "'import' and 'export' may only appear at the top level",
        15
    ],
    [
        'let await;',
        "Cannot use 'await' as identifier inside an async function",
        4
    ],
    [
        'await;',
        "Unexpected token ';'",
        5
    ],
    [
        'function f() { await 1; }',
        "Cannot use 'await' as identifier inside an async function",
        15
    ],
    [
        'async function f() { function g() { await 1; } }',
        "Cannot use 'await' as identifier inside an async function",
        36
    ],
    [
        'async function f() { () => await 1; }',
        "Cannot use 'await' as identifier inside an async function",
        27
    ],
    [
        'function* g() { function h() { yield 1; } }',
        "The keyword 'yield' is reserved",
        31
    ],
    [
        'function* g() { () => yield 1; }',
        "The keyword 'yield' is reserved",
        22
    ],
    [
        'function* g() { yield\n* a; }',
        "Unexpected token '*'",
        22
    ],
    [
        'let yield;',
        "The keyword 'yield' is reserved",
        4
    ],
    [
        'var let;',
        "The keyword 'let' is reserved",
        4
    ],
    [
        'let let;',
        "The keyword 'let' is reserved",
        4
    ],
    [
        'let static;',
        "The keyword 'static' is reserved",
        4
    ],
    [
        'let implements;',
        "The keyword 'implements' is reserved",
        4
    ],
    [
        'var package;',
        "The keyword 'package' is reserved",
        4
    ],
    [
        'var interface;',
        "The keyword 'interface' is reserved",
        4
    ],
    [
        'var private;',
        "The keyword 'private' is reserved",
        4
    ],
    [
        'var protected;',
        "The keyword 'protected' is reserved",
        4
    ],
    [
        'var public;',
        "The keyword 'public' is reserved",
        4
    ],
    [
        'var enum;',
        "Unexpected keyword 'enum'",
        4
    ],
    [
        'var \\u0030;',
        'Invalid Unicode escape',
        4
    ],
    [
        'var a\\u;',
        'Invalid Unicode escape sequence',
        5
    ],
    [
        'var a\\u00;',
        'Invalid Unicode escape sequence',
        5
    ],
    [
        'var \\u0069f;',
        "Unexpected keyword 'if'",
        4
    ],
    [
        'a.#b',
        "Private field '#b' must be declared in an enclosing class",
        2
    ],
    [
        'class A { m() { a.#b; } }',
        "Private field '#b' must be declared in an enclosing class",
        18
    ],
    [
        'class A { #b() {} #b() {} }',
        "Identifier '#b' has already been declared",
        18
    ],
    [
        'class A { #b; get #b() {} }',
        "Identifier '#b' has already been declared",
        18
    ],
    [
        'class A { static #b; #b; }',
        "Identifier '#b' has already been declared",
        21
    ],
    [
        'class A { get #b() {} get #b() {} }',
        "Identifier '#b' has already been declared",
        26
    ],
    [
        'class A { constructor() {} #constructor() {} }',
        "Classes can't have an element named '#constructor'",
        27
    ],
    [
        'class A extends a = b {}',
        "Unexpected token '='",
        18
    ],
    [
        'class A extends async () => 1 {}',
        "Unexpected token '{'",
        28
    ],
    [
        'class A { m() { with (a) {} } }',
        "'with' in strict mode",
        16
    ],
    [
        'class A { m() { 010; } }',
        'Octal literal in strict mode',
        16
    ],
    [
        'class A { x = super(); }',
        "'super' keyword outside a method",
        14
    ],
    [
        'class A { x = () => arguments; }',
        "Cannot use 'arguments' in class field initializer",
        20
    ],
    [
        'class A { a b }',
        "Unexpected token 'b'",
        12
    ],
    [
        'new A?.b()',
        'Optional chaining cannot appear in the callee of new expressions',
        5
    ],
    [
        'new import("x")',
        "Unexpected token '('",
        10
    ],
    [
        'new.target = 1',
        "'new.target' can only be used in functions and class static block",
        0
    ],
    [
        'super()',
        "'super' keyword outside a method",
        0
    ],
    [
        'super.a',
        "'super' keyword outside a method",
        0
    ],
    [
        'x = super.a',
        "'super' keyword outside a method",
        4
    ],
    [
        'function f() { arguments = 1; }',
        "Binding 'arguments' in strict mode",
        15
    ],
    [
        'function f() { "use strict"; arguments = 1; }',
        "Binding 'arguments' in strict mode",
        29
    ],
    [
        '"use strict"; "\\01"',
        'Octal escape sequences are not allowed in strict mode',
        15
    ],
    [
        '"\\01"',
        'Octal escape sequences are not allowed in strict mode',
        1
    ],
    [
        'x = 010',
        'Octal literal in strict mode',
        4
    ],
    [
        'x = 08',
        'Octal literal in strict mode',
        4
    ],
    [
        'x = 08.5',
        'Octal literal in strict mode',
        4
    ],
    [
        'x = 0_8',
        'Numeric separator is not allowed after a leading zero',
        4
    ],
    [
        'x = 08_1',
        'Octal literal in strict mode',
        4
    ],
    [
        'x = 1n_',
        'Identifier directly after number',
        6
    ],
    [
        'x = 1_n',
        'Invalid numeric separator',
        5
    ],
    [
        'x = 0x_1',
        'Invalid numeric separator',
        6
    ],
    [
        'x = 0b_1',
        'Invalid numeric separator',
        6
    ],
    [
        'x = 0o_1',
        'Invalid numeric separator',
        6
    ],
    [
        '<!-- comment',
        "Unexpected token '<'",
        0
    ],
    [
        '--> comment',
        "Unexpected token '>'",
        2
    ],
    [
        'a /* \n */ --> b',
        "Unexpected token '>'",
        12
    ],
    [
        ' #!hashbang',
        "Unexpected character '#'",
        1
    ],
    [
        'a/**/b',
        "Unexpected token 'b'",
        5
    ],
    [
        'a\u00a0b',
        "Unexpected token 'b'",
        2
    ],
    [
        'a\ufeffb',
        "Unexpected token 'b'",
        2
    ],
    [
        'a\u000bb',
        "Unexpected token 'b'",
        2
    ],
    [
        'a\u000cb',
        "Unexpected token 'b'",
        2
    ],
    [
        'a\u3000b',
        "Unexpected token 'b'",
        2
    ],
    [
        '\u0000',
        "Unexpected character '\u0000'",
        0
    ],
    [
        '\u0007',
        "Unexpected character '\u0007'",
        0
    ],
    [
        'a ~ b',
        "Unexpected token '~'",
        2
    ],
    [
        '(a, ...b)',
        'Unexpected end of input',
        4
    ],
    [
        '(a,)',
        'Unexpected end of input',
        2
    ],
    [
        '(,)',
        "Unexpected token ','",
        1
    ],
    [
        '(a,,)',
        "Unexpected token ','",
        3
    ],
    [
        'a(,)',
        "Unexpected token ','",
        2
    ],
    [
        'a(b,,)',
        "Unexpected token ','",
        4
    ],
    [
        'try {} catch (a = 1) {}',
        "Unexpected token '='",
        16
    ],
    [
        'try {} catch (e, f) {}',
        "Unexpected token ','",
        15
    ],
    [
        'switch (a) { b }',
        "Unexpected token 'b'",
        13
    ],
    [
        'class A extends {a = 1} {}',
        "Unexpected token '='",
        19
    ],
    [
        'class A extends {__proto__: 1, __proto__: 2} {}',
        'Redefinition of __proto__ property',
        31
    ],
    [
        'new {a = 1}',
        "Unexpected token '='",
        7
    ],
    [
        'new {__proto__: 1, __proto__: 2}',
        'Redefinition of __proto__ property',
        19
    ],
    [
        'class A { #a; m(x, y) { x * #a in y; } }',
        'Private identifier can only be left side of binary expression',
        28
    ],
    [
        '((a)) => 1',
        'Invalid destructuring assignment target',
        2
    ],
    [
        '([(a)]) => 1',
        'Invalid destructuring assignment target',
        3
    ],
    [
        '({...(a)}) => 1',
        'Invalid rest element',
        6
    ],
    [
        '({a: (b)}) => 1',
        'Invalid destructuring assignment target',
        6
    ],
    [
        'async ((a)) => 1',
        'Invalid destructuring assignment target',
        8
    ],
    [
        'x?.y = 1',
        'Optional chaining cannot appear in left-hand side',
        0
    ],
    [
        '(x?.y)++',
        'Optional chaining cannot appear in left-hand side',
        1
    ],
    [
        '[x?.y] = 1',
        'Optional chaining cannot appear in left-hand side',
        1
    ],
    [
        'for (x?.y in z);',
        'Optional chaining cannot appear in left-hand side',
        5
    ],
    [
        "export default async 'function' (){}",
        "Unexpected token ''function''",
        21
    ],
    [
        'export default async \\u0066unction(){}',
        "Unexpected keyword 'function'",
        21
    ],
    [
        'async (...a, b) => 1',
        'Comma is not permitted after the rest element',
        11
    ],
    [
        'async (...a,) => 1',
        'Comma is not permitted after the rest element',
        11
    ],
    [
        'async ([...a, b]) => 1',
        'Comma is not permitted after the rest element',
        12
    ],
    [
        'async ({a: [...b, c]}) => 1',
        'Comma is not permitted after the rest element',
        16
    ],
    [
        'async ([...a,]) => 1',
        'Comma is not permitted after the rest element',
        12
    ],
    [
        '0_7',
        'Numeric separator is not allowed after a leading zero',
        0
    ],
    [
        'function f() { for await (x of y); }',
        "Unexpected token 'await'",
        19
    ],
    [
        'for (var [a] = 1 in b);',
        'for-in loop variable declaration may not have an initializer',
        5
    ],
    [
        'for (let\nof b);',
        "Unexpected token 'b'",
        12
    ],
    [
        'function f(a, a) { "use strict"; }',
        'Argument name clash',
        14
    ],
    [
        'function f() { "use strict"; var static; }',
        "The keyword 'static' is reserved",
        33
    ],
    [
        'if (a) function* g() {}',
        'Function declarations are not allowed in a single-statement context',
        7
    ],
    [
        'if (a) async function f() {}',
        "Unexpected token 'async'",
        7
    ],
    [
        'label: function* g() {}',
        'Function declarations are not allowed in a single-statement context',
        7
    ],
    [
        'x = {__proto__: 1, __proto__: 2}',
        'Redefinition of __proto__ property',
        19
    ],
    [
        'return;',
        "'return' outside of function",
        0
    ],
    [
        '"use strict"; with (a) {}',
        "'with' in strict mode",
        14
    ],
    [
        'function f() { "use strict"; with (a) {} }',
        "'with' in strict mode",
        29
    ],
    [
        'function f() { "use strict"; 010; }',
        'Octal literal in strict mode',
        29
    ],
    [
        'function f() { "use strict"; delete a; }',
        'Deleting local variable in strict mode',
        29
    ],
    [
        'x = function eval() { "use strict"; }',
        "Binding 'eval' in strict mode",
        13
    ],
    [
        'x = function (eval) { "use strict"; }',
        "Binding 'eval' in strict mode",
        14
    ],
    [
        'class A { m() { var static; } }',
        "The keyword 'static' is reserved",
        20
    ],
    [
        'class A { m() { var yield; } }',
        "The keyword 'yield' is reserved",
        20
    ],
    [
        'var a\\u0020;',
        'Invalid Unicode escape',
        5
    ],
    [
        'while (a) l: function f() {}',
        'Function declarations are not allowed in a single-statement context',
        13
    ],
    [
        '({m(a, a) {}})',
        'Argument name clash',
        7
    ],
    [
        'class A { static { x = { await }; } }',
        'Cannot use await in class static initialization block',
        25
    ],
    [
        'if (a) l: function f() {}',
        'Function declarations are not allowed in a single-statement context',
        10
    ],
    [
        'for (using of of y) {}',
        "Unexpected token 'y'",
        17
    ],
    [
        'switch (a) { case 1: using x = f(); }',
        'Using declaration cannot appear in the bare case statement',
        21
    ],
    [
        'switch (a) { default: await using x = f(); }',
        'Using declaration cannot appear in the bare case statement',
        22
    ],
    [
        'if (a) using x = f();',
        'Using declaration is not allowed in single-statement positions',
        7
    ],
    [
        'using {a} = b;',
        "Unexpected token '{'",
        6
    ],
    [
        'using x;',
        'Missing initializer in declaration',
        7
    ],
    [
        'for (using x in y) {}',
        'Using declaration is not allowed in for-in loops',
        13
    ],
    [
        'function f() { await using x = g(); }',
        'Await using cannot appear outside of async function',
        15
    ],
    [
        'export using x = f();',
        "Unexpected token 'using'",
        7
    ],
    [
        'using await = f();',
        "Cannot use 'await' as identifier inside an async function",
        6
    ],
    [
        'using let = f();',
        "The keyword 'let' is reserved",
        6
    ],
    [
        'label: using x = f();',
        'Using declaration is not allowed in single-statement positions',
        7
    ],
    [
        'class C { static { await using x = f(); } }',
        'Await using cannot appear outside of async function',
        19
    ],
    [
        'await\nusing x = f();',
        "Unexpected token 'x'",
        12
    ],
    [
        'for (using x of y, z) {}',
        "Unexpected token ','",
        17
    ],
    [
        'for (using x of y) using z = 1;',
        'Using declaration is not allowed in single-statement positions',
        19
    ],
    [
        'using x = 1, [y] = z;',
        "Unexpected token '['",
        13
    ],
    [
        'using x = 1, y;',
        'Missing initializer in declaration',
        14
    ],
    [
        'for (using x;;) {}',
        'Missing initializer in declaration',
        12
    ],
    [
        'for (using of == f;;) {}',
        "Unexpected token '=='",
        14
    ],
    [
        'for (using of => f;;) {}',
        "Unexpected token '=>'",
        14
    ],
    [
        'for (using of in y) {}',
        "Unexpected keyword 'in'",
        14
    ],
    [
        'for (await using of y) {}',
        'Missing initializer in declaration',
        19
    ],
    [
        'for (await using x in y) {}',
        'Using declaration is not allowed in for-in loops',
        19
    ],
    [
        'function f() { for (await using x of y) {} }',
        'Await using cannot appear outside of async function',
        20
    ],
    [
        'while (a) await using x = f();',
        'Using declaration is not allowed in single-statement positions',
        10
    ],
    [
        'using eval = f();',
        "Binding 'eval' in strict mode",
        6
    ],
    [
        'using arguments = f();',
        "Binding 'arguments' in strict mode",
        6
    ],
    [
        'us\\u0069ng x = f();',
        "Unexpected token 'x'",
        11
    ],
    [
        'await us\\u0069ng x = f();',
        "Unexpected token 'x'",
        17
    ],
    [
        'using x',
        'Missing initializer in declaration',
        7
    ],
    [
        'await using x',
        'Missing initializer in declaration',
        13
    ],
    [
        'do using x = f(); while (a);',
        'Using declaration is not allowed in single-statement positions',
        3
    ],
    [
        'for (;;) using x = f();',
        'Using declaration is not allowed in single-statement positions',
        9
    ],
    [
        'else: using x = 1;',
        "Unexpected keyword 'else'",
        0
    ],
    [
        'using yield = f();',
        "The keyword 'yield' is reserved",
        6
    ],
    [
        'function* g() { using yield = f(); }',
        "The keyword 'yield' is reserved",
        22
    ],
    [
        'using static = f();',
        "The keyword 'static' is reserved",
        6
    ],
    [
        'using x = y of z;',
        "Unexpected token 'of'",
        12
    ],
    [
        'for (using x = y of z) {}',
        'for-of loop variable declaration may not have an initializer',
        5
    ],
    [
        'for (using of of of) {}',
        "Unexpected token 'of'",
        17
    ],
    [
        'await using [x] = y;',
        'Invalid destructuring assignment target',
        0
    ],
    [
        'await using {x} = y;',
        "Unexpected token '{'",
        12
    ],
    [
        'using\\u0020x = f();',
        'Invalid Unicode escape',
        5
    ],
    [
        'new using x();',
        "Unexpected token 'x'",
        10
    ],
    [
        'a = using x;',
        "Unexpected token 'x'",
        10
    ],
    [
        '(using x = f());',
        "Unexpected token 'x'",
        7
    ],
    [
        'using x = using y = f();',
        "Unexpected token 'y'",
        16
    ],
    [
        'using x = 1 using y = 2;',
        "Unexpected token 'using'",
        12
    ],
    [
        'using this = f();',
        "Unexpected keyword 'this'",
        6
    ],
    [
        'using null = f();',
        "Unexpected keyword 'null'",
        6
    ],
    [
        'using function = f();',
        "Unexpected keyword 'function'",
        6
    ],
    [
        'using class = f();',
        "Unexpected keyword 'class'",
        6
    ],
    [
        'using 1 = f();',
        "Unexpected token '1'",
        6
    ],
    [
        'using "x" = f();',
        'Unexpected token \'"x"\'',
        6
    ],
    [
        'using #x = f();',
        "Unexpected token '#x'",
        6
    ],
    [
        'using `x` = f();',
        'Invalid destructuring assignment target',
        0
    ],
    [
        'await using this = f();',
        "Unexpected keyword 'this'",
        12
    ],
    [
        'for (using this of y) {}',
        "Unexpected keyword 'this'",
        11
    ],
    [
        'for (using x of y) label: using z = 1;',
        'Using declaration is not allowed in single-statement positions',
        26
    ],
    [
        'function* g(a = yield) {}',
        'Yield expression cannot be a default value',
        16
    ],
    [
        'async function f(a = await 1) {}',
        'Await expression cannot be a default value',
        21
    ],
    [
        'async function* g([a = await 1]) {}',
        'Await expression cannot be a default value',
        23
    ],
    [
        'x = {async *m({a = yield}) {}}',
        'Yield expression cannot be a default value',
        19
    ],
    [
        'async (...[a = await 1]) => 1',
        'Await expression cannot be a default value',
        15
    ],
    [
        'function* g() { (...{a = yield}) => 1 }',
        'Yield expression cannot be a default value',
        25
    ],
    [
        'class A { foo() { super.#a; } #a; }',
        'Unexpected private field',
        24
    ],
    [
        'import.m\\u0065ta',
        "The only valid meta property for import is 'import.meta'",
        7
    ],
    [
        'function f() { new.t\\u0061rget; }',
        "The only valid meta property for new is 'new.target'",
        19
    ],
    [
        '[{a = 1}].b = 1',
        'Shorthand property assignments are valid only in destructuring patterns',
        4
    ],
    [
        '[{a = 1}.b] = []',
        'Shorthand property assignments are valid only in destructuring patterns',
        4
    ],
    [
        '[{a = 1}, {__proto__: b, __proto__: c}.d] = []',
        'Redefinition of __proto__ property',
        25
    ],
    [
        'x = a + b => 1',
        'Malformed arrow function parameter list',
        8
    ],
    [
        'x = a || b => 1',
        'Malformed arrow function parameter list',
        9
    ],
    [
        'x = !a => 1',
        'Malformed arrow function parameter list',
        5
    ],
    [
        'async function f() { await a => 1 }',
        'Malformed arrow function parameter list',
        27
    ],
    [
        '({...a,} = {})',
        'Invalid rest element',
        5
    ],
    [
        '({...a, /* , */} = {})',
        'Invalid rest element',
        5
    ]
];
