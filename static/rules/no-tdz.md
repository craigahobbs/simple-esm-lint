# no-tdz

[simple-lint rules](#url=README.md)

Disallow using a let, const, or class variable before its declaration (temporal dead zone)

A `let`, `const`, or `class` binding exists from the start of its scope, but it can't be used until
its declaration runs. The time between is the *temporal dead zone* (TDZ). Reading or writing the
binding there throws a `ReferenceError`.

This rule reports uses that appear before the declaration and run as part of the same code. It
doesn't report uses inside nested functions, which may run after the declaration.


## Incorrect

```javascript
console.log(count);
let count = 1;
```

```javascript
const total = price * quantity;
const price = 10;
```


## Correct

```javascript
let count = 1;
console.log(count);
```

```javascript
// The function runs after the declaration
function start() {
    return config.debug;
}
const config = {debug: true};
start();
```


## ESLint

simple-lint adds this rule. ESLint's
[no-use-before-define](https://eslint.org/docs/latest/rules/no-use-before-define) reports any use
that appears before a declaration in the source, including safe uses inside functions that are
called later.
