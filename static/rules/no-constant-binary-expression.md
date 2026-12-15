# no-constant-binary-expression

[simple-esm-lint rules](#url=README.md)

Disallow expressions where the operation does not affect the value

This rule reports expressions whose result is fixed by the form of one operand, so the operation
doesn't do what it appears to:

- `||` and `&&` with a left operand that is always truthy or always falsy, such as an object or
  array literal, a function, or a number literal
- `??` with a left operand that is never (or always) `null` or `undefined`, such as an arithmetic
  or comparison result, a literal, a template literal, or `!x`
- `==`, `!=`, `===`, and `!==` comparing `null` or `undefined` with an operand that is never (or
  always) nullish
- `==`, `!=`, `===`, and `!==` comparing `true` or `false` with an operand whose comparison result
  is fixed, such as `(count + 1) === true` or `!value == 'yes'`
- `===` and `!==` comparing with a newly created object, array, function, class, or regular
  expression, and `==` and `!=` comparing two of them, which can never be identical to another
  value

These usually come from a misunderstanding of operator precedence, as in
`value + 1 ?? defaultValue` or `!data == null`, or from expecting `===` to compare contents.


## Incorrect

```javascript
const total = (count + 1) ?? 0;
```

```javascript
const isEmpty = (list) => list === [];
```

```javascript
const options = {} || defaults;
```

```javascript
if (!response == null) {
    handle(response);
}
```


## Correct

```javascript
const total = (count ?? 0) + 1;
```

```javascript
const isEmpty = (list) => list.length === 0;
```

```javascript
const options = overrides || defaults;
```

```javascript
if (response !== null) {
    handle(response);
}
```


## ESLint

This rule matches ESLint's
[no-constant-binary-expression](https://eslint.org/docs/latest/rules/no-constant-binary-expression).
