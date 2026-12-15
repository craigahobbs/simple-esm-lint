# no-useless-catch

[simple-esm-lint rules](#url=README.md)

Disallow unnecessary `catch` clauses

This rule reports a `catch` clause whose first statement rethrows the caught error unchanged. Such
a clause has no effect - the error would propagate the same way without it. If the `try` statement
has no `finally` block, the whole `try` statement is reported, since the `try` wrapper is useless
too.

A `catch` clause that does something before rethrowing, or that throws a different error, is
allowed.


## Incorrect

```javascript
try {
    saveSettings(settings);
} catch (error) {
    throw error;
}
```

```javascript
try {
    saveSettings(settings);
} catch (error) {
    throw error;
} finally {
    closeDialog();
}
```


## Correct

```javascript
saveSettings(settings);
```

```javascript
try {
    saveSettings(settings);
} catch (error) {
    console.error('Failed to save settings');
    throw error;
} finally {
    closeDialog();
}
```


## ESLint

This rule matches ESLint's [no-useless-catch](https://eslint.org/docs/latest/rules/no-useless-catch).
