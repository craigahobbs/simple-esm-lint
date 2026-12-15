# constructor-super

[simple-esm-lint rules](#url=README.md)

Require 'super()' calls in constructors of derived classes

The constructor of a class that `extends` another class must call `super()` before it returns. If
it doesn't, creating an instance throws a `ReferenceError`. This rule reports a derived class
constructor that never calls `super()`, one that calls it on only some code paths, and a `super()`
call that may run a second time (for example, in a loop, or after another `super()` call), which
also throws.

It also reports `super()` in a class whose `extends` value can't be a constructor, such as `null`
or a literal, since there is no parent constructor to call. A constructor that returns an object without calling `super()` is allowed.


## Incorrect

```javascript
class Animal {
    constructor(name) {
        this.name = name;
    }
}

export class Dog extends Animal {
    constructor(name) {
        this.sound = 'woof';
    }
}
```

```javascript
class Base {}

export class Widget extends Base {
    constructor(options) {
        if (options) {
            super();
        }
    }
}
```


## Correct

```javascript
class Animal {
    constructor(name) {
        this.name = name;
    }
}

export class Dog extends Animal {
    constructor(name) {
        super(name);
        this.sound = 'woof';
    }
}
```

```javascript
class Base {}

export class Widget extends Base {
    constructor(options) {
        super();
        this.options = options ?? {};
    }
}
```


## ESLint

This rule matches ESLint's [constructor-super](https://eslint.org/docs/latest/rules/constructor-super).
