# no-confusing-precedence

[simple-lint rules](#url=README.md)

Disallow expressions whose operator precedence is likely misunderstood

This rule reports two expressions whose operator precedence differs from how they read:

- `!a == b` and other comparisons (`==`, `!=`, `===`, `!==`, `<`, `>`, `<=`, `>=`) with a negated
  left operand. The `!` applies only to `a`, so the expression compares a boolean with `b`, not the
  negation of `a == b`. It isn't reported when the right operand is also negated (`!a === !b`) or
  is `true` or `false`, or when the left operand is a double negation (`!!a === b`).
- `a & b === c` and other bitwise `&`, `|`, or `^` operators with an unparenthesized comparison
  operand. Comparisons bind more tightly than bitwise operators, so `flags & MASK === MASK` means
  `flags & (MASK === MASK)`.

In both cases, add parentheses to say what is meant.


## Incorrect

```javascript
if (!user.name === input) {
    rename(user);
}
```

```javascript
if (flags & FLAG_VISIBLE !== 0) {
    show();
}
```


## Correct

```javascript
if (user.name !== input) {
    rename(user);
}
```

```javascript
if ((flags & FLAG_VISIBLE) !== 0) {
    show();
}
```


## ESLint

simple-lint adds this rule. ESLint's
[no-unsafe-negation](https://eslint.org/docs/latest/rules/no-unsafe-negation) reports the same
negation mistake for `in` and `instanceof`, and ESLint's
[no-mixed-operators](https://eslint.org/docs/latest/rules/no-mixed-operators) requires parentheses
around any mix of operators.
