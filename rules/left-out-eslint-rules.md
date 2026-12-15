# ESLint Rules Left Out

[simple-esm-lint rules](#url=README.md)

simple-esm-lint leaves out the following ESLint core rules. It also leaves out ESLint's deprecated
rules: the formatting rules that moved to [ESLint Stylistic](https://eslint.style) (`indent`,
`semi`, `padded-blocks`, ...), the Node.js and CommonJS rules (`no-process-exit`, `global-require`,
...), and rules replaced by newer rules that simple-esm-lint implements (`no-new-object`,
`no-native-reassign`, ...).

| Rule | Reason |
| --- | --- |
| `no-dupe-args` | N/A for ES modules: duplicate parameter names are a syntax error in module code |
| `no-octal` | N/A for ES modules: legacy octal literals (`010`) are a syntax error in module code |
| `no-octal-escape` | N/A for ES modules: octal escapes (`'\251'`) are a syntax error in module code |
| `no-nonoctal-decimal-escape` | N/A for ES modules: `'\8'` and `'\9'` are a syntax error in module code |
| `no-with` | N/A for ES modules: `with` is a syntax error in module code |
| `no-delete-var` | N/A for ES modules: `delete name` is a syntax error in module code |
| `no-eq-null` | Covered: `eqeqeq` already reports `== null` |
| `vars-on-top` | Covered: `no-var` bans `var` |
| `block-scoped-var` | Covered: `no-var` bans `var` |
| `no-label-var` | Covered: `no-labels` bans labels |
| `no-extra-label` | Covered: `no-labels` bans labels |
| `no-implicit-globals` | N/A for ES modules: top-level declarations are module-scoped, never global |
| `no-inner-declarations` | N/A for ES modules: functions declared in blocks are block-scoped in strict code, so they are safe |
| `no-iterator` | `__iterator__` was a Firefox-only extension, long gone |
| `no-restricted-exports` | No default behavior: it reports only the export names a project bans |
| `no-restricted-globals` | No default behavior: it reports only the globals a project bans; the useful default, confusing browser globals like `name` and `event`, is built into `no-undef` |
| `no-restricted-imports` | No default behavior: it reports only the modules a project bans |
| `no-restricted-properties` | No default behavior: it reports only the properties a project bans |
| `no-restricted-syntax` | No default behavior: it reports only the syntax a project bans |
| `id-denylist` | No default behavior: it reports only the identifiers a project bans |
| `id-match` | No default behavior: it enforces a naming pattern a project chooses; `camelcase` covers naming consistency |
| `unicode-bom` | Formatting: whether a file starts with a byte order mark is an editor setting |
| `no-void` | Conflicts: `void promise()` is how simple-esm-lint's `no-floating-promise` marks a promise as deliberately ignored |
| `require-atomic-updates` | Frequent false positives; ESLint removed it from its recommended set |
| `default-case` | Forces an empty `default:` even when every case is handled |
| `guard-for-in` | Forces an `if` into every `for-in`, even over plain objects |
| `no-empty-function` | Rejects `() => {}`, the idiomatic no-op callback |
| `func-names` | Forces names on anonymous function expressions, which `func-style` and `prefer-arrow-callback` mostly eliminate |
| `consistent-this` | `const that = this` is obsolete with arrow functions |
| `no-console` | Printing is the purpose of many programs (CLIs, build tools), so the rule mostly produces disable comments |
| `no-alert` | `confirm` and `prompt` are legitimate UI; leftover debugging `alert` calls are rare |
| `no-warning-comments` | `TODO` comments are legitimate |
| `max-nested-callbacks` | An arbitrary depth limit; deep callback nesting is better fixed with async/await than counted |
| `capitalized-comments` | Comment style, not code; it also flags commented-out code |
| `complexity` | An arbitrary metric threshold, not an error or an inconsistency |
| `max-classes-per-file` | An arbitrary size limit; how to divide code is a design judgment |
| `max-depth` | An arbitrary size limit; how to divide code is a design judgment |
| `max-lines` | An arbitrary size limit; how to divide code is a design judgment |
| `max-lines-per-function` | An arbitrary size limit; how to divide code is a design judgment |
| `max-params` | An arbitrary size limit; how to divide code is a design judgment |
| `max-statements` | An arbitrary size limit; how to divide code is a design judgment |
| `init-declarations` | Forces an initial value on every declaration, even one assigned in each branch that follows |
| `one-var` | Forces all of a scope's variables into one declaration; one declaration per variable is easier to read and change |
| `sort-keys` | Object key order often carries meaning (grouping, display order) |
| `sort-vars` | Declaration order often carries meaning |
| `object-shorthand` | Mixes shorthand (`{name}`) and `key: value` forms in object literals; explicit pairs read uniformly |
| `no-use-before-define` | Covered: `no-tdz` reports the uses that actually fail; calling a function declared later is safe and common |
| `no-await-in-loop` | Sequential `await` in a loop is often intended, for ordering or to limit concurrency |
| `no-bitwise` | Bitwise operators are legitimate for flags, hashing, and integer math |
| `no-continue` | `continue` is a clear way to skip an iteration |
| `no-plusplus` | `i++` is idiomatic |
| `no-ternary` | The conditional operator is idiomatic |
| `no-nested-ternary` | A chained conditional expression is a clear multi-way choice when formatted one case per line |
| `no-negated-condition` | `if (!ready) { ... } else { ... }` is often the natural order |
| `no-lonely-if` | An `if` alone in an `else` block sometimes reads better than `else if`, e.g. when the cases differ in kind |
| `no-implicit-coercion` | Short conversions like `!!value` and `+text` are idiomatic |
| `no-inline-comments` | A trailing comment is a legitimate way to annotate a line |
| `no-magic-numbers` | Flags nearly every numeric literal; named constants for every number hurt readability |
| `no-undefined` | `undefined` is clearer than `void 0`, and `no-shadow-restricted-names` already prevents shadowing it |
| `no-underscore-dangle` | A naming choice: leading underscores mark private-by-convention names and unused parameters |
| `prefer-named-capture-group` | Forces names on every regular expression group, noisy for short patterns |
| `require-unicode-regexp` | Forces the `u` or `v` flag on every regular expression, changing the meaning of existing patterns |
