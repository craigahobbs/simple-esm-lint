# no-proto

[simple-esm-lint rules](#url=README.md)

Disallow the use of the `__proto__` property

This rule reports reading or writing the `__proto__` property (`obj.__proto__` or
`obj['__proto__']`). The property is deprecated, and it doesn't exist on objects that don't inherit
from `Object.prototype`. Use `Object.getPrototypeOf` and `Object.setPrototypeOf` instead.

The `__proto__` key in an object literal (`{__proto__: base}`) is standard syntax and is allowed.


## Incorrect

```javascript
const parent = child.__proto__;
```

```javascript
widget.__proto__ = basePrototype;
```


## Correct

```javascript
const parent = Object.getPrototypeOf(child);
Object.setPrototypeOf(widget, basePrototype);
const config = {__proto__: defaults, debug: true};
```


## ESLint

This rule matches ESLint's [no-proto](https://eslint.org/docs/latest/rules/no-proto).
