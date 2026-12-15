# no-labels

[simple-esm-lint rules](#url=README.md)

Disallow labeled statements

This rule reports labeled statements, and `break` and `continue` statements that use a label.
Labeled jumps are a form of `goto` that make control flow hard to follow. Extracting the loop into a
function and using `return` is usually clearer.

Unlabeled `break` and `continue` statements are allowed.


## Incorrect

```javascript
outer: for (const row of rows) {
    for (const cell of row) {
        if (cell === target) {
            break outer;
        }
    }
}
```


## Correct

```javascript
function findCell(rows, target) {
    for (const row of rows) {
        for (const cell of row) {
            if (cell === target) {
                return cell;
            }
        }
    }
    return null;
}
```


## ESLint

This rule matches ESLint's [no-labels](https://eslint.org/docs/latest/rules/no-labels) with the
`allowLoop` and `allowSwitch` options off: labels are reported on all statements, including loops
and `switch` statements.
