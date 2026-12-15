# no-extra-bind

[simple-esm-lint rules](#url=README.md)

Disallow unnecessary calls to `.bind()`

This rule reports `.bind()` calls with a single argument on functions that never use `this`. Binding
such a function only creates a new function object; the binding has no effect. Arrow functions
can't be rebound, so binding them is always unnecessary.

Uses of `this` in nested regular functions don't count, because they have their own `this`. Uses in
nested arrow functions do count.


## Incorrect

```javascript
const onTick = function() {
    console.log('tick');
}.bind(this);
```

```javascript
const getTotal = (() => items.length).bind(cart);
```


## Correct

```javascript
const onTick = function() {
    this.count += 1;
}.bind(this);
const getCount = function() {
    return () => this.count;
}.bind(counter);
const greet = function(name) {
    return `Hello, ${name}`;
}.bind(null, 'world');
```


## ESLint

This rule matches ESLint's [no-extra-bind](https://eslint.org/docs/latest/rules/no-extra-bind).
