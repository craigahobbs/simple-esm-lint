# prefer-rest-params

[simple-esm-lint rules](#url=README.md)

Require rest parameters instead of `arguments`

This rule reports uses of the `arguments` object in functions. A rest parameter (`...args`) is a
real array, it shows in the function's signature that extra arguments are accepted, and it works
in arrow functions.

Non-computed property accesses such as `arguments.length` are allowed.


## Incorrect

```javascript
function sum() {
    let total = 0;
    for (const value of arguments) {
        total += value;
    }
    return total;
}
```

```javascript
function log(level) {
    return console.log(level, arguments[1]);
}
```


## Correct

```javascript
function sum(...values) {
    let total = 0;
    for (const value of values) {
        total += value;
    }
    return total;
}

function argumentCount() {
    return arguments.length;
}
```


## ESLint

This rule matches ESLint's [prefer-rest-params](https://eslint.org/docs/latest/rules/prefer-rest-params).
