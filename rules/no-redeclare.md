# no-redeclare

[simple-esm-lint rules](#url=README.md)

Disallow variable redeclaration

This rule reports a variable declared more than once in the same scope. Each declaration after the
first is reported. With `var`, a second declaration silently reuses the existing variable, so code
that looks like it creates a fresh variable actually overwrites one that is already in use.

In practice this rule reports repeated `var` declarations, and `var` declarations that redeclare a
function parameter. Duplicate `let`, `const`, `class`, and `import` declarations are syntax errors,
which simple-esm-lint reports as parsing errors. The rule also reports a name declared in more than one
`/* global */` comment, and a `/* global */` comment that declares a built-in global.


## Incorrect

```javascript
function parse(text) {
    var text = text.trim();
    return JSON.parse(text);
}
```

```javascript
var total = 0;
for (const item of items) {
    var total = total + item.price;
}
```


## Correct

```javascript
function parse(text) {
    const trimmed = text.trim();
    return JSON.parse(trimmed);
}
```

```javascript
let total = 0;
for (const item of items) {
    total += item.price;
}
```


## ESLint

This rule matches ESLint's [no-redeclare](https://eslint.org/docs/latest/rules/no-redeclare) with
built-in globals checked (`builtinGlobals`).
