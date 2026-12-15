# no-duplicate-imports

[simple-esm-lint rules](#url=README.md)

Disallow duplicate module imports

This rule reports an `import` declaration of a module that an earlier `import` declaration in the
same file already imports. Importing everything from a module in one declaration keeps the
module's dependencies in one place and makes them easier to read.

Module specifiers are compared exactly as written. `export ... from` declarations aren't counted.


## Incorrect

```javascript
import {readFile} from 'node:fs/promises';
import {writeFile} from 'node:fs/promises';
```


## Correct

```javascript
import {readFile, writeFile} from 'node:fs/promises';
```


## ESLint

This rule matches ESLint's [no-duplicate-imports](https://eslint.org/docs/latest/rules/no-duplicate-imports),
with re-exports not checked.
