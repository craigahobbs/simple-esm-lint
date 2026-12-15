# prefer-numeric-literals

[simple-esm-lint rules](#url=README.md)

Disallow `parseInt()` and `Number.parseInt()` in favor of binary, octal, and hexadecimal literals

This rule reports `parseInt()` and `Number.parseInt()` calls that parse a string literal with a
radix of 2, 8, or 16. JavaScript has binary (`0b`), octal (`0o`), and hexadecimal (`0x`) number
literals that state the value directly, without a function call at run time.


## Incorrect

```javascript
const mask = parseInt('11110000', 2);
```

```javascript
const color = Number.parseInt('ff8800', 16);
```


## Correct

```javascript
const mask = 0b11110000;
const color = 0xff8800;
const permissions = 0o755;
const port = parseInt(input, 10);
const value = parseInt(text, 16);
```


## ESLint

This rule matches ESLint's [prefer-numeric-literals](https://eslint.org/docs/latest/rules/prefer-numeric-literals).
