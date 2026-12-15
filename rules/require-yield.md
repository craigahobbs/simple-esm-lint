# require-yield

[simple-esm-lint rules](#url=README.md)

Require generator functions to contain 'yield'

This rule reports generator functions (`function*`) that never use `yield`. A generator without
`yield` produces no values, so it is either missing its `yield` statements or shouldn't be a
generator at all - often a `*` typed by mistake. The rule checks generator declarations, expressions,
and methods.

A generator with an empty body is allowed. A `yield` in a nested function doesn't count.


## Incorrect

```javascript
function* range(start, end) {
    const values = [];
    for (let value = start; value < end; value++) {
        values.push(value);
    }
    return values;
}
```


## Correct

```javascript
function* range(start, end) {
    for (let value = start; value < end; value++) {
        yield value;
    }
}
```

```javascript
// An empty generator is allowed
function* noValues() {}
```


## ESLint

This rule matches ESLint's [require-yield](https://eslint.org/docs/latest/rules/require-yield).
