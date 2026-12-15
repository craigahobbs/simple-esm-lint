# symbol-description

[simple-esm-lint rules](#url=README.md)

Require symbol descriptions

This rule reports calls to the global `Symbol` function without a description argument. The
description appears when a symbol is converted to a string or shown in a debugger, so an
undescribed symbol is hard to identify.


## Incorrect

```javascript
const privateState = Symbol();
```


## Correct

```javascript
const privateState = Symbol('privateState');
```


## ESLint

This rule matches ESLint's [symbol-description](https://eslint.org/docs/latest/rules/symbol-description).
