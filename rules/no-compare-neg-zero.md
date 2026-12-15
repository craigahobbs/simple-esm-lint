# no-compare-neg-zero

[simple-esm-lint rules](#url=README.md)

Disallow comparing against -0

This rule reports comparisons against `-0` with `==`, `!=`, `===`, `!==`, `<`, `>`, `<=`, or `>=`.
These operators treat `-0` and `0` as equal, so `x === -0` is also true when `x` is `0`. To test
for negative zero specifically, use `Object.is(x, -0)`.


## Incorrect

```javascript
if (offset === -0) {
    reset();
}
```


## Correct

```javascript
if (Object.is(offset, -0)) {
    reset();
}
```

```javascript
if (offset === 0) {
    reset();
}
```


## ESLint

This rule matches ESLint's [no-compare-neg-zero](https://eslint.org/docs/latest/rules/no-compare-neg-zero).
