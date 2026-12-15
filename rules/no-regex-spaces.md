# no-regex-spaces

[simple-esm-lint rules](#url=README.md)

Disallow multiple spaces in regular expressions

This rule reports regular expressions with two or more consecutive spaces, like `/a   b/`. It's
hard to count spaces when reading the pattern. Use a quantifier instead, like `/a {3}b/`.

The rule checks regular expression literals and string patterns passed to `RegExp(...)` or
`new RegExp(...)`. Spaces inside a character class are allowed. The rule reports only the first
run of spaces in each pattern.


## Incorrect

```javascript
const columns = /name   value/;
```

```javascript
const indent = new RegExp('^    ');
```


## Correct

```javascript
const columns = /name {3}value/;
const indent = new RegExp('^ {4}');
const separators = /[  ,]/;
```


## ESLint

This rule matches ESLint's [no-regex-spaces](https://eslint.org/docs/latest/rules/no-regex-spaces).
