# no-shadow

[simple-esm-lint rules](#url=README.md)

Disallow variable declarations from shadowing variables declared in an outer scope

This rule reports a declaration - a variable, function, class, parameter, or `catch` parameter - that
has the same name as a variable in an enclosing scope. Inside the inner scope, the outer variable
can't be reached, and code that was meant to use the outer variable silently uses the inner one.

Shadowing an outer variable that is declared later in the source is allowed, unless the outer
declaration is a function (function declarations are hoisted). A function or class expression may
have the same name as the variable it initializes (`const retry = function retry() {...}`), even
when combined with `||`, `??`, or `? :`. Built-in globals,
such as `name` or `Object`, may be shadowed.


## Incorrect

```javascript
function sum(rows) {
    let total = 0;
    for (const row of rows) {
        let total = 0;
        for (const value of row) {
            total += value;
        }
    }
    return total;
}
```

```javascript
const items = loadItems();

function renderList(items) {
    return items.map((item) => item.label);
}
```


## Correct

```javascript
function sum(rows) {
    let total = 0;
    for (const row of rows) {
        let rowTotal = 0;
        for (const value of row) {
            rowTotal += value;
        }
        total += rowTotal;
    }
    return total;
}
```

```javascript
// The outer variable is declared after the function
function getConfig() {
    const config = {debug: false};
    return config;
}
const config = getConfig();
```


## ESLint

This rule matches ESLint's [no-shadow](https://eslint.org/docs/latest/rules/no-shadow) with
`hoist: "functions"` (shadowing a later declaration is reported only for functions) and built-in
globals not checked (`builtinGlobals` off).
