# no-unused-expressions

[simple-esm-lint rules](#url=README.md)

Disallow unused expressions

This rule reports expression statements that have no effect, such as `user.isActive;` or
`state.count === 0;`. An expression whose value is thrown away is usually a mistake - a comparison
where an assignment was intended, or a function that was never called.

Statements that are assignments, calls, `new` expressions, `await`, `yield`, `++` and `--`,
`delete`, `void`, and dynamic `import()` are allowed. Using `&&`, `||`, `??`, or a conditional
expression in place of an `if` statement (`isReady && start()`) is reported, as are tagged templates
and comma expressions. Directives, like `'use strict'`, at the start of a script or function are
allowed.


## Incorrect

```javascript
function reset(state) {
    state.count === 0;
}
```

```javascript
isReady && start();
```

```javascript
debug ? logVerbose(message) : logBrief(message);
```


## Correct

```javascript
function reset(state) {
    state.count = 0;
}
```

```javascript
if (isReady) {
    start();
}
```

```javascript
if (debug) {
    logVerbose(message);
} else {
    logBrief(message);
}
```


## ESLint

This rule matches ESLint's [no-unused-expressions](https://eslint.org/docs/latest/rules/no-unused-expressions)
with short-circuit expressions, conditional expressions, and tagged templates reported
(`allowShortCircuit`, `allowTernary`, and `allowTaggedTemplates` off).
