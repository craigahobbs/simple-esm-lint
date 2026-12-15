# no-useless-assignment

[simple-esm-lint rules](#url=README.md)

Disallow variable assignments when the value is not used

This rule reports an assignment to a local variable whose value is never read - every path from the
assignment either reassigns the variable first or never reads it again. A useless assignment is
often a bug (the wrong variable was read or assigned) or leftover code.

The rule follows the control flow of the function, including branches, loops, `break` and
`continue`, `switch` fall through, and `try` statements. It doesn't report assignments inside a
`try` block, variables read from nested functions (which may run at any time), exported variables,
or variables that are never read (see [no-unused-vars](#url=no-unused-vars.md)).


## Incorrect

```javascript
export function getLevel(score) {
    let level = 'low';
    if (score > 90) {
        level = 'high';
    } else {
        level = 'medium';
    }
    return level;
}
```

```javascript
export function sum(values) {
    let total = 0;
    for (const value of values) {
        total += value;
    }
    total = 0;
    return values.length;
}
```


## Correct

```javascript
export function getLevel(score) {
    let level = 'low';
    if (score > 90) {
        level = 'high';
    } else if (score > 50) {
        level = 'medium';
    }
    return level;
}
```


## ESLint

This rule matches ESLint's
[no-useless-assignment](https://eslint.org/docs/latest/rules/no-useless-assignment). simple-esm-lint
follows the statement and expression structure of the function instead of ESLint's code path
analysis, which gives the same results in practice.
