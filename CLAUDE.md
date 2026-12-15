# CLAUDE.md

Notes for coding agents working in this repository.

## Overview

simple-esm-lint is a zero-dependency linter for JavaScript ES modules, published to npm as
`simple-esm-lint`. It is the linter that every javascript-build project runs for `make lint`. Entry
points: the CLI `bin/simple-esm-lint.js` (a shim that calls `main` in `lib/main.js`) and the package
export `lib/simpleEsmLint.js` (`lint`, `ruleNames`, `parse`, `ParseError`, `rules`).

## javascript-build

This is a [javascript-build](https://github.com/craigahobbs/javascript-build#readme) package. Read the javascript-build skill before running tests, lint, or coverage, changing the Makefile, adding or upgrading a dependency, optimizing or simplifying code, or preparing a release: [`../javascript-build/SKILL.md`](../javascript-build/SKILL.md) if that file exists, otherwise [https://raw.githubusercontent.com/craigahobbs/javascript-build/main/SKILL.md](https://raw.githubusercontent.com/craigahobbs/javascript-build/main/SKILL.md).

Local Makefile overrides:

- `SIMPLE_ESM_LINT_VERSION` — empty, so the published linter is not installed;
  `node_modules/.bin/simple-esm-lint` is a link to `bin/simple-esm-lint.js`, and `make lint` lints this
  package with its own working tree
- `LINT_ARGS` — adds `bin/` and `tools/` to the default `lib/ test/`
- `doc` — also copies `static/*` (the rule pages) into `build/doc/`

## Responsible Maintenance

This project follows [Responsible Maintenance](https://craigahobbs.github.io/responsible-maintenance/):
100% unit test coverage, minimal total dependencies, pedantic static analysis, and no unused code. The
javascript-build skill says how each is carried out here. After a meaningful code change, run its
profile-guided optimization loop and then its simplification loop.

## Architecture

- `lib/parser.js` — the JavaScript parser (`parse`, `ParseError`, source location helpers)
- `lib/ast.js` — visitor keys and AST traversal helpers
- `lib/scope.js` — scope analysis (`analyzeScopes`: `Scope`, `Variable`, `Reference`)
- `lib/flow.js` — control-flow helpers (can a statement complete, is a node reachable, jump targets)
- `lib/rules.js` — every rule. A rule is registered with `rule(name, description, create)`;
  `create(context)` returns a handlers object keyed by node type (a `:exit` suffix, as in `Program:exit`,
  runs on the way out)
- `lib/linter.js` — `lint(sourceText, options)`: parses, analyzes scopes (with the default, option, and
  `/* global */` comment globals), runs the rules' handlers in one AST traversal, then applies the directive
  comments. Parse and scope errors are messages with a null `ruleId`
- `lib/main.js` — the CLI `main(args, options)`: arguments, file collection, `--ignore-pattern` globs, the
  cross-file import resolver for `no-unresolved-import`, and the problems-by-rule summary
- `lib/globals.js` — **generated** by `tools/globals.js` from the `globals` package; don't edit it by hand.
  Regenerate with `node tools/globals.js > lib/globals.js`
- `static/rules/` — the published rule documentation: `README.md` (the index),
  `left-out-eslint-rules.md`, and one `<rule-name>.md` page per rule

Only `lib/main.js` imports Node.js modules. `lint` uses no file system or Node.js API (the README promises
that it runs in the browser) — keep it that way.

## Dependencies

There are no runtime dependencies (`package.json` has no `dependencies`), and the README says so — don't
add one. Development dependencies: `c8` and `jsdoc` (javascript-build's), and `globals`, which only
`tools/globals.js` uses. `engines` is Node.js `>=20`, which the README's Usage section also states.

## Adding or changing a rule

`test/testDocs.js` and `test/testRules.js` tie the rules, their tests, and their documentation together:

- The `rule(...)` calls in `lib/rules.js` are in alphabetical order by name, and names are unique.
- `ruleTests` in `test/testRules.js` (`[ruleName, source, expected "line:column message" strings]`) has, for
  every rule, at least one case that reports problems and one that reports none. `ruleRangeTests`
  (`"line:column-endLine:endColumn"` strings) has at least one case for every rule.
- `static/rules/README.md` has exactly one row per rule, `| [name](#url=name.md) | description |`, and the
  description is exactly the rule's `description` string.
- `static/rules/` has exactly one `<name>.md` page per rule. Its first line is `# <name>`, and it has a line
  that is exactly the rule's description and the line `[simple-esm-lint rules](#url=README.md)`.
- A rule page has `## Incorrect` and `## Correct` sections, each with at least one `javascript` code block.
  The test lints every block with only that rule: no block may have a parse error, every Incorrect block
  must report the rule, and no Correct block may. In examples, an import of `./missing.js` doesn't exist and
  any other relative module exports `format` and `parse`.
- `left-out-eslint-rules.md` must not list a rule that simple-esm-lint has — remove a rule's row there when
  implementing it.

Nothing tests the root `README.md`, so update it by hand: the rule counts (the total, and the "find errors"
and "readable and consistent" counts, which are the two tables of `static/rules/README.md`), the
Command-Line Options block (a copy of `usage` in `lib/main.js`), and the directive comment forms
(`rDirective` in `lib/linter.js` accepts the `simple-esm-lint-`, `eslint-`, and former `simple-lint-`
prefixes).

## Tests

The test files are `testParser.js`, `testLinter.js` (`lint` options, directives, the package exports),
`testRules.js`, `testMain.js`, and `testDocs.js`. `testMain.js` calls `main(args, {cwd, log})` on
files it writes to a temporary directory (`runMain`) — it does not spawn the CLI. `c8` measures `lib/` and
`test/` only, so keep logic out of `bin/` and `tools/`.
