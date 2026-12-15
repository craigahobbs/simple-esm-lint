# no-unresolved-import

[simple-lint rules](#url=README.md)

Disallow importing modules or names that do not exist

This rule reports a relative import of a module that doesn't exist, and an import of a name that
the module doesn't export. Both fail when the module loads, so these are easy mistakes to ship when
a file is renamed or an export is removed.

The rule checks relative module paths (starting with `./` or `../`) in `import` declarations,
`export ... from` and `export * from` declarations, and `import()` calls with a string literal path.
It reports named imports, default imports, and re-exported names that the module doesn't export. A
query string or hash in the path (`./data.js?v=2`) is ignored.

Package imports (`'lit'`, `'node:fs'`) and root-relative paths (`'/lib/app.js'`) are not checked.
Paths are resolved as browsers and Node.js resolve them, so a path must include the file extension.
If your bundler resolves paths without extensions, disable this rule. A namespace import (`import * as util`)
is checked only for the module's existence, not for the names used through it. A module's exports are found from its `export` declarations, following
`export * from` to other relative modules. If they can't be determined - for example, for a JSON
file, a module with a parsing error, or a module that re-exports `*` from a package - only the
module's existence is checked.

The simple-lint command line resolves modules from the file system. When simple-lint is used through
its API, this rule runs only if the `resolveImport` option is given.


## Incorrect

```javascript
import {format, stringify} from './util.js';
```

```javascript
import util from './util.js';
```

```javascript
import {helper} from './missing.js';
```

```javascript
export {format, render} from './util.js';
```

```javascript
const plugin = await import('./missing.js');
```


## Correct

```javascript
import * as util from './util.js';
import {format, parse} from './util.js';
import {html} from 'lit';
```

```javascript
export {format} from './util.js';
export * from './util.js';
```


## ESLint

simple-lint adds this rule. ESLint's core rules don't check imports against the file system - the
closest are the [import/no-unresolved](https://github.com/import-js/eslint-plugin-import/blob/main/docs/rules/no-unresolved.md)
and [import/named](https://github.com/import-js/eslint-plugin-import/blob/main/docs/rules/named.md)
rules of the eslint-plugin-import plugin.
