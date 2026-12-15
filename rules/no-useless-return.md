# no-useless-return

[simple-esm-lint rules](#url=README.md)

Disallow redundant return statements

This rule reports a `return;` statement (without a value) that has no effect - removing it wouldn't
change what the function does, because no other statement would run before the function ends. A
redundant `return` is noise, and can suggest to a reader that code follows when it doesn't.

A `return;` inside a loop or a `finally` block is allowed, as is one that exits early before more
statements (including statements in a following `switch` case that it would otherwise fall into).


## Incorrect

```javascript
function save(item) {
    store.put(item);
    return;
}
```

```javascript
function update(item) {
    if (item.locked) {
        return;
    }
}
```


## Correct

```javascript
function save(item) {
    store.put(item);
}
```

```javascript
function update(item) {
    if (item.locked) {
        return;
    }
    store.put(item);
}
```


## ESLint

This rule matches ESLint's [no-useless-return](https://eslint.org/docs/latest/rules/no-useless-return).
simple-esm-lint follows the statement structure of the function instead of ESLint's code path analysis,
which gives the same results in practice.
