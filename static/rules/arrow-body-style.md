# arrow-body-style

[simple-esm-lint rules](#url=README.md)

Require braces around arrow function bodies

This rule reports an arrow function whose block body contains only a `return` statement. The
returned expression can be written directly after the `=>`, which is shorter and makes it obvious
that the function just computes a value.

Block bodies with any other content are allowed, as are expression bodies. To return an object
literal from an expression body, wrap it in parentheses: `() => ({id: 1})`.


## Incorrect

```javascript
const double = (value) => {
    return value * 2;
};
```

```javascript
const makeUser = (name) => {
    return {name, 'active': true};
};
```


## Correct

```javascript
const double = (value) => value * 2;
const makeUser = (name) => ({name, 'active': true});
```

```javascript
const save = (record) => {
    validate(record);
    return store.put(record);
};
```


## ESLint

This rule matches ESLint's [arrow-body-style](https://eslint.org/docs/latest/rules/arrow-body-style)
with the "as-needed" option.
