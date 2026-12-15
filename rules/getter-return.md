# getter-return

[simple-esm-lint rules](#url=README.md)

Enforce return statements in getters

A getter is called to produce a property's value, so a getter that doesn't return makes the
property `undefined`. This rule reports getters with a `return` statement that has no value, and
getters whose end can be reached without returning. A getter may end by throwing instead.

It checks getters in classes and object literals, and `get` functions in the property descriptors
passed to `Object.defineProperty`, `Reflect.defineProperty`, `Object.defineProperties`, and
`Object.create`.


## Incorrect

```javascript
export class Circle {
    constructor(radius) {
        this.radius = radius;
    }

    get area() {
        Math.PI * this.radius ** 2;
    }
}
```

```javascript
const account = {
    balance: 0,
    get status() {
        if (this.balance < 0) {
            return 'overdrawn';
        }
    }
};
```

```javascript
Object.defineProperty(settings, 'theme', {
    get() {
        settings.load();
    }
});
```


## Correct

```javascript
export class Circle {
    constructor(radius) {
        this.radius = radius;
    }

    get area() {
        return Math.PI * this.radius ** 2;
    }
}
```

```javascript
const account = {
    balance: 0,
    get status() {
        return this.balance < 0 ? 'overdrawn' : 'ok';
    }
};
```

```javascript
Object.defineProperty(settings, 'theme', {
    get() {
        return settings.load().theme;
    }
});
```


## ESLint

This rule matches ESLint's [getter-return](https://eslint.org/docs/latest/rules/getter-return), with
implicit `return;` statements disallowed.
