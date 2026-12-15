# prefer-arrow-callback

[simple-esm-lint rules](#url=README.md)

Require using arrow functions for callbacks

This rule reports function expressions passed as callback arguments that could be arrow functions.
Arrow functions are shorter and use the `this` of the surrounding code, which is usually what a
callback needs.

A callback is allowed if it uses `this` (unless it is bound with `.bind(this)`), `super`,
`new.target`, or `arguments`, if it is a generator, or if it calls itself by name.


## Incorrect

```javascript
const names = users.map(function(user) {
    return user.name;
});
```

```javascript
button.addEventListener('click', function handleClick() {
    this.submit();
}.bind(this));
```


## Correct

```javascript
const names = users.map((user) => user.name);
button.addEventListener('click', function() {
    this.classList.toggle('active');
});
walk(tree, function visit(node) {
    node.children.forEach(visit);
});
```


## ESLint

This rule matches ESLint's [prefer-arrow-callback](https://eslint.org/docs/latest/rules/prefer-arrow-callback)
with the options `allowNamedFunctions: false` and `allowUnboundThis: true`.
