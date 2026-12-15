# no-var

[simple-esm-lint rules](#url=README.md)

Require 'let' or 'const' instead of 'var'

This rule reports `var` declarations. A `var` is scoped to the whole function rather than the block
it is declared in, it can be redeclared, and it can be used before its declaration, where it is
silently `undefined`. `let` and `const` are block-scoped, can't be redeclared, and throw if used
before their declaration, so mistakes show up right away. Use `const` for variables that are never
reassigned, and `let` for the rest.


## Incorrect

```javascript
var count = 0;
for (var ix = 0; ix < items.length; ix++) {
    count += items[ix].quantity;
}
```


## Correct

```javascript
let count = 0;
for (let ix = 0; ix < items.length; ix++) {
    count += items[ix].quantity;
}
const total = count;
```


## ESLint

This rule matches ESLint's [no-var](https://eslint.org/docs/latest/rules/no-var).
