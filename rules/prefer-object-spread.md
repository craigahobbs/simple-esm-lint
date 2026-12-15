# prefer-object-spread

[simple-esm-lint rules](#url=README.md)

Disallow using `Object.assign` with an object literal as the first argument and prefer the use of object spread instead

This rule reports `Object.assign()` calls whose first argument is an object literal. Such a call
creates a new object, which object spread (`{...defaults, ...options}`) does more clearly and
without a function call.

The rule doesn't report calls with spread arguments, or calls with more than one argument where an
object literal argument has getters or setters, or a later object literal has a `__proto__`
property. Spread behaves differently from `Object.assign` in those cases.


## Incorrect

```javascript
const settings = Object.assign({}, defaults, options);
```

```javascript
const point = Object.assign({'x': 0, 'y': 0});
```


## Correct

```javascript
const settings = {...defaults, ...options};
const point = {'x': 0, 'y': 0};
Object.assign(target, updates);
```


## ESLint

This rule matches ESLint's [prefer-object-spread](https://eslint.org/docs/latest/rules/prefer-object-spread).
