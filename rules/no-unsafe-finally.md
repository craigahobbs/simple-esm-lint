# no-unsafe-finally

[simple-esm-lint rules](#url=README.md)

Disallow control flow statements in finally blocks

This rule reports `return`, `throw`, `break`, and `continue` statements that jump out of a `finally`
block. A jump out of `finally` replaces whatever the `try` or `catch` block was doing: it discards
the value being returned, or silently swallows the exception being thrown.

Jumps that stay inside the `finally` block are allowed - for example, a `break` or `continue` for a
loop inside it. Statements in functions and classes nested in the `finally` block are also allowed.


## Incorrect

```javascript
function readConfig() {
    try {
        return JSON.parse(load());
    } finally {
        return {};
    }
}
```

```javascript
for (const file of files) {
    try {
        upload(file);
    } finally {
        continue;
    }
}
```


## Correct

```javascript
function readConfig() {
    try {
        return JSON.parse(load());
    } catch {
        return {};
    } finally {
        close();
    }
}
```

```javascript
try {
    save();
} finally {
    for (const handle of handles) {
        if (handle.closed) {
            continue;
        }
        handle.close();
    }
}
```


## ESLint

This rule matches ESLint's [no-unsafe-finally](https://eslint.org/docs/latest/rules/no-unsafe-finally).
