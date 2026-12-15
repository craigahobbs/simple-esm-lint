# no-invalid-regexp

[simple-esm-lint rules](#url=README.md)

Disallow invalid regular expression strings in 'RegExp' constructors

This rule reports `RegExp(...)` and `new RegExp(...)` calls whose pattern string is not a valid
regular expression, or whose flags string contains an unknown flag, a duplicate flag, or both the
`u` and `v` flags. An invalid regular expression literal is a syntax error, but an invalid
`RegExp` string isn't found until the call throws a `SyntaxError` at runtime.

The pattern is checked by the JavaScript engine that runs simple-esm-lint, and the message comes from that
engine. Regular expression syntax that is newer than the engine is reported as invalid.

Only calls of the global `RegExp` are checked. The flags are checked when they are a string
literal. The pattern is checked when it is a string literal - if the flags aren't known, the
pattern is reported only if it is invalid both with and without the `u` and `v` flags.


## Incorrect

```javascript
const rVersion = new RegExp('^v(\\d+\\.\\d+$');
```

```javascript
const rWord = new RegExp('\\w+', 'gi1');
```


## Correct

```javascript
const rVersion = new RegExp('^v(\\d+\\.\\d+)$');
```

```javascript
const rWord = new RegExp('\\w+', 'gi');
```


## ESLint

This rule matches ESLint's [no-invalid-regexp](https://eslint.org/docs/latest/rules/no-invalid-regexp).
