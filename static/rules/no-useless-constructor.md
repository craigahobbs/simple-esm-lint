# no-useless-constructor

[simple-esm-lint rules](#url=README.md)

Disallow unnecessary constructors

This rule reports class constructors that do nothing beyond the default. A class without a base
class gets an empty constructor by default, and a derived class gets one that passes all of its
arguments to `super()`. Writing out that same constructor adds code without adding behavior.

A derived class constructor is reported only if its whole body is a single `super()` call that
passes the parameters through unchanged, in the same order, or passes `...arguments`.


## Incorrect

```javascript
class Model {
    constructor() {}
}
```

```javascript
class User extends Model {
    constructor(name, email) {
        super(name, email);
    }
}
```


## Correct

```javascript
class Model {
    constructor() {
        this.createdAt = Date.now();
    }
}
```

```javascript
class User extends Model {
    constructor(name, email) {
        super(name.trim(), email);
    }
}
```


## ESLint

This rule matches ESLint's
[no-useless-constructor](https://eslint.org/docs/latest/rules/no-useless-constructor).
