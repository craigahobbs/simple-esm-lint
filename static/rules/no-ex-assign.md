# no-ex-assign

[simple-esm-lint rules](#url=README.md)

Disallow reassigning exceptions in catch clauses

This rule reports assignments to a `catch` clause's exception parameter, including names bound by
destructuring the exception. Reassigning the exception loses the original error, which makes
failures harder to diagnose, and code later in the block may expect the original value.

Changing a property of the exception, such as `error.message`, is allowed.


## Incorrect

```javascript
try {
    await upload(file);
} catch (error) {
    error = new Error(`Upload failed: ${file.name}`);
    throw error;
}
```


## Correct

```javascript
try {
    await upload(file);
} catch (error) {
    throw new Error(`Upload failed: ${file.name}`, {cause: error});
}
```


## ESLint

This rule matches ESLint's [no-ex-assign](https://eslint.org/docs/latest/rules/no-ex-assign).
