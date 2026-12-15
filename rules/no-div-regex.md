# no-div-regex

[simple-esm-lint rules](#url=README.md)

Disallow equal signs explicitly at the beginning of regular expressions

This rule reports regular expression literals that start with `=`, like `/=foo/`. At a glance,
the opening `/=` looks like the division assignment operator. Write the equal sign in a character
class, `/[=]foo/`, to make the regular expression clear.


## Incorrect

```javascript
function hasAssignment(text) {
    return /=\s*\d/.test(text);
}
```


## Correct

```javascript
function hasAssignment(text) {
    return /[=]\s*\d/.test(text);
}
```


## ESLint

This rule matches ESLint's [no-div-regex](https://eslint.org/docs/latest/rules/no-div-regex).
