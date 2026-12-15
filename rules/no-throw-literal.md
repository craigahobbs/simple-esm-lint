# no-throw-literal

[simple-esm-lint rules](#url=README.md)

Disallow throwing literals as exceptions

This rule reports `throw` with a value that can't be an `Error` object: a string, number, template
literal, object or array literal, arithmetic expression, `this`, `null`, `void`, and so on. It also
reports `throw undefined`. Throw an `Error` instead - it records a stack trace showing where the
problem happened, and code that catches it can rely on `error.message`.

Values that could be an `Error` are allowed: variables, property accesses, calls, `new`
expressions, `await`, and logical or conditional expressions that may produce one of these.


## Incorrect

```javascript
function parseAge(text) {
    const age = Number(text);
    if (Number.isNaN(age)) {
        throw `Invalid age: ${text}`;
    }
    return age;
}
```

```javascript
throw {code: 404, message: 'Not found'};
```


## Correct

```javascript
function parseAge(text) {
    const age = Number(text);
    if (Number.isNaN(age)) {
        throw new Error(`Invalid age: ${text}`);
    }
    return age;
}
```

```javascript
const error = new Error('Not found');
error.code = 404;
throw error;
```


## ESLint

This rule matches ESLint's [no-throw-literal](https://eslint.org/docs/latest/rules/no-throw-literal).
