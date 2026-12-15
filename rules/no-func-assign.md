# no-func-assign

[simple-esm-lint rules](#url=README.md)

Disallow reassigning function declarations

This rule reports assignments to the name of a function declaration, including increments,
destructuring assignments, and `for...in` or `for...of` targets. Reassigning a function declaration
replaces the function for all code that calls it by name, which is usually a mistake, such as an
assignment to the wrong variable.

It also reports assignments to the name of a named function expression from inside the function
(`const run = function start() { start = null; };`). In a module, that assignment throws a
`TypeError`.

Variables initialized with function expressions or arrow functions, and parameters that shadow a
function's name, aren't checked.


## Incorrect

```javascript
function onSave(document) {
    document.save();
}

onSave = null;
```


## Correct

```javascript
let onSave = (document) => {
    document.save();
};

onSave = null;
```


## ESLint

This rule matches ESLint's [no-func-assign](https://eslint.org/docs/latest/rules/no-func-assign).
