# no-new-func

[simple-esm-lint rules](#url=README.md)

Disallow 'new Function'

This rule reports calls to the global `Function` constructor, with or without `new`, including
`Function.call(...)`, `Function.apply(...)`, and `Function.bind(...)`. The `Function` constructor
compiles a string into code at run time, just like `eval`. The code in the string can't be checked
by a linter, it's hard to read, it's a security risk when the string includes outside input, and
Content Security Policies often block it.

Only the global `Function` is reported. A local variable named `Function`, or `window.Function`, is
not reported.


## Incorrect

```javascript
const add = new Function('a', 'b', 'return a + b;');
```

```javascript
const getField = Function('record', `return record.${fieldName};`);
```


## Correct

```javascript
const add = (a, b) => a + b;
const getField = (record) => record[fieldName];
```


## ESLint

This rule matches ESLint's [no-new-func](https://eslint.org/docs/latest/rules/no-new-func).
