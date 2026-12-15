# prefer-object-has-own

[simple-esm-lint rules](#url=README.md)

Disallow use of `Object.prototype.hasOwnProperty.call()` and prefer use of `Object.hasOwn()`

This rule reports calls to `hasOwnProperty.call()` on `Object.prototype`, `Object`, or `{}`.
`Object.hasOwn()` does the same check, is shorter, and is meant for exactly this purpose.

The rule doesn't report code where `Object` is a local variable.


## Incorrect

```javascript
if (Object.prototype.hasOwnProperty.call(config, 'debug')) {
    enableDebug();
}
```

```javascript
const hasName = {}.hasOwnProperty.call(user, 'name');
```


## Correct

```javascript
if (Object.hasOwn(config, 'debug')) {
    enableDebug();
}
const hasName = Object.hasOwn(user, 'name');
```


## ESLint

This rule matches ESLint's [prefer-object-has-own](https://eslint.org/docs/latest/rules/prefer-object-has-own).
