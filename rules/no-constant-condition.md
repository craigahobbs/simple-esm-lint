# no-constant-condition

[simple-esm-lint rules](#url=README.md)

Disallow constant expressions in conditions

This rule reports a constant condition in an `if`, `while`, `do...while`, or `for` statement, or
in a `? :` expression. A condition that is always true or always false makes one branch dead code,
and usually is a typo or leftover debugging code.

Constant conditions include literals, object and array literals, functions, classes, `typeof`
expressions, `void` expressions, `new` expressions, `undefined`, assignments of constants, and
logical expressions whose value is decided by a constant operand, such as `x || true`. A template
literal with non-empty text is always truthy.

`while (true)` is allowed for intentional infinite loops, as is a `for` loop without a condition.
Other constant loop conditions, such as `while (1)` and `do...while (true)`, are reported, except in
a generator function that contains `yield`.


## Incorrect

```javascript
if (DEBUG || true) {
    console.log(state);
}
```

```javascript
if (`${prefix}:`) {
    write(prefix);
}
```

```javascript
do {
    item = queue.shift();
} while (true);
```


## Correct

```javascript
if (DEBUG) {
    console.log(state);
}
```

```javascript
if (prefix) {
    write(prefix);
}
```

```javascript
while (true) {
    const item = queue.shift();
    if (item === undefined) {
        break;
    }
    process(item);
}
```


## ESLint

This rule matches ESLint's [no-constant-condition](https://eslint.org/docs/latest/rules/no-constant-condition),
with `while (true)` loops allowed.
