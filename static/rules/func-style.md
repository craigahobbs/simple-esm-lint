# func-style

[simple-esm-lint rules](#url=README.md)

Require function declarations instead of function expressions assigned to variables

This rule reports a `function` expression used as a variable's initializer, as in
`const parse = function () {}`. A function declaration says the same thing more directly, and it
is hoisted, so it can be called from code above it in the file.

Arrow functions are allowed, so `const parse = (text) => text.trim();` is fine. Function
expressions elsewhere aren't reported, such as object property values, arguments, and assignments
to existing variables.


## Incorrect

```javascript
const formatDate = function (date) {
    return date.toISOString().slice(0, 10);
};
```

```javascript
export const loadConfig = async function (path) {
    const response = await fetch(path);
    return response.json();
};
```


## Correct

```javascript
function formatDate(date) {
    return date.toISOString().slice(0, 10);
}
```

```javascript
export async function loadConfig(path) {
    const response = await fetch(path);
    return response.json();
}
```

```javascript
const isEven = (value) => value % 2 === 0;
const handlers = {
    click: function (event) {
        return event.target;
    }
};
```


## ESLint

This rule matches ESLint's [func-style](https://eslint.org/docs/latest/rules/func-style) with the
`declaration` option and arrow functions allowed.
