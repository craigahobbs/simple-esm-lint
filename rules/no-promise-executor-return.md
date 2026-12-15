# no-promise-executor-return

[simple-esm-lint rules](#url=README.md)

Disallow returning values from Promise executor functions

This rule reports returning a value from the executor function passed to `new Promise()` - a
`return` with a value, or an arrow function with an expression body. The `Promise` constructor
ignores the executor's return value, so returning a value usually means the author meant to call
`resolve` or `reject`, or confused the executor with a `then` callback.

A plain `return;` to exit the executor early is allowed. Returning `void` expressions is reported
too.


## Incorrect

```javascript
const delay = new Promise((resolve) => setTimeout(resolve, 100));
```

```javascript
const value = new Promise((resolve, reject) => {
    if (cache.has(key)) {
        return resolve(cache.get(key));
    }
    load(key, resolve, reject);
});
```


## Correct

```javascript
const delay = new Promise((resolve) => {
    setTimeout(resolve, 100);
});
```

```javascript
const value = new Promise((resolve, reject) => {
    if (cache.has(key)) {
        resolve(cache.get(key));
        return;
    }
    load(key, resolve, reject);
});
```


## ESLint

This rule matches ESLint's
[no-promise-executor-return](https://eslint.org/docs/latest/rules/no-promise-executor-return) with
`void` return values disallowed (`allowVoid: false`).
