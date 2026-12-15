# consistent-return

[simple-esm-lint rules](#url=README.md)

Require return statements to either always or never specify values

This rule reports functions that return a value on some paths but not on others. The first `return`
statement in a function sets the expectation: if it returns a value, every `return` must return a
value and the end of the function must not be reachable (except in a constructor - a class
constructor or a function named with a capital letter); if it returns nothing, no `return` may
return a value. A function that falls off the end returns `undefined`, which is usually a missing
case that the caller doesn't expect.

Functions that never return a value, using only `return;` or no `return` at all, aren't reported.
`return undefined;` counts as returning a value. Each function, including arrow functions with
block bodies, is checked separately from the functions nested within it.


## Incorrect

```javascript
function findUser(users, id) {
    for (const user of users) {
        if (user.id === id) {
            return user;
        }
    }
}
```

```javascript
function parsePort(text) {
    const port = Number(text);
    if (Number.isNaN(port)) {
        return;
    }
    return port;
}
```


## Correct

```javascript
function findUser(users, id) {
    for (const user of users) {
        if (user.id === id) {
            return user;
        }
    }
    return null;
}
```

```javascript
function parsePort(text) {
    const port = Number(text);
    if (Number.isNaN(port)) {
        return null;
    }
    return port;
}
```

```javascript
function save(record) {
    if (!record.changed) {
        return;
    }
    record.write();
}
```


## ESLint

This rule matches ESLint's [consistent-return](https://eslint.org/docs/latest/rules/consistent-return),
with `return undefined;` treated as returning a value.
