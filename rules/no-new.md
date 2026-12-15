# no-new

[simple-esm-lint rules](#url=README.md)

Disallow `new` operators outside of assignments or comparisons

This rule reports `new` expressions used as statements, whose newly created object is thrown away.
A constructor called only for its side effects hides what the code does. If the object isn't
needed, the side effect belongs in a regular function.


## Incorrect

```javascript
new Router(routes);
```


## Correct

```javascript
const router = new Router(routes);
router.start();
```


## ESLint

This rule matches ESLint's [no-new](https://eslint.org/docs/latest/rules/no-new).
