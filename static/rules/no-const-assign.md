# no-const-assign

[simple-esm-lint rules](#url=README.md)

Disallow reassigning const variables

This rule reports assignments to a `const` variable after its declaration: plain and compound
assignment (`=`, `+=`, ...), increment and decrement, destructuring assignment, and use as a
`for...in` or `for...of` target. Assigning to a constant throws a `TypeError`.

Changing the properties of a constant object or array is allowed. Only the binding is constant.

Variables declared with `using` and `await using` are constants too, and assignments to them are
reported.


## Incorrect

```javascript
const total = 0;
for (const item of cart) {
    total += item.price;
}
```

```javascript
const retries = 3;
retries--;
```


## Correct

```javascript
let total = 0;
for (const item of cart) {
    total += item.price;
}
```

```javascript
const settings = {retries: 3};
settings.retries--;
```


## ESLint

This rule matches ESLint's [no-const-assign](https://eslint.org/docs/latest/rules/no-const-assign).
