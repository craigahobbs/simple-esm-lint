# no-new-wrappers

[simple-esm-lint rules](#url=README.md)

Disallow 'new' operators with the String, Number, and Boolean objects

This rule reports `new String(...)`, `new Number(...)`, and `new Boolean(...)`. These create wrapper
objects, not primitive values. A wrapper object has `typeof` "object", never equals another wrapper
with `===`, and is always truthy - even `new Boolean(false)`. Calling `String`, `Number`, or `Boolean`
without `new` converts a value to a primitive, which is almost always what was intended.

Only the global `String`, `Number`, and `Boolean` are reported.


## Incorrect

```javascript
const name = new String('Alice');
const count = new Number(input.value);
const isEnabled = new Boolean(settings.enabled);
```


## Correct

```javascript
const name = 'Alice';
const count = Number(input.value);
const isEnabled = Boolean(settings.enabled);
```


## ESLint

This rule matches ESLint's [no-new-wrappers](https://eslint.org/docs/latest/rules/no-new-wrappers).
