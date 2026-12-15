# prefer-spread

[simple-esm-lint rules](#url=README.md)

Require spread operators instead of `.apply()`

This rule reports `.apply()` calls with a variable argument list where the `this` argument is the
function's own object (or `null` or `undefined` for a plain function). Spread syntax
(`fn(...args)`) passes the arguments without restating `this`.

Calls that pass a different `this` value are allowed, since spread can't express them.


## Incorrect

```javascript
const largest = Math.max.apply(Math, values);
```

```javascript
logger.apply(null, messages);
```


## Correct

```javascript
const largest = Math.max(...values);
logger(...messages);
handler.apply(context, events);
```


## ESLint

This rule matches ESLint's [prefer-spread](https://eslint.org/docs/latest/rules/prefer-spread).
