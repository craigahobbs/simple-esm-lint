# no-param-reassign

[simple-esm-lint rules](#url=README.md)

Disallow reassigning function parameters

This rule reports any assignment to a function parameter: `=`, compound assignments like `+=` and
`??=`, `++` and `--`, destructuring assignments, and `for-in`/`for-of` loop targets. It covers
destructured, default, and rest parameters, and assignments from nested functions.

A reassigned parameter no longer holds the argument it was called with, so a reader has to track
which value is in use at each point. Use a new local variable instead, or a default parameter value.

Changing a parameter's properties (`options.timeout = 1000`) is allowed.


## Incorrect

```javascript
function greet(name) {
    name = name || 'guest';
    return `Hello, ${name}!`;
}
```

```javascript
function countDown(count) {
    while (count > 0) {
        console.log(count);
        count--;
    }
}
```


## Correct

```javascript
function greet(name) {
    const displayName = name || 'guest';
    return `Hello, ${displayName}!`;
}
```

```javascript
function countDown(start) {
    for (let count = start; count > 0; count--) {
        console.log(count);
    }
}
```

```javascript
function withDefaults(options) {
    options.timeout ??= 1000;
    return options;
}
```


## ESLint

This rule matches ESLint's [no-param-reassign](https://eslint.org/docs/latest/rules/no-param-reassign)
with property changes allowed (`props` off).
