# no-invalid-sort-comparator

[simple-lint rules](#url=README.md)

Disallow sort comparators that return a boolean

A sort comparator must return a negative number, zero, or a positive number. A comparator that
returns a boolean, such as `(a, b) => a > b`, returns `true` (1) or `false` (0) and never a
negative number, so the sort order is wrong or depends on the JavaScript engine.

This rule reports a function or arrow function passed to `sort` or `toSorted` when every value it
returns is a `<`, `>`, `<=`, or `>=` comparison. Comparators that return other values on some
paths aren't reported.


## Incorrect

```javascript
const sorted = prices.sort((a, b) => a > b);
```

```javascript
const byName = users.toSorted((a, b) => {
    return a.name < b.name;
});
```


## Correct

```javascript
const sorted = prices.sort((a, b) => a - b);
```

```javascript
const byName = users.toSorted((a, b) => a.name.localeCompare(b.name));
```

```javascript
const byDate = events.toSorted((a, b) => (a.date < b.date ? -1 : (a.date > b.date ? 1 : 0)));
```


## ESLint

simple-lint adds this rule. ESLint's
[array-callback-return](https://eslint.org/docs/latest/rules/array-callback-return) requires a sort
comparator to return a value, but doesn't check what kind of value it returns.
