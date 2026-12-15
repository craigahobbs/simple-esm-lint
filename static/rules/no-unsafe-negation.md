# no-unsafe-negation

[simple-esm-lint rules](#url=README.md)

Disallow negating the left operand of relational operators ('in', 'instanceof')

This rule reports `!` applied to the left operand of `in` or `instanceof`, such as
`!'id' in record`. The `!` binds more tightly than `in` and `instanceof`, so this negates the left
operand - `(!'id') in record` - instead of the whole test. The intended code is almost always
`!('id' in record)`.

If the negated operand is wrapped in parentheses, as in `(!flag) in table`, the code clearly means
it and is not reported. Other relational operators, like `<`, are not checked.


## Incorrect

```javascript
if (!'id' in record) {
    record.id = createId();
}
```

```javascript
if (!error instanceof TypeError) {
    throw error;
}
```


## Correct

```javascript
if (!('id' in record)) {
    record.id = createId();
}
```

```javascript
if (!(error instanceof TypeError)) {
    throw error;
}
```


## ESLint

This rule matches ESLint's [no-unsafe-negation](https://eslint.org/docs/latest/rules/no-unsafe-negation)
with ordering operators like `<` not checked (`enforceForOrderingRelations` off).
