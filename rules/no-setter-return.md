# no-setter-return

[simple-esm-lint rules](#url=README.md)

Disallow returning values from setters

This rule reports a `return` statement with a value in a setter (`set name(value) {...}`) of a class
or object literal, or in the `set` function of a property descriptor passed to
`Object.defineProperty`, `Reflect.defineProperty`, `Object.defineProperties`, or `Object.create`. The value returned from a setter is always ignored - an assignment evaluates to
the assigned value, not the setter's result - so a returned value is a sign of a misunderstanding or
a bug.

A `return;` with no value is allowed, to exit the setter early. Return statements in functions nested
inside the setter are not checked.


## Incorrect

```javascript
class Temperature {
    set celsius(value) {
        this.kelvin = value + 273.15;
        return this.kelvin;
    }
}
```

```javascript
const user = {
    set name(value) {
        if (!value) {
            return false;
        }
        this.fullName = value;
    }
};
```


## Correct

```javascript
class Temperature {
    set celsius(value) {
        if (typeof value !== 'number') {
            return;
        }
        this.kelvin = value + 273.15;
    }
}
```


## ESLint

This rule matches ESLint's [no-setter-return](https://eslint.org/docs/latest/rules/no-setter-return).
