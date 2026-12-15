# no-object-constructor

[simple-esm-lint rules](#url=README.md)

Disallow calls to the `Object` constructor without an argument

This rule reports calls to the global `Object` function, with or without `new`, that pass no
arguments. The object literal `{}` is shorter, clearer, and can't be affected by a shadowed or
reassigned `Object`.

Calls with an argument are allowed, since `Object(value)` converts a value to an object.


## Incorrect

```javascript
const options = new Object();
const cache = Object();
```


## Correct

```javascript
const options = {};
const boxed = Object(value);
const empty = Object.create(null);
```


## ESLint

This rule matches ESLint's [no-object-constructor](https://eslint.org/docs/latest/rules/no-object-constructor).
