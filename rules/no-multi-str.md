# no-multi-str

[simple-esm-lint rules](#url=README.md)

Disallow multiline strings

This rule reports string literals that span multiple lines by escaping a line break with a
backslash. The line continuation is easy to miss, and any whitespace after the backslash or at the
start of the next line silently becomes part of the string.

Template literals, which may contain line breaks, are allowed.


## Incorrect

```javascript
const message = 'The file could not be saved. \
Check that you have permission to write to it.';
```


## Correct

```javascript
const message = 'The file could not be saved. ' +
    'Check that you have permission to write to it.';
const usage = `Usage:
    simple-esm-lint [files...]`;
```


## ESLint

This rule matches ESLint's [no-multi-str](https://eslint.org/docs/latest/rules/no-multi-str).
