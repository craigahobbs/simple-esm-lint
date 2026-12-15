# no-duplicate-case

[simple-esm-lint rules](#url=README.md)

Disallow duplicate case labels

This rule reports a `case` label whose expression is the same as an earlier `case` label in the
same `switch`. Only the first matching case runs, so the duplicate is dead code, usually a
copy-paste error.

Expressions are compared by their syntax, ignoring whitespace, comments, and parentheses, so
`case a.b:` matches a later `case a.b:` and `case 1 + 1:` matches `case 1+1:`.


## Incorrect

```javascript
switch (key) {
case 'ArrowUp':
    moveUp();
    break;
case 'ArrowDown':
    moveDown();
    break;
case 'ArrowUp':
    moveLeft();
    break;
default:
    break;
}
```


## Correct

```javascript
switch (key) {
case 'ArrowUp':
    moveUp();
    break;
case 'ArrowDown':
    moveDown();
    break;
case 'ArrowLeft':
    moveLeft();
    break;
default:
    break;
}
```


## ESLint

This rule matches ESLint's [no-duplicate-case](https://eslint.org/docs/latest/rules/no-duplicate-case).
