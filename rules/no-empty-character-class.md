# no-empty-character-class

[simple-esm-lint rules](#url=README.md)

Disallow empty character classes in regular expressions

This rule reports an empty character class, `[]`, in a regular expression literal. An empty class
matches no character, so the regular expression can never match at that point. It is usually a
typo, such as a missing character or an unescaped `[`.

With the `v` flag, an empty class nested inside another class, such as `/[a[]]/v`, is reported
too. The negated empty class `[^]`, which matches any character, is allowed. `RegExp` constructor calls
aren't checked.


## Incorrect

```javascript
const rIdentifier = /^[a-z][]*$/;
```


## Correct

```javascript
const rIdentifier = /^[a-z][a-z0-9]*$/;
const rAnything = /^[^]*$/;
```


## ESLint

This rule matches ESLint's [no-empty-character-class](https://eslint.org/docs/latest/rules/no-empty-character-class).
