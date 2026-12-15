# prefer-exponentiation-operator

[simple-esm-lint rules](#url=README.md)

Disallow the use of `Math.pow` in favor of the `**` operator

This rule reports calls to `Math.pow()`. The `**` operator does the same thing and reads like the
math it expresses.

The rule also finds `Math.pow` through `window`, `globalThis`, `self`, and aliases such as
`const {pow} = Math`. It doesn't report a local variable named `Math`.


## Incorrect

```javascript
const area = Math.pow(radius, 2) * Math.PI;
```

```javascript
const {pow} = Math;
const volume = pow(side, 3);
```


## Correct

```javascript
const area = radius ** 2 * Math.PI;
const volume = side ** 3;
```


## ESLint

This rule matches ESLint's
[prefer-exponentiation-operator](https://eslint.org/docs/latest/rules/prefer-exponentiation-operator).
