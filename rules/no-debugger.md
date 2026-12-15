# no-debugger

[simple-esm-lint rules](#url=README.md)

Disallow the use of 'debugger'

This rule reports `debugger` statements. A `debugger` statement pauses execution when developer
tools are open, which is useful while debugging but shouldn't be committed. Use a breakpoint in
the debugger instead.


## Incorrect

```javascript
function applyDiscount(order) {
    debugger;
    return order.total * 0.9;
}
```


## Correct

```javascript
function applyDiscount(order) {
    return order.total * 0.9;
}
```


## ESLint

This rule matches ESLint's [no-debugger](https://eslint.org/docs/latest/rules/no-debugger).
