# no-else-return

[simple-esm-lint rules](#url=README.md)

Disallow `else` blocks after `return` statements in `if` statements

This rule reports the final `else` of an `if` (or `if`-`else if`) chain when every branch before it
returns. The `else` is redundant - its code can follow the `if` statement without the extra
nesting, which keeps the main path of a function at the top level.

A branch "returns" if it is a `return` statement, or a block containing a `return` statement or an
`if`-`else` whose branches both end with `return`. `else if` branches are allowed, so a chain is only
reported when it ends with a plain `else`. Only `if` statements in a statement list (not, for
example, the body of another `if` without braces) are checked.


## Incorrect

```javascript
function getLabel(count) {
    if (count === 1) {
        return 'item';
    } else {
        return 'items';
    }
}
```

```javascript
function getSign(value) {
    if (value > 0) {
        return 1;
    } else if (value < 0) {
        return -1;
    } else {
        return 0;
    }
}
```


## Correct

```javascript
function getLabel(count) {
    if (count === 1) {
        return 'item';
    }
    return 'items';
}
```

```javascript
function getSign(value) {
    if (value > 0) {
        return 1;
    } else if (value < 0) {
        return -1;
    }
    return 0;
}
```


## ESLint

This rule matches ESLint's [no-else-return](https://eslint.org/docs/latest/rules/no-else-return)
with `else if` allowed (`allowElseIf: true`).
