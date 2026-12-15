# eqeqeq

[simple-esm-lint rules](#url=README.md)

Require the use of '===' and '!=='

This rule reports every use of `==` and `!=`. These operators convert their operands before
comparing, with surprising results: `'' == 0` and `'0' == false` are both true. `===` and `!==`
compare without conversion, so the result is what the code says.

There are no exceptions, including comparisons with `null` and `typeof` comparisons. To test for
both `null` and `undefined`, compare against each explicitly.


## Incorrect

```javascript
if (count == 0) {
    showEmptyMessage();
}
if (value != null) {
    render(value);
}
```


## Correct

```javascript
if (count === 0) {
    showEmptyMessage();
}
if (value !== null && value !== undefined) {
    render(value);
}
```


## ESLint

This rule matches ESLint's [eqeqeq](https://eslint.org/docs/latest/rules/eqeqeq) with the `always`
option, so comparisons with `null` are reported too.
