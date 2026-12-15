# no-global-assign

[simple-esm-lint rules](#url=README.md)

Disallow assignments to read-only global variables

This rule reports assignments to read-only global variables, including increments, destructuring
assignments, and `for...in` or `for...of` targets. The read-only globals are the ECMAScript
built-ins, such as `Object`, `Promise`, `Math`, `undefined`, and `NaN`, and most browser globals,
such as `window`, `document`, `console`, and `name`. Replacing a built-in breaks all other code
that uses it, and assigning to some of them throws a `TypeError`.

Writable browser globals, such as `location` and `onload`, may be assigned. So may local variables
that shadow a global.


## Incorrect

```javascript
Promise = CustomPromise;
```

```javascript
console = {log() {}, error() {}};
```


## Correct

```javascript
const MyPromise = CustomPromise;
```

```javascript
const logger = {log() {}, error() {}};
onload = () => logger.log('loaded');
```


## ESLint

This rule matches ESLint's [no-global-assign](https://eslint.org/docs/latest/rules/no-global-assign)
with no exceptions.
