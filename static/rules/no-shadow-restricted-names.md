# no-shadow-restricted-names

[simple-esm-lint rules](#url=README.md)

Disallow identifiers from shadowing restricted names

This rule reports declarations named `undefined`, `NaN`, `Infinity`, `globalThis`, `arguments`, or
`eval` - variables, functions, classes, parameters, `catch` parameters, and imports. Code that uses
these names expects the built-in values, and a declaration that hides them is confusing at best.
(In modules, binding `eval` or `arguments` is already a syntax error.)

A `let` or `var` named `undefined` with no initializer, which is never assigned, is allowed because its
value is still `undefined`.


## Incorrect

```javascript
function getValue(map, key, undefined) {
    return map.has(key) ? map.get(key) : undefined;
}
```

```javascript
const globalThis = window;
const NaN = 0;
```


## Correct

```javascript
function getValue(map, key, fallback) {
    return map.has(key) ? map.get(key) : fallback;
}
```

```javascript
const root = window;
const invalidValue = 0;
```


## ESLint

This rule matches ESLint's
[no-shadow-restricted-names](https://eslint.org/docs/latest/rules/no-shadow-restricted-names), with
`globalThis` included (`reportGlobalThis`).
