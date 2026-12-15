# prefer-regex-literals

[simple-esm-lint rules](#url=README.md)

Disallow use of the `RegExp` constructor in favor of regular expression literals

This rule reports `RegExp()` and `new RegExp()` calls whose pattern and flags are all static
strings: string literals, template literals without substitutions, or ``String.raw`...` `` tags. A
regular expression literal is easier to read, because it doesn't need doubled backslashes, and it
is checked when the code is parsed.

Calls with a dynamic pattern or flags are allowed, since they can't be written as a literal.


## Incorrect

```javascript
const digits = new RegExp('\\d+', 'g');
```

```javascript
const word = RegExp(String.raw`\w+`);
```


## Correct

```javascript
const digits = /\d+/g;
const word = /\w+/;
const search = new RegExp(escapeRegExp(query), 'i');
```


## ESLint

This rule matches ESLint's [prefer-regex-literals](https://eslint.org/docs/latest/rules/prefer-regex-literals)
with the `disallowRedundantWrapping: false` option.
