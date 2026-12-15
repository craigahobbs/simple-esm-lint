# no-unexpected-multiline

[simple-esm-lint rules](#url=README.md)

Disallow confusing multiline expressions

Without semicolons, JavaScript joins a line with the next one when the next line starts with `(`,
`[`, or a backtick. A line ending in `x` followed by a line starting with `(` is a call, `x(...)`, not
two statements. This rule reports these joined lines where a line break separates:

- a function and the `(` of its call
- an object and the `[` of a computed property access
- a template tag and its template literal
- a numerator and a `/` that starts what looks like a regular expression (`a\n/b/g` is the division
  `a / b / g`)

Optional calls and accesses (`?.(` and `?.[`) are not reported. Add a semicolon at the end of the
first line, or move the `(` or `[` up to it.


## Incorrect

```javascript
const total = price * quantity
(discounts || []).forEach(applyDiscount);
```

```javascript
const handler = createHandler()
[1, 2, 3].forEach(handler);
```

```javascript
const label = translate
`Hello`;
```


## Correct

```javascript
const total = price * quantity;
(discounts || []).forEach(applyDiscount);
```

```javascript
const result = compute(
    first,
    second
);
const city = user
    .address
    .city;
```


## ESLint

This rule matches ESLint's
[no-unexpected-multiline](https://eslint.org/docs/latest/rules/no-unexpected-multiline).
