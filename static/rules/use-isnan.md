# use-isnan

[simple-esm-lint rules](#url=README.md)

Require calls to isNaN() when checking for NaN

This rule reports comparisons with `NaN` or `Number.NaN` using `==`, `!=`, `===`, `!==`, `<`, `>`,
`<=`, or `>=`. `NaN` is not equal to anything, including itself, so `value === NaN` is always false
and `value !== NaN` is always true. Use `Number.isNaN(value)` instead.

For the same reason, the rule reports `switch (NaN)` and `case NaN:`, which can never match. It
doesn't report `indexOf(NaN)` or `lastIndexOf(NaN)`.


## Incorrect

```javascript
const count = Number(input);
if (count === NaN) {
    showError('Not a number');
}
```

```javascript
switch (value) {
case NaN:
    showError('Not a number');
    break;
default:
    show(value);
}
```


## Correct

```javascript
const count = Number(input);
if (Number.isNaN(count)) {
    showError('Not a number');
}
```

```javascript
if (Number.isNaN(value)) {
    showError('Not a number');
} else {
    show(value);
}
```


## ESLint

This rule matches ESLint's [use-isnan](https://eslint.org/docs/latest/rules/use-isnan), with `switch`
and `case` checked (`enforceForSwitchCase`) and `indexOf` not checked (`enforceForIndexOf` off).
