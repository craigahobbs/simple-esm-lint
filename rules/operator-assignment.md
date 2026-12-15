# operator-assignment

[simple-esm-lint rules](#url=README.md)

Require or disallow assignment operator shorthand where possible

This rule reports assignments such as `x = x + y` that can use an operator assignment such as
`x += y`. The shorthand names the target once, which is shorter and avoids mistakes where the two
sides don't match.

For the operators `*`, `&`, `|`, and `^`, the target may also be the right operand (`x = y * x`).
Member expressions must match exactly, so `obj.x = obj['x'] + 1` is not reported.


## Incorrect

```javascript
count = count + 1;
```

```javascript
this.total = this.total - discount;
```

```javascript
flags = mask | flags;
```


## Correct

```javascript
count += 1;
this.total -= discount;
flags |= mask;
offset = 1 + offset * 2;
```


## ESLint

This rule matches ESLint's [operator-assignment](https://eslint.org/docs/latest/rules/operator-assignment)
with the "always" option.
