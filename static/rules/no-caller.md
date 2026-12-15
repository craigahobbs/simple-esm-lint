# no-caller

[simple-esm-lint rules](#url=README.md)

Disallow the use of 'arguments.caller' or 'arguments.callee'

This rule reports `arguments.callee` and `arguments.caller`. Both are deprecated, and in strict mode
code, which includes ES modules and classes, accessing them throws a `TypeError`. To refer to the
current function, give it a name.

Bracket access such as `arguments['callee']` isn't reported.


## Incorrect

```javascript
export function factorial(n) {
    return n <= 1 ? 1 : n * arguments.callee(n - 1);
}
```


## Correct

```javascript
export function factorial(n) {
    return n <= 1 ? 1 : n * factorial(n - 1);
}
```


## ESLint

This rule matches ESLint's [no-caller](https://eslint.org/docs/latest/rules/no-caller).
