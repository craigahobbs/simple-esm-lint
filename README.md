# Free ES Lint

[![GitHub](https://img.shields.io/github/license/craigahobbs/fslint)](https://github.com/craigahobbs/fslint/blob/main/LICENSE)

Free ES Lint (fslint) is a fast, zero-dependency JavaScript linter that looks for real errors. It has
a fixed rule set and no configuration files, plugins, or rule options. You run it and fix what it
reports.

fslint includes:

- a complete ES2025 parser that produces ESTree ASTs identical to [acorn](https://github.com/acornjs/acorn)'s
- scope analysis that matches [eslint-scope](https://github.com/eslint/js/tree/main/packages/eslint-scope)
- the error-finding rules of [ESLint](https://eslint.org), plus new rules that catch more bugs

The linter core is pure ECMAScript with no Node.js dependencies, so it also runs in the browser.


## Installation

The npm package is named `free-es-lint` (the `fslint` name was already taken):

```
npm install --save-dev free-es-lint
```


## Usage

```
usage: fslint [-h] [--ignore-pattern GLOB]... [--disable RULE]... PATH...

Free ES Lint - find errors in JavaScript files

positional arguments:
  PATH                   the JavaScript files or directories to lint

options:
  -h, --help             show this help message and exit
  --ignore-pattern GLOB  ignore files matching the glob pattern (relative to the current directory)
  --disable RULE         disable a rule
```

For example:

```
npx fslint lib/ test/
```

fslint lints each `.js` and `.mjs` file as an ES module with browser and ECMAScript globals. It lints
`.cjs` files as scripts with CommonJS globals. Directory traversal skips `node_modules` and dot
directories.

The exit code is 0 if no problems are found, 1 if problems are found, and 2 for usage errors.


### Disabling rules

Use the `--disable` option to turn off a rule for all files:

```
npx fslint --disable prefer-template lib/
```

To disable a rule in part of a file, fslint honors ESLint's directive comments, so existing code works
unchanged:

```javascript
// eslint-disable-next-line no-console
console.log('hello');

/* eslint-disable no-eval */
eval(code);
/* eslint-enable no-eval */
```

The `fslint-disable`, `fslint-enable`, `fslint-disable-line`, and `fslint-disable-next-line` forms are
also supported. fslint reports a directive as unused if it names an enabled fslint rule that reported nothing.
It silently ignores directives for rules it doesn't have.


## Browser and API usage

The `lint` function takes source text and returns an array of messages. It has no file system or
Node.js dependencies:

```javascript
import {lint} from 'free-es-lint';

const messages = lint('let x = 1;\nfoo(x);\n');
// [
//     {ruleId: 'prefer-const', message: "'x' is never reassigned. Use 'const' instead.", line: 1, column: 5, ...},
//     {ruleId: 'no-undef', message: "'foo' is not defined.", line: 2, column: 1, ...}
// ]
```

The `lint` options are:

- `sourceType` - `'module'` (default) or `'script'`
- `globals` - an array of additional global variable names
- `rules` - a `Set` of rule names to run (default is all rules)
- `resolveImport` - a function used by the `no-unresolved-import` rule. It is called with each
  relative import specifier and returns `null` (unknown) or an object with `exists` (boolean) and
  `exports` (a `Set` of export names, or `null` if unknown).

The parser is also exported as `parse(source, {sourceType})`. On a syntax error it throws a
`ParseError` with a `pos` property.


## Rules

### New rules

fslint adds these rules, which catch bugs ESLint's core rules miss:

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


### ESLint rules

fslint implements the following ESLint rules with the same behavior as ESLint's `js.configs.all`
configuration in [javascript-build](https://github.com/craigahobbs/javascript-build):

array-callback-return, arrow functions allowed), class-methods-use-this, consistent-return,
constructor-super, dot-notation, eqeqeq, for-direction, func-style (declarations, getter-return,
max-len (140, tab width 4), no-async-promise-executor, no-caller, no-case-declarations,
no-compare-neg-zero, no-cond-assign, no-const-assign, no-constant-binary-expression,
no-constant-condition, no-debugger, no-dupe-class-members, no-dupe-else-if, no-dupe-keys,
no-duplicate-case, no-duplicate-imports, no-empty, no-empty-character-class, no-empty-pattern,
no-eval, no-ex-assign, no-fallthrough, no-func-assign, no-global-assign, no-implied-eval,
no-import-assign, no-invalid-regexp, no-invalid-this, no-irregular-whitespace,
no-misleading-character-class, no-new-func, no-new-native-nonconstructor, no-new-wrappers,
no-obj-calls, no-param-reassign, no-prototype-builtins, no-redeclare, no-return-assign,
no-self-assign, no-self-compare, no-sequences, no-setter-return, no-shadow,
no-shadow-restricted-names, no-sparse-arrays, no-template-curly-in-string, no-this-before-super,
no-throw-literal, no-unassigned-vars, no-undef, no-unexpected-multiline,
no-unmodified-loop-condition, no-unreachable, no-unreachable-loop, no-unsafe-finally,
no-unsafe-negation, no-unsafe-optional-chaining, no-unused-expressions, no-unused-labels,
no-unused-private-class-members, no-unused-vars (`^_` arguments ignored), no-var, prefer-const,
prefer-destructuring, prefer-promise-reject-errors, prefer-template, quotes (single, avoid escape),
require-yield, sort-imports, use-isnan, valid-typeof

`no-unreachable-loop` does not report `for-in` and `for-of` loops, so the "get the first key"
idiom (`for (const key in obj) { return key; }`) is allowed.


### Dropped ESLint rules

fslint leaves out formatting rules (indent, spacing, braces, and commas), naming rules (`id-length`,
`camelcase`), and the `no-useless-*` rules. Use a formatter for formatting.


## Development

This package is developed using [javascript-build](https://github.com/craigahobbs/javascript-build#readme).
It was started using [javascript-template](https://github.com/craigahobbs/javascript-template#readme).
