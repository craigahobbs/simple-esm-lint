# yoda

[simple-esm-lint rules](#url=README.md)

Require or disallow "Yoda" conditions

This rule reports comparisons with a literal on the left side and a non-literal on the right, such
as `'admin' === role`. These "Yoda" conditions read backwards. Writing the variable first, as in
`role === 'admin'`, matches how the comparison is spoken.

Literals include strings, numbers, negative numbers such as `-1`, `null`, booleans, regular
expressions, and template literals without expressions. Comparisons between two literals are
allowed.


## Incorrect

```javascript
if ('admin' === role) {
    grantAccess();
}
```

```javascript
while (0 < count) {
    count -= 1;
}
```


## Correct

```javascript
if (role === 'admin') {
    grantAccess();
}
```

```javascript
while (count > 0) {
    count -= 1;
}
```


## ESLint

This rule matches ESLint's [yoda](https://eslint.org/docs/latest/rules/yoda) with the `never`
option, and the `exceptRange` and `onlyEquality` options off: range tests such as
`0 <= x && x < 10` are also reported.
