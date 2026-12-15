# class-methods-use-this

[simple-esm-lint rules](#url=README.md)

Enforce that class methods use 'this'

This rule reports class instance methods, getters, setters, and private methods that don't use
`this` or `super`. It also reports instance fields whose value is a function or arrow function that
doesn't use `this`. A method that doesn't depend on the instance is better written as a static
method or a plain function, which makes clear that it doesn't read or change the object's state.

Constructors, static methods, and methods in object literals aren't checked. A use of `this` inside
a nested arrow function counts, because arrow functions share the method's `this`. A use inside a
nested regular function or a nested class doesn't count.


## Incorrect

```javascript
export class Temperature {
    constructor(celsius) {
        this.celsius = celsius;
    }

    toFahrenheit(celsius) {
        return celsius * 9 / 5 + 32;
    }
}
```

```javascript
export class Logger {
    format = (message) => `[log] ${message}`;
}
```


## Correct

```javascript
export class Temperature {
    constructor(celsius) {
        this.celsius = celsius;
    }

    toFahrenheit() {
        return this.celsius * 9 / 5 + 32;
    }

    static fromFahrenheit(fahrenheit) {
        return new Temperature((fahrenheit - 32) * 5 / 9);
    }
}
```

```javascript
export class Logger {
    prefix = '[log]';
    format = (message) => `${this.prefix} ${message}`;
}
```


## ESLint

This rule matches ESLint's [class-methods-use-this](https://eslint.org/docs/latest/rules/class-methods-use-this),
with class fields checked and no excepted method names.
