# no-obj-calls

[simple-esm-lint rules](#url=README.md)

Disallow calling global object properties as functions

This rule reports calling `Math`, `JSON`, `Reflect`, `Atomics`, or `Intl` as a function, or with
`new`. These globals are namespace objects, not functions, so the call always throws a `TypeError`.
Their functionality is in their properties, such as `Math.max` and `JSON.parse`.

The rule also reports calls through `window.`, `globalThis.`, and `self.` (for example,
`globalThis.JSON(text)`). A local variable with the same name is not reported.


## Incorrect

```javascript
const largest = Math(values);
```

```javascript
const config = JSON(text);
const formatter = new Intl();
```


## Correct

```javascript
const largest = Math.max(...values);
const config = JSON.parse(text);
const formatter = new Intl.NumberFormat('en-US');
```


## ESLint

This rule matches ESLint's [no-obj-calls](https://eslint.org/docs/latest/rules/no-obj-calls).
