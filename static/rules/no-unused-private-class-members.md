# no-unused-private-class-members

[simple-esm-lint rules](#url=README.md)

Disallow unused private class members

This rule reports private fields, methods, and accessors (`#name`) that are never read. A private
member can only be used inside its class, so if the class doesn't read it, nothing can - it is dead
code, or the code that should use it is missing.

Only writing a private field doesn't count as using it: an assignment (`this.#count = 0`), a compound
assignment or `++` used as a statement, or a destructuring or `for-of` target. Assigning to a private
accessor does count, because it calls the setter. A `#name in object` check counts as a use.


## Incorrect

```javascript
export class Timer {
    #startTime = 0;

    start() {
        this.#startTime = Date.now();
    }
}
```

```javascript
export class Cache {
    #entries = new Map();

    #evict() {
        this.#entries.clear();
    }

    get(key) {
        return this.#entries.get(key);
    }
}
```


## Correct

```javascript
export class Timer {
    #startTime = 0;

    start() {
        this.#startTime = Date.now();
    }

    elapsed() {
        return Date.now() - this.#startTime;
    }
}
```

```javascript
export class Temperature {
    #kelvin = 0;

    set #celsius(value) {
        this.#kelvin = value + 273.15;
    }

    get kelvin() {
        return this.#kelvin;
    }

    reset() {
        this.#celsius = 20;
    }
}
```


## ESLint

This rule matches ESLint's
[no-unused-private-class-members](https://eslint.org/docs/latest/rules/no-unused-private-class-members).
