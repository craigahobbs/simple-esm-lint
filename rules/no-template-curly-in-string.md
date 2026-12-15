# no-template-curly-in-string

[simple-esm-lint rules](#url=README.md)

Disallow template literal placeholder syntax in regular strings

This rule reports a single- or double-quoted string that contains a template placeholder, such as
`'Hello, ${name}!'`. Placeholders only work in template literals (backtick strings), so the string
contains the literal text `${name}`. This is almost always a template literal written with the wrong
quotes.

The placeholder must have something between the braces - `'${}'` and `'${name'` are not reported.


## Incorrect

```javascript
const greeting = 'Hello, ${name}!';
```

```javascript
const url = "/api/users/${userId}/orders";
```


## Correct

```javascript
const greeting = `Hello, ${name}!`;
const url = `/api/users/${userId}/orders`;
const price = '$5';
```


## ESLint

This rule matches ESLint's
[no-template-curly-in-string](https://eslint.org/docs/latest/rules/no-template-curly-in-string).
