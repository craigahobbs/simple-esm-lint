# no-empty

[simple-esm-lint rules](#url=README.md)

Disallow empty block statements

This rule reports empty block statements, such as the body of an `if`, `else`, loop, `try`,
`catch`, or `finally`, and `switch` statements with no cases. An empty block is usually unfinished
code, or an error that is silently ignored.

A block that contains a comment isn't reported, so explain an intentionally empty block with a
comment. Empty function bodies and class static blocks are allowed. Empty `catch` blocks are
reported too.


## Incorrect

```javascript
try {
    cache.save(data);
} catch (error) {}
```

```javascript
if (options.verbose) {
}
```


## Correct

```javascript
try {
    cache.save(data);
} catch {
    // The cache is optional - ignore write failures
}
```

```javascript
const noop = () => {};
```


## ESLint

This rule matches ESLint's [no-empty](https://eslint.org/docs/latest/rules/no-empty), with empty
`catch` blocks reported.
