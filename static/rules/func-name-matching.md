# func-name-matching

[simple-esm-lint rules](#url=README.md)

Require function names to match the name of the variable or property to which they are assigned

This rule reports a named function expression that is assigned to a variable or property with a
different name. Stack traces and debuggers show the function's own name, so a mismatch makes it
harder to find the code that ran.

The rule checks variable declarations, assignments, and object and class properties. Unnamed
function expressions, `module.exports` assignments, and names that aren't identifiers (such as
`obj[key]` or `'data-id'`) are not checked.


## Incorrect

```javascript
const loadUser = function fetchUser(id) {
    return api.get(`/users/${id}`);
};
```

```javascript
handlers.onClick = function handleSubmit(event) {
    event.preventDefault();
};
```

```javascript
const service = {
    start: function run() {
        return true;
    }
};
```


## Correct

```javascript
const loadUser = function loadUser(id) {
    return api.get(`/users/${id}`);
};
handlers.onClick = function onClick(event) {
    event.preventDefault();
};
const service = {
    start: function start() {
        return true;
    },
    stop: function() {
        return false;
    }
};
```


## ESLint

This rule matches ESLint's [func-name-matching](https://eslint.org/docs/latest/rules/func-name-matching)
with the "always" option.
