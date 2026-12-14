# no-sparse-arrays

[simple-lint rules](#url=README.md)

Disallow sparse arrays

This rule reports array literals with holes - two commas in a row, or a leading comma - such as
`['red', , 'blue']`. A hole is easy to miss and is usually an extra comma typed by mistake. It
creates an array with a missing element, which array methods like `forEach` and `map` skip.

The rule reports each array once, at its first hole. A trailing comma is not a hole. Holes in array
destructuring patterns (`const [, second] = pair`) are allowed.


## Incorrect

```javascript
const colors = ['red', , 'blue'];
```

```javascript
const matrix = [
    [1, 0],
    ,
    [0, 1]
];
```


## Correct

```javascript
const colors = ['red', 'green', 'blue'];
const matrix = [
    [1, 0],
    [0, 1],
];
const [, second] = pair;
```


## ESLint

This rule matches ESLint's [no-sparse-arrays](https://eslint.org/docs/latest/rules/no-sparse-arrays).
