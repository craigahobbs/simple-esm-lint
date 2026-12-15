# no-undef-init

[simple-esm-lint rules](#url=README.md)

Disallow initializing variables to `undefined`

This rule reports `let` and `var` declarations initialized to `undefined`. A variable declared
without an initializer is already `undefined`, so the initializer is redundant noise.

`const` declarations are allowed, since they require an initializer. Nothing is reported where
`undefined` is shadowed by a local variable or parameter.


## Incorrect

```javascript
let selected = undefined;
```


## Correct

```javascript
let selected;
const missing = undefined;
```


## ESLint

This rule matches ESLint's [no-undef-init](https://eslint.org/docs/latest/rules/no-undef-init).
