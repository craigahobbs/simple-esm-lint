# no-async-promise-executor

[simple-esm-lint rules](#url=README.md)

Disallow using an async function as a Promise executor

This rule reports `new Promise(executor)` where the executor is an `async` function or arrow
function. If an async executor throws, the error rejects the executor's own promise, not the
`Promise` being constructed, so the error is lost and the new promise may never settle. And if the
executor needs `await`, the `Promise` wrapper is usually unnecessary: an async function already
returns a promise.

Only the global `Promise` is checked.


## Incorrect

```javascript
const data = new Promise(async (resolve, reject) => {
    const response = await fetch(url);
    resolve(response.json());
});
```


## Correct

```javascript
async function loadData() {
    const response = await fetch(url);
    return response.json();
}
const data = loadData();
```

```javascript
const delay = new Promise((resolve) => {
    setTimeout(resolve, 1000);
});
```


## ESLint

This rule matches ESLint's [no-async-promise-executor](https://eslint.org/docs/latest/rules/no-async-promise-executor).
