# prefer-const

[simple-esm-lint rules](#url=README.md)

Require 'const' declarations for variables that are never reassigned

This rule reports a `let` variable that is assigned only once - in its declaration, or in a single
assignment statement in the same scope when it is declared without a value. Declaring it with `const` tells the reader that the value won't change, and makes an
accidental reassignment an error.

Each variable in a destructuring declaration is checked separately - in `let {width, height} = size`,
either variable is reported if it is never reassigned. `for-in` and `for-of` loop variables are
checked too. A `let` in the initializer of a `for` loop is never reported.

A variable that is assigned by a destructuring assignment isn't reported when that assignment also
assigns a property or a variable of an outer scope, as in `[first, ...state.rest] = items`, since
the assignment can't become a declaration.


## Incorrect

```javascript
let url = `${baseURL}/users`;
fetch(url);
```

```javascript
let {width, height} = getSize();
height = Math.min(height, maxHeight);
```

```javascript
for (let item of items) {
    console.log(item.name);
}
```


## Correct

```javascript
const url = `${baseURL}/users`;
fetch(url);
```

```javascript
const {width} = getSize();
let {height} = getSize();
height = Math.min(height, maxHeight);
```

```javascript
for (const item of items) {
    console.log(item.name);
}
```

```javascript
let status;
if (response.ok) {
    status = 'success';
} else {
    status = 'error';
}
```


## ESLint

This rule matches ESLint's [prefer-const](https://eslint.org/docs/latest/rules/prefer-const), with
each destructured variable checked separately (`destructuring: "any"`).
