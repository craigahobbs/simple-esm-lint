# no-unassigned-vars

[simple-esm-lint rules](#url=README.md)

Disallow let or var variables that are read but never assigned

This rule reports a `let` or `var` variable that is declared without a value, is never assigned
anywhere, and is read. Its value is always `undefined`, so the code reading it can't be working as
intended - usually the assignment was forgotten or made to a different name.

Loop variables of `for-in` and `for-of` loops are not reported. A variable that is never read is not
reported by this rule (see [no-unused-vars](#url=no-unused-vars.md)).


## Incorrect

```javascript
let timerId;

export function cancel() {
    clearTimeout(timerId);
}
```


## Correct

```javascript
let timerId;

export function start(callback) {
    timerId = setTimeout(callback, 1000);
}

export function cancel() {
    clearTimeout(timerId);
}
```


## ESLint

This rule matches ESLint's [no-unassigned-vars](https://eslint.org/docs/latest/rules/no-unassigned-vars).
