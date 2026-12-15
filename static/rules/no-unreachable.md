# no-unreachable

[simple-esm-lint rules](#url=README.md)

Disallow unreachable code

This rule reports statements that can never run because the statement before them always leaves
the block: `return`, `throw`, `break`, or `continue`, an `if`/`else` whose branches all leave, a
`switch` with a `default` whose cases all leave, a `try` that can't complete, or an infinite loop
(`while (true)` or `for (;;)`) with no `break`. Unreachable code is often a statement placed after a
`return` by mistake, or a sign that the control flow isn't what the author thought.

The unreachable statements of a block are reported together, once. Function declarations, empty
statements, and `var` declarations without an initializer are ignored, since they are hoisted and
have an effect even when unreachable.


## Incorrect

```javascript
function findUser(users, id) {
    for (const user of users) {
        if (user.id === id) {
            return user;
            console.log('Found', user);
        }
    }
    return null;
}
```

```javascript
function parseConfig(text) {
    try {
        return JSON.parse(text);
    } catch {
        throw new Error('Invalid configuration');
    }
    console.log('Parsed configuration');
}
```

```javascript
function poll() {
    while (true) {
        check();
    }
    cleanup();
}
```


## Correct

```javascript
function findUser(users, id) {
    for (const user of users) {
        if (user.id === id) {
            console.log('Found', user);
            return user;
        }
    }
    return null;
}
```

```javascript
// A hoisted function declaration after a return is allowed
function getTotal(items) {
    return sum(items);

    function sum(values) {
        return values.reduce((total, value) => total + value, 0);
    }
}
```


## ESLint

This rule matches ESLint's [no-unreachable](https://eslint.org/docs/latest/rules/no-unreachable).
