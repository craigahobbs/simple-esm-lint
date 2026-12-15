# no-constructor-return

[simple-esm-lint rules](#url=README.md)

Disallow returning value from constructor

This rule reports `return` statements with a value in class constructors. Returning an object from
a constructor replaces the instance that `new` creates, and returning a primitive is silently
ignored. Either way, the code doesn't do what it appears to do.

A bare `return;` (for example, to exit early) is allowed, as are returns inside functions nested in
the constructor.


## Incorrect

```javascript
class Connection {
    constructor(url) {
        this.url = url;
        return this;
    }
}
```

```javascript
class Cache {
    constructor(shared) {
        if (shared) {
            return sharedCache;
        }
        this.entries = new Map();
    }
}
```


## Correct

```javascript
class Connection {
    constructor(url) {
        if (!url) {
            return;
        }
        this.url = url;
        this.onClose = () => {
            return this.url;
        };
    }
}
```


## ESLint

This rule matches ESLint's
[no-constructor-return](https://eslint.org/docs/latest/rules/no-constructor-return).
