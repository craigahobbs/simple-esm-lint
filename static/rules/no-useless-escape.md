# no-useless-escape

[simple-esm-lint rules](#url=README.md)

Disallow unnecessary escape characters

This rule reports backslash escapes that have no effect in string literals, template literals, and
regular expression literals. For example, `'\a'` is the same as `'a'`, and `/[\.]/` is the same as
`/[.]/`. A useless escape makes code harder to read, and it may be a mistake, such as a missing
second backslash.

The rule knows each context's rules. In strings, escaping the other quote character is reported,
while line continuations are allowed. In templates, `\$` and `\{` are allowed only where they
prevent a substitution. In regular expressions, the allowed escapes depend on whether the escape is
inside a character class (`\-` is allowed in the middle of a class, and `\^` at its start) and on
the `u` and `v` flags. Tagged templates aren't checked, because the tag function can read the raw
backslashes.


## Incorrect

```javascript
const message = 'It\'s a \"quote\"';
const price = `\$${amount}`;
```

```javascript
const decimal = /\d+[\.,]\d+/;
const hash = /\#\w+/;
```


## Correct

```javascript
const message = "It's a \"quote\"";
const price = `$${amount} \${not a substitution}`;
const decimal = /\d+[.,]\d+/;
const range = /[a\-z]/;
const path = String.raw`C:\Users\name`;
```


## ESLint

This rule matches ESLint's [no-useless-escape](https://eslint.org/docs/latest/rules/no-useless-escape)
with no `allowRegexCharacters`.
