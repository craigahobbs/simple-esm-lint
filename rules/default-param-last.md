# default-param-last

[simple-esm-lint rules](#url=README.md)

Enforce default parameters to be last

This rule reports a parameter with a default value that is followed by a parameter without one. A
caller can't use the default without passing `undefined` explicitly, so the default rarely does what
was intended.

A rest parameter after default parameters is allowed.


## Incorrect

```javascript
function createUser(role = 'guest', name) {
    return {name, role};
}
```


## Correct

```javascript
function createUser(name, role = 'guest') {
    return {name, role};
}

function log(level = 'info', ...messages) {
    console[level](...messages);
}
```


## ESLint

This rule matches ESLint's [default-param-last](https://eslint.org/docs/latest/rules/default-param-last).
