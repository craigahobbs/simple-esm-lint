# no-control-regex

[simple-esm-lint rules](#url=README.md)

Disallow control characters in regular expressions

This rule reports regular expressions that match ASCII control characters (code points 0 to 31)
written as raw characters or as `\x` or `\u` escapes. Control characters rarely appear in
JavaScript strings, so a pattern that matches one is usually a mistake.

The rule checks regular expression literals and string patterns passed to `RegExp(...)` or
`new RegExp(...)`. The common escapes `\t`, `\n`, `\r`, `\v`, `\f`, `\0`, and `\cX` are allowed.


## Incorrect

```javascript
const separator = /\x1f/;
const nullOrEscape = /[\x00\x1b]/g;
```

```javascript
const unitSeparator = new RegExp('\\x1f');
```


## Correct

```javascript
const whitespace = /[\t\n\r ]+/;
const printable = /[\x20-\x7e]/;
const tab = new RegExp('\\t');
```


## ESLint

This rule matches ESLint's [no-control-regex](https://eslint.org/docs/latest/rules/no-control-regex).
