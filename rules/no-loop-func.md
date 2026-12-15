# no-loop-func

[simple-esm-lint rules](#url=README.md)

Disallow function declarations that contain unsafe references inside loop statements

This rule reports functions created inside a loop that refer to a variable that is modified in the
loop or after it. Such a function sees the variable's current value when it is called, not the value
from the iteration that created it. The classic example is a `var` loop counter captured by
callbacks, which all see the final value.

References to `const` variables, to `let` variables declared inside the loop (each iteration gets
its own binding), and to variables that are only modified before the loop are safe. Immediately
invoked function expressions (IIFEs) are not reported, since they run during the iteration - unless
they are async or generators, or refer to their own name.


## Incorrect

```javascript
const handlers = [];
for (var index = 0; index < 3; index++) {
    handlers.push(() => index);
}
```

```javascript
let total = 0;
for (const item of items) {
    item.onChange(() => console.log(total));
    total += item.value;
}
```


## Correct

```javascript
const handlers = [];
for (let index = 0; index < 3; index++) {
    handlers.push(() => index);
}
```

```javascript
const prefix = 'item-';
for (const item of items) {
    item.onClick(() => console.log(prefix + item.id));
}
```


## ESLint

This rule matches ESLint's [no-loop-func](https://eslint.org/docs/latest/rules/no-loop-func).
