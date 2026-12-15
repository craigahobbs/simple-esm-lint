# no-array-constructor

[simple-esm-lint rules](#url=README.md)

Disallow `Array` constructors

This rule reports calls to the global `Array` function, with or without `new`, unless it is called
with a single non-spread argument. An array literal is shorter and clearer, and it avoids the
`Array` constructor's surprising special case: `new Array(3)` makes an empty array of length 3,
while `new Array(3, 4)` makes the array `[3, 4]`.

A single argument is allowed because it creates a sparse array of a given length, which an array
literal can't express.


## Incorrect

```javascript
const names = new Array();
const sizes = Array('small', 'medium', 'large');
```


## Correct

```javascript
const names = [];
const sizes = ['small', 'medium', 'large'];
const slots = new Array(count);
```


## ESLint

This rule matches ESLint's [no-array-constructor](https://eslint.org/docs/latest/rules/no-array-constructor).
