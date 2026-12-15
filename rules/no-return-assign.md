# no-return-assign

[simple-esm-lint rules](#url=README.md)

Disallow assignment operators in return statements (unless parenthesized)

This rule reports an assignment in a `return` statement, or in the expression body of an arrow
function, such as `return user.role = 'admin'`. The assignment may be anywhere in the returned
expression, for example in a conditional, but not in a nested function. All assignment operators
are reported, including `+=` and `??=`.

`return a = b` is usually a typo for `return a === b`. If the assignment is intended, wrap it in
parentheses - `return (count += 1)` - to show that it is deliberate. An assignment that is the only
argument of a call, as in `return save(record = draft)`, counts as parenthesized.


## Incorrect

```javascript
function isAdmin(user) {
    return user.role = 'admin';
}
```

```javascript
const setName = (user, name) => user.name = name;
```


## Correct

```javascript
function isAdmin(user) {
    return user.role === 'admin';
}
```

```javascript
const setName = (user, name) => {
    user.name = name;
};
```

```javascript
let lastId = 0;
function nextId() {
    return (lastId += 1);
}
```


## ESLint

This rule matches ESLint's [no-return-assign](https://eslint.org/docs/latest/rules/no-return-assign)
with the `except-parens` option - parenthesized assignments are allowed.
