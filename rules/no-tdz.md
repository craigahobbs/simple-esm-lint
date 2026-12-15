# no-tdz

[simple-esm-lint rules](#url=README.md)

Disallow using a let, const, or class variable before its declaration (temporal dead zone)

A `let`, `const`, or `class` binding exists from the start of its scope, but it can't be used until
its declaration runs. The time between is the *temporal dead zone* (TDZ). Reading or writing the
binding there throws a `ReferenceError`.

This rule reports uses that appear before the declaration and run as part of the same code. It
doesn't report uses inside nested functions, which may run after the declaration.

A class's static field initializers and static blocks run when the class is defined, so a use there
is reported. Instance field initializers and methods run later, so a use there isn't. A class's own
name can't be used in its `extends` expression or in the computed keys of its members.

A declaration's own initializer is in its temporal dead zone (`const size = size || 10`), and so is
the expression of a `for-in` or `for-of` loop that declares the variable (`for (const item of
item.children)`). In a destructuring declaration, the variables are initialized from left to right,
so a default value may use an earlier variable (`const [first, last = first] = range`) but not its
own variable or a later one.


## Incorrect

```javascript
console.log(count);
let count = 1;
```

```javascript
const total = price * quantity;
const price = 10;
```

```javascript
class Shape {
    static unit = defaultUnit;
}
const defaultUnit = 'px';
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

ESLint's
[no-use-before-define](https://eslint.org/docs/latest/rules/no-use-before-define) is related: it
reports any use that appears before the declaration in the source.
