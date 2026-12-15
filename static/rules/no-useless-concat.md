# no-useless-concat

[simple-esm-lint rules](#url=README.md)

Disallow unnecessary concatenation of literals or template literals

This rule reports `+` operators that join two string or template literals on the same line, like
`'a' + 'b'`. The result is the same as writing one literal, which is easier to read.

Concatenation across lines is allowed, so you can split a long string. The rule reports each `+`
between adjacent literals, including in chains like `name + 'a' + 'b'`.


## Incorrect

```javascript
const greeting = 'Hello, ' + 'world!';
const path = `${root}/` + 'index.html';
```


## Correct

```javascript
const greeting = 'Hello, world!';
const path = `${root}/index.html`;
const message = 'This long message is split ' +
    'across two lines';
```


## ESLint

This rule matches ESLint's [no-useless-concat](https://eslint.org/docs/latest/rules/no-useless-concat).
