# no-extra-boolean-cast

[simple-esm-lint rules](#url=README.md)

Disallow unnecessary boolean casts

This rule reports a double negation (`!!value`) or a `Boolean(value)` call where the value is
already used as a boolean. The test of an `if`, `while`, `do-while`, or `for` statement, the test of
a conditional expression, the operand of `!`, and the argument of `Boolean()` all convert their
value to a boolean, so the extra cast only adds noise.

Casts in other places, such as an assignment or a return value, are allowed because they change
the value.


## Incorrect

```javascript
if (!!user) {
    greet(user);
}
```

```javascript
while (Boolean(queue.length)) {
    queue.shift();
}
```

```javascript
const label = !!selected ? 'On' : 'Off';
```


## Correct

```javascript
if (user) {
    greet(user);
}
while (queue.length) {
    queue.shift();
}
const isActive = !!selected;
const hasItems = Boolean(items.length);
```


## ESLint

This rule matches ESLint's [no-extra-boolean-cast](https://eslint.org/docs/latest/rules/no-extra-boolean-cast)
with the default options.
