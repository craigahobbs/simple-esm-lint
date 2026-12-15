# no-self-compare

[simple-esm-lint rules](#url=README.md)

Disallow comparisons where both sides are exactly the same

This rule reports a comparison (`==`, `!=`, `===`, `!==`, `<`, `>`, `<=`, or `>=`) whose two sides are
the same code, such as `value === value` or `items[ix] >= items[ix]`. The result is always the same,
so the comparison is usually a typo for a different name or index.

Comparing a value to itself to test for `NaN` (`value !== value`) is also reported - use
`Number.isNaN(value)` instead, which says what it means. The sides are compared token by token,
ignoring whitespace and comments, so `next() === next()` is reported too.


## Incorrect

```javascript
if (value !== value) {
    value = 0;
}
```

```javascript
const isSorted = items.every((item, ix) => ix === 0 || items[ix] >= items[ix]);
```


## Correct

```javascript
if (Number.isNaN(value)) {
    value = 0;
}
```

```javascript
const isSorted = items.every((item, ix) => ix === 0 || items[ix - 1] <= item);
```


## ESLint

This rule matches ESLint's [no-self-compare](https://eslint.org/docs/latest/rules/no-self-compare).
