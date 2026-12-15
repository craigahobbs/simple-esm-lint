# require-await

[simple-esm-lint rules](#url=README.md)

Disallow async functions which have no `await` expression

This rule reports `async` functions, methods, and arrow functions that contain no `await`
expression, `for await` loop, or `await using` declaration. An `async` function without `await` is often a refactoring leftover
or a missing `await`, and it needlessly wraps its result in a promise.

An `await` in a nested function doesn't count for the outer function. Async generators and empty
async functions are allowed.


## Incorrect

```javascript
async function loadConfig() {
    return JSON.parse(text);
}
```

```javascript
const save = async (record) => {
    database.insert(record);
};
```


## Correct

```javascript
async function loadConfig(url) {
    const response = await fetch(url);
    return response.json();
}
```

```javascript
function loadConfig() {
    return JSON.parse(text);
}

const noop = async () => {};
```


## ESLint

This rule matches ESLint's [require-await](https://eslint.org/docs/latest/rules/require-await).
