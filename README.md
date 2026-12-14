# simple-lint

[![GitHub](https://img.shields.io/github/license/craigahobbs/simple-lint)](https://github.com/craigahobbs/simple-lint/blob/main/LICENSE)

simple-lint is a fast, zero-dependency linter for JavaScript ES modules that finds real errors and
enforces consistent, readable code. It has a fixed rule set and no configuration files, plugins, or rule
options. You run it and fix what it reports.

simple-lint includes:

- a complete ES2025 parser that produces ESTree ASTs identical to [acorn](https://github.com/acornjs/acorn)'s
- scope analysis that matches [eslint-scope](https://github.com/eslint/js/tree/main/packages/eslint-scope)
- the error-finding and consistency rules of [ESLint](https://eslint.org), plus new rules that catch more bugs

The linter core is pure ECMAScript with no Node.js dependencies, so it also runs in the browser.


## Installation

```
npm install --save-dev simple-lint
```


## Usage

```
usage: simple-lint [-h] [--ignore-pattern GLOB]... [--disable RULE]... PATH...

simple-lint - find errors and inconsistencies in JavaScript files

positional arguments:
  PATH                   the JavaScript files or directories to lint

options:
  -h, --help             show this help message and exit
  --ignore-pattern GLOB  ignore files matching the glob pattern (relative to the current directory)
  --disable RULE         disable a rule
```

For example:

```
npx simple-lint lib/ test/
```

simple-lint lints ES modules only, with browser and ECMAScript globals. In directories, it lints
`.js` files and skips `node_modules` and dot directories. Files named on the command line are linted
whatever their extension. CommonJS and other non-module scripts aren't supported.

The exit code is 0 if no problems are found, 1 if problems are found, and 2 for usage errors.


### Disabling rules

Use the `--disable` option to turn off a rule for all files:

```
npx simple-lint --disable prefer-template lib/
```

To disable a rule in part of a file, use a directive comment:

```javascript
// simple-lint-disable-next-line no-eval
eval(code);

/* simple-lint-disable no-eval */
eval(code);
/* simple-lint-enable no-eval */

eval(code); // simple-lint-disable-line no-eval
```

A directive without rule names applies to all rules. Text after `--` is a description:
`// simple-lint-disable-line no-eval -- trusted input`.

simple-lint reports a directive as unused if it names an enabled rule that reported nothing. It
ignores directives for rules it doesn't have.

simple-lint also accepts ESLint's `eslint-disable`, `eslint-enable`, `eslint-disable-line`, and
`eslint-disable-next-line` directives, so code written for ESLint works unchanged. New code should
use the `simple-lint-` forms.


## Browser and API usage

The `lint` function takes source text and returns an array of messages. It has no file system or
Node.js dependencies:

```javascript
import {lint} from 'simple-lint';

const messages = lint('let x = 1;\nfoo(x);\n');
// [
//     {ruleId: 'prefer-const', message: "'x' is never reassigned. Use 'const' instead.", line: 1, column: 5, ...},
//     {ruleId: 'no-undef', message: "'foo' is not defined.", line: 2, column: 1, ...}
// ]
```

The `lint` options are:

- `globals` - an array of additional global variable names
- `rules` - a `Set` of rule names to run (default is all rules)
- `resolveImport` - a function used by the `no-unresolved-import` rule. It is called with each
  relative import specifier and returns `null` (unknown) or an object with `exists` (boolean) and
  `exports` (a `Set` of export names, or `null` if unknown).

The ES module parser is also exported as `parse(source)`. On a syntax error it throws a `ParseError`
with a `pos` property.


## Rules

simple-lint has two kinds of rules: rules that find errors, and rules that keep code readable and
consistent. The [rule documentation](https://craigahobbs.github.io/simple-lint/rules/) describes each
rule with examples.

Most rules come from [ESLint](https://eslint.org/docs/latest/rules/) and behave exactly like ESLint's
rules. Where an ESLint rule has options, simple-lint uses one fixed setting chosen as a good default,
such as a maximum line length of 140 or braces around every control statement body. Each rule's page
documents its setting. See [ESLint rules left out](https://craigahobbs.github.io/simple-lint/rules/#url=left-out-eslint-rules.md)
for the ESLint rules simple-lint doesn't implement, each with the reason.

simple-lint adds these rules, which catch bugs ESLint's core rules miss:

| Rule | Description |
| --- | --- |
| no-class-call | Calling a class without `new` (always throws a TypeError) |
| no-confusing-precedence | `!a == b` and `a & b === c`, where the operator precedence is almost certainly not what was intended |
| no-floating-promise | Calling a known async function without `await` in an async function, testing a promise in a condition (always truthy), and `forEach(async ...)` |
| no-invalid-sort-comparator | Sort comparators that return a boolean (`(a, b) => a > b`), which sorts incorrectly |
| no-misleading-indentation | Statements indented as if they were part of a preceding unbraced `if`/`for`/`while` body |
| no-tdz | Using a `let`, `const`, or `class` binding before its declaration is evaluated (throws a ReferenceError) |
| no-unresolved-import | Importing a relative module that doesn't exist, or a name the module doesn't export |
| no-unused-result | Discarding the result of a method that returns a new value, such as `str.trim();`, `arr.concat(b);`, or `Object.keys(obj);` |

`no-undef` is extended to report confusing browser globals used without `window.` (for example
`name`, `event`, `status`, and `parent`). It also suggests `this.x` when an undefined name matches a
member of the enclosing class.

The parser reports duplicate `let`/`const`/`class`/`import` declarations as parsing errors, as
JavaScript engines do.


## Development

This package is developed using [javascript-build](https://github.com/craigahobbs/javascript-build#readme).
It was started using [javascript-template](https://github.com/craigahobbs/javascript-template#readme).
