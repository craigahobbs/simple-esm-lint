# simple-esm-lint

[![npm](https://img.shields.io/npm/v/simple-esm-lint)](https://www.npmjs.com/package/simple-esm-lint)
[![GitHub](https://img.shields.io/github/license/craigahobbs/simple-esm-lint)](https://github.com/craigahobbs/simple-esm-lint/blob/main/LICENSE)
[![Responsible Maintenance](https://craigahobbs.github.io/responsible-maintenance/badge.svg)](https://craigahobbs.github.io/responsible-maintenance/)

simple-esm-lint is a static analysis tool for JavaScript ES modules. It finds real bugs and keeps
code readable and consistent, and it has no dependencies and no configuration file. It replaces
ESLint and runs 3 to 4 times faster.

- **Powerful static analysis.** simple-esm-lint has 147 rules, backed by scope analysis,
  control-flow analysis, and checking of imports across files. It finds bugs such as a forgotten
  `await`, an import of a name that the module doesn't export, and a result that is thrown away.

- **No dependencies and no configuration file.** simple-esm-lint is one 100 kB package. There is
  nothing to configure, no plugins to choose, and nothing to migrate when a new version comes out.
  ESLint installs more than 60 packages and needs a configuration file before it reports anything.

- **Fast.** simple-esm-lint lints 135,000 lines of JavaScript in 1.1 seconds. ESLint, running the
  equivalent rules, takes 4.2 seconds.

- **Compatible with ESLint, within reason.** Rules have the same names and report the same problems
  as ESLint's, and the `eslint-disable` comments that are already in your code keep working. See
  [Replacing ESLint](#replacing-eslint).


## Installation

```
npm install --save-dev simple-esm-lint
```


## Usage

```
npx simple-esm-lint lib/ test/
```

simple-esm-lint lints the `.js` and `.mjs` files in each directory, skipping `node_modules` and dot
directories. Files named on the command line are linted whatever their extension. It reports each
problem as `path:line:column: message (rule)`. The exit code is 0 if there are no problems, 1 if
there are problems, and 2 for a usage error.

simple-esm-lint lints modern JavaScript, through ES2026. It lints ES modules only. CommonJS and
other non-module scripts aren't supported.

simple-esm-lint runs on Node.js 20 or later. It checks regular expressions with the JavaScript
engine that runs it, so it reports regular expression syntax that is newer than your Node.js version
as an error.

See [Command-Line Options](#command-line-options) for the options.


## An Example

This module has five bugs:

```javascript
import {readSettings, saveSettings} from './settings.js';

async function upload(profile) {
    await fetch('/profile', {'method': 'POST', 'body': JSON.stringify(profile)});
}

export async function updateProfile(displayName) {
    const response = await fetch('/profile');
    const profile = await response.json();
    displayName.trim();
    profile.displayName = displayName;
    profile.tags.sort((tagA, tagB) => tagA > tagB);
    if (!profile.version === readSettings().version) {
        saveSettings({'version': profile.version});
    }
    upload(profile);
}
```

simple-esm-lint reports all five:

```
lib/profile.js:1:23: 'saveSettings' is not exported by './settings.js'. (no-unresolved-import)
lib/profile.js:10:5: The result of 'trim' is unused - it does not modify its arguments or object. (no-unused-result)
lib/profile.js:12:23: Sort comparator returns a boolean - it must return a negative, zero, or positive number. (no-invalid-sort-comparator)
lib/profile.js:13:9: The '!' operator applies only to the left operand of '===' - wrap the comparison in parentheses. (no-confusing-precedence)
lib/profile.js:16:5: Promise returned by async function 'upload' is not handled - missing 'await'? (no-floating-promise)

5 problems
```


## Rules

simple-esm-lint has 147 rules. 89 of them find errors: code that is broken, or that almost certainly
doesn't do what was intended. The other 58 keep code readable and consistent. The [rule
documentation](https://craigahobbs.github.io/simple-esm-lint/rules/) describes every rule, with
examples.

The rules have no options. Where a rule could be configured, simple-esm-lint uses one setting,
chosen as a good default: single-quoted strings, braces around every `if` and loop body, identifiers
of at least two characters. A rule you disagree with can be turned off, but it can't be adjusted.
That is what keeps simple-esm-lint free of configuration. The one exception is the maximum line
length, because projects have good reasons to differ on it and turning the rule off would mean no
limit at all.

Here are some of the errors that the rules find:

| Rule | Reports |
| --- | --- |
| no-class-call | Calling a class without `new`, which always throws a `TypeError` |
| no-confusing-precedence | `!a == b` and `a & b === c`, where the operator precedence is almost certainly not what was intended |
| no-floating-promise | Calling an async function without `await` in an async function, testing a promise in a condition (it is always truthy), and `forEach(async ...)` |
| no-invalid-sort-comparator | A sort comparator that returns a boolean (`(a, b) => a > b`), which sorts incorrectly |
| no-misleading-indentation | A statement indented as if it were part of the unbraced `if`, `for`, or `while` body before it |
| no-tdz | Using a `let`, `const`, or `class` variable before its declaration runs, which throws a `ReferenceError` |
| no-unresolved-import | Importing a relative module that doesn't exist, or a name that the module doesn't export |
| no-unused-result | Throwing away the result of a call that only returns a new value, such as `str.trim();`, `arr.concat(b);`, or `Object.keys(obj);` |

The `no-undef` rule also reports browser globals that are easy to use by accident, such as
`name`, `event`, `status`, and `parent`, when they are used without `window.`. It also suggests
`this.x` when an undefined name is a member of the enclosing class.

simple-esm-lint reports syntax errors too, including duplicate `let`, `const`, `class`, and `import`
declarations.


## Performance

simple-esm-lint is 3 to 4 times faster than ESLint running the equivalent rules:

| Code | ESLint | simple-esm-lint | Speedup |
| --- | --- | --- | --- |
| 12 projects: 373 files, 135,000 lines | 4.2 s | 1.1 s | 3.8x |
| One project: 19 files, 21,000 lines | 0.56 s | 0.19 s | 3.0x |
| One project: 8 files, 10,000 lines | 0.36 s | 0.13 s | 2.8x |

These are the times of the complete command, as you would run it in a build. They were measured
with ESLint 10.14 on Node.js 26.


## Command-Line Options

```
usage: simple-esm-lint [-h] [--ignore-pattern GLOB]... [--disable RULE]... [--global NAME]...
                       [--max-len N] PATH...

simple-esm-lint - find errors and inconsistencies in JavaScript ES modules

positional arguments:
  PATH                   the JavaScript files or directories to lint

options:
  -h, --help             show this help message and exit
  --ignore-pattern GLOB  ignore files and directories matching the glob pattern (relative to the current directory)
  --disable RULE         disable a rule
  --global NAME          define a global variable (e.g. "process")
  --max-len N            the maximum line length (default is 140)

The rules are documented at https://craigahobbs.github.io/simple-esm-lint/rules/
```

An option's value can also be given as `--option=value`, for example `--max-len=100`.


### Linting a Project for the First Time

Every rule is on, so the first run on an existing project usually reports many problems, most of
them from a few rules. When there are 50 or more problems, simple-esm-lint lists the problem counts
by rule:

```
543 problems

Problems by rule (fix them, or use "--disable RULE" to turn off a rule):

  264  camelcase
   69  id-length
   48  prefer-destructuring
   ...
```

Fix the rules you agree with, and turn off the rest with `--disable`. Put the command in your
`package.json` scripts or your makefile. That command line is the whole configuration:

```
npx simple-esm-lint --disable camelcase --disable id-length lib/ test/
```


### Disabling Rules

Use the `--disable` option to turn off a rule for all files:

```
npx simple-esm-lint --disable prefer-template lib/
```

To turn off a rule in part of a file, use a directive comment:

```javascript
// simple-esm-lint-disable-next-line no-eval
eval(code);

/* simple-esm-lint-disable no-eval */
eval(code);
/* simple-esm-lint-enable no-eval */

eval(code); // simple-esm-lint-disable-line no-eval
```

A directive without rule names applies to all rules. Text after `--` is a description:
`// simple-esm-lint-disable-line no-eval -- trusted input`.

simple-esm-lint reports a directive as unused if it names an enabled rule that reported nothing. It
reports a directive that names a rule that simple-esm-lint doesn't have. The `simple-lint-` forms of
simple-esm-lint's former name work too.


### Ignoring Files

Use the `--ignore-pattern` option to skip files or directories. In a pattern, `*` and `?` match
within a file or directory name, and `**` matches any number of directories:

```
npx simple-esm-lint --ignore-pattern lib/vendor --ignore-pattern '**/*.min.js' lib/
```


### Globals

simple-esm-lint knows the ECMAScript and browser globals. It reports any other undeclared name (the
`no-undef` rule). Use the `--global` option to define the globals of another environment, such as
Node.js or a test framework:

```
npx simple-esm-lint --global process --global Buffer lib/
```

To define a global for a single file, use a `/* global */` comment:

```javascript
/* global process, describe, it */
```

In Node.js modules you can also import the Node.js globals, for example
`import process from 'node:process'`.


### Line Length

simple-esm-lint reports lines longer than 140 characters (the `max-len` rule). Use the `--max-len`
option if your project uses a different maximum:

```
npx simple-esm-lint --max-len 100 lib/
```


## Replacing ESLint

To replace ESLint in a project of JavaScript ES modules:

1. Uninstall `eslint` and the packages your configuration file imports, such as `@eslint/js` and
   `globals`. Delete `eslint.config.js`.

2. Install `simple-esm-lint` and run it instead: `npx simple-esm-lint lib/ test/`.

3. Turn off the rules you don't want with `--disable`. See
   [Linting a Project for the First Time](#linting-a-project-for-the-first-time).

What stays the same:

- **Rule names.** The rules that simple-esm-lint shares with ESLint have ESLint's names.

- **Rule behavior.** A shared rule reports the same problems as ESLint's rule does with the same
  setting, at the same positions, with the same messages. The one exception is `no-undef`, which
  reports more (see [Rules](#rules)).

- **Comments in your code.** simple-esm-lint accepts ESLint's `eslint-disable`, `eslint-enable`,
  `eslint-disable-line`, and `eslint-disable-next-line` comments, and `/* global */` comments. A
  comment that names a rule that simple-esm-lint doesn't have is reported, so remove that rule from
  the comment. In new code, use the `simple-esm-lint-` forms.

What is different:

- **There is no configuration file.** `eslint.config.js` is not read. Rules can be turned off, but
  they have no options. The only setting is the maximum line length (`--max-len`).

- **There are no plugins.** simple-esm-lint lints JavaScript ES modules. It doesn't lint TypeScript,
  JSX, or CommonJS.

- **There is no `--fix` option.** simple-esm-lint reports problems and doesn't change your files.

- **Some ESLint rules are left out,** each for a reason: the rule can't report anything in an ES
  module, another rule covers it, it reports too much correct code, or it does nothing until a
  project gives it a list of its own. The formatting rules that ESLint deprecated are left out as
  well. See [ESLint rules left
  out](https://craigahobbs.github.io/simple-esm-lint/rules/#url=left-out-eslint-rules.md).


## Using simple-esm-lint from JavaScript

The `lint` function takes source text and returns an array of messages. It doesn't use the file
system or any Node.js API, so it also runs in the browser:

```javascript
import {lint} from 'simple-esm-lint';

const messages = lint('let count = 1;\nshow(count);\n');
// [
//     {ruleId: 'prefer-const', message: "'count' is never reassigned. Use 'const' instead.", line: 1, column: 5, ...},
//     {ruleId: 'no-undef', message: "'show' is not defined.", line: 2, column: 1, ...}
// ]
```

The `lint` options are:

- `globals` - an array of additional global variable names (the `--global` option)
- `rules` - a `Set` of the names of the rules to run (the default is all rules)
- `maxLen` - the maximum line length (the `--max-len` option)
- `resolveImport` - a function used by the `no-unresolved-import` rule. It is called with each
  relative import specifier and returns `null` (unknown) or an object with `exists` (boolean) and
  `exports` (a `Set` of export names, or `null` if unknown).


## Development

This package is developed using [javascript-build](https://github.com/craigahobbs/javascript-build#readme).
