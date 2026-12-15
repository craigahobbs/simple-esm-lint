# no-unneeded-ternary

[simple-esm-lint rules](#url=README.md)

Disallow ternary operators when simpler alternatives exist

This rule reports conditional expressions whose two results are both boolean literals, such as
`isValid ? true : false`. The condition itself, a comparison, or a negation says the same thing more
directly.

Conditional expressions used for default values, such as `value ? value : fallback`, are allowed.


## Incorrect

```javascript
const isAdult = age >= 18 ? true : false;
const isEmpty = items.length ? false : true;
```


## Correct

```javascript
const isAdult = age >= 18;
const isEmpty = !items.length;
const label = title ? title : 'Untitled';
```


## ESLint

This rule matches ESLint's [no-unneeded-ternary](https://eslint.org/docs/latest/rules/no-unneeded-ternary)
with the `defaultAssignment` option on: default-value conditionals such as `x ? x : y` are allowed.
