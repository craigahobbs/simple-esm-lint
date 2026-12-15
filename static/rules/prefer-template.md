# prefer-template

[simple-esm-lint rules](#url=README.md)

Require template literals instead of string concatenation

This rule reports string concatenation with `+` when at least one operand is not a string literal.
A template literal shows the shape of the resulting string at a glance, with the values in place,
instead of spreading it across quotes and operators.

Concatenating only string literals (for example, to split a long string across lines) is allowed.
A chain of concatenations is reported once, at the outermost `+`.


## Incorrect

```javascript
const greeting = 'Hello, ' + name + '!';
const url = baseURL + '/api/' + version;
```


## Correct

```javascript
const greeting = `Hello, ${name}!`;
const url = `${baseURL}/api/${version}`;
const message = 'This long message is split ' +
    'across two lines';
const total = count + 1;
```


## ESLint

This rule matches ESLint's [prefer-template](https://eslint.org/docs/latest/rules/prefer-template).
