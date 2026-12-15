# preserve-caught-error

[simple-esm-lint rules](#url=README.md)

Disallow losing originally caught error when re-throwing custom errors

This rule reports throwing a new built-in error (`Error`, `TypeError`, `AggregateError`, and so on)
inside a `catch` clause without attaching the caught error as its `cause`. Without the `cause`, the
original error and its stack trace are lost, which makes the failure much harder to debug.

It also reports a `cause` that isn't the caught error, a caught error that is destructured (part of
it is lost), and a `cause` whose name is shadowed by a closer declaration. A `catch` clause without
a parameter, and options that can't be checked (a variable or spread), are allowed.


## Incorrect

```javascript
try {
    config = JSON.parse(text);
} catch (error) {
    throw new Error('Invalid configuration');
}
```

```javascript
try {
    config = JSON.parse(text);
} catch ({message}) {
    throw new Error(`Invalid configuration: ${message}`);
}
```


## Correct

```javascript
try {
    config = JSON.parse(text);
} catch (error) {
    throw new Error('Invalid configuration', {'cause': error});
}
```


## ESLint

This rule matches ESLint's [preserve-caught-error](https://eslint.org/docs/latest/rules/preserve-caught-error)
with the catch parameter not required (`requireCatchParameter: false`) and no additional error
classes (`errorClassNames: []`).
