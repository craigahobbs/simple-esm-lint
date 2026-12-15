# no-cond-assign

[simple-esm-lint rules](#url=README.md)

Disallow assignment operators in conditional expressions (unless parenthesized)

This rule reports an assignment used as the condition of an `if`, `while`, `do...while`, or `for`
statement, or of a `? :` expression. An assignment in a condition is often a typo for a comparison:
`if (user = admin)` assigns and then tests the assigned value.

To show that an assignment is intended, wrap it in an extra pair of parentheses, as in
`while ((match = pattern.exec(text)))`. The condition of a `? :` expression needs two extra pairs.
Assignments nested deeper in a condition, such as `x && (y = z)`, aren't reported.


## Incorrect

```javascript
if (user.role = 'admin') {
    showAdminPanel();
}
```

```javascript
let match;
while (match = pattern.exec(text)) {
    matches.push(match[0]);
}
```


## Correct

```javascript
if (user.role === 'admin') {
    showAdminPanel();
}
```

```javascript
let match;
while ((match = pattern.exec(text))) {
    matches.push(match[0]);
}
```


## ESLint

This rule matches ESLint's [no-cond-assign](https://eslint.org/docs/latest/rules/no-cond-assign) with
the `except-parens` option.
