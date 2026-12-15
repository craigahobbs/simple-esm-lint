# valid-typeof

[simple-esm-lint rules](#url=README.md)

Enforce comparing typeof expressions against valid strings

This rule reports comparing a `typeof` expression, with `==`, `!=`, `===`, or `!==`, to a string
that `typeof` never returns, such as `typeof value === 'strnig'`. A misspelled type name makes the
comparison always false (or always true for `!==`), with no error at run time. The valid strings are
`bigint`, `boolean`, `function`, `number`, `object`, `string`, `symbol`, and `undefined`.

The rule checks string literals and template literals without placeholders. It also reports
comparisons to the global `undefined` (instead of the string `'undefined'`) and to other literals,
like `null` and numbers, which `typeof` never returns. Comparisons to variables and other
expressions are not checked.


## Incorrect

```javascript
if (typeof value === 'strnig') {
    value = value.trim();
}
```

```javascript
if (typeof callback !== undefined) {
    callback();
}
```

```javascript
const isMissing = typeof result === null;
```


## Correct

```javascript
if (typeof value === 'string') {
    value = value.trim();
}
```

```javascript
if (typeof callback !== 'undefined') {
    callback();
}
```

```javascript
const isMissing = result === null;
const isSameType = typeof first === typeof second;
```


## ESLint

This rule matches ESLint's [valid-typeof](https://eslint.org/docs/latest/rules/valid-typeof), with
comparisons to non-literal values allowed (`requireStringLiterals` off).
