# no-useless-call

[simple-esm-lint rules](#url=README.md)

Disallow unnecessary calls to `.call()` and `.apply()`

This rule reports `.call()` and `.apply()` calls that could be written as a normal function call.
That's the case when the `this` argument is the function's own object (`obj.method.call(obj, ...)`),
or `null` or `undefined` for a plain function. The rule reports `.apply()` only when its arguments
are an array literal.

A normal call is easier to read and doesn't hide the arguments behind an extra layer.


## Incorrect

```javascript
const total = sum.call(undefined, 1, 2);
```

```javascript
const name = user.getName.call(user);
```

```javascript
const max = Math.max.apply(Math, [width, height]);
```


## Correct

```javascript
const total = sum(1, 2);
const name = user.getName();
const max = Math.max(width, height);
const text = Array.prototype.join.call(list, ', ');
const result = handler.call(context, event);
```


## ESLint

This rule matches ESLint's [no-useless-call](https://eslint.org/docs/latest/rules/no-useless-call).
