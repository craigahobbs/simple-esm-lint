# prefer-promise-reject-errors

[simple-esm-lint rules](#url=README.md)

Require using Error objects as Promise rejection reasons

This rule reports rejecting a promise with a value that can't be an `Error`: calls to
`Promise.reject(...)`, and calls to the `reject` parameter of a `new Promise((resolve, reject) => ...)`
executor. Code that handles a rejection expects an `Error`, with a `message` and a stack trace showing
where the problem happened - a string or object rejection reason has neither.

Values that can't be an `Error` include literals, template literals, object and array literals, and
arithmetic. A missing argument, `undefined`, `void 0`, and spread arguments are also reported.
Variables, property accesses, calls, and `new` expressions are allowed, since they may be `Error`
objects. Only the global `Promise` is checked.


## Incorrect

```javascript
function loadUser(id) {
    if (!id) {
        return Promise.reject('Missing user ID');
    }
    return fetchUser(id);
}
```

```javascript
const timeout = new Promise((resolve, reject) => {
    setTimeout(() => reject(), 5000);
});
```


## Correct

```javascript
function loadUser(id) {
    if (!id) {
        return Promise.reject(new Error('Missing user ID'));
    }
    return fetchUser(id);
}
```

```javascript
const timeout = new Promise((resolve, reject) => {
    setTimeout(() => reject(new Error('Timed out')), 5000);
});
```


## ESLint

This rule matches ESLint's
[prefer-promise-reject-errors](https://eslint.org/docs/latest/rules/prefer-promise-reject-errors),
with rejection without a reason reported (`allowEmptyReject` off).
