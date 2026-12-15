# no-unused-labels

[simple-esm-lint rules](#url=README.md)

Disallow unused labels

This rule reports a label that no `break` or `continue` statement in its body refers to. An unused
label is clutter, and it often means a `break` or `continue` was meant to use the label but doesn't -
for example, an unlabeled `break` that exits only the inner loop. Jumps inside nested functions
don't count, since they can't refer to the label.


## Incorrect

```javascript
search: for (const row of grid) {
    for (const cell of row) {
        if (cell === target) {
            break;
        }
    }
}
```


## Correct

```javascript
search: for (const row of grid) {
    for (const cell of row) {
        if (cell === target) {
            break search;
        }
    }
}
```


## ESLint

This rule matches ESLint's [no-unused-labels](https://eslint.org/docs/latest/rules/no-unused-labels).
