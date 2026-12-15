# no-dupe-class-members

[simple-esm-lint rules](#url=README.md)

Disallow duplicate class members

This rule reports a class method, getter, setter, or field whose name was already used by an
earlier member of the same class. The later definition silently replaces the earlier one, which is
almost always a mistake, such as a copy-paste error or a method that was renamed in only one place.

A getter and setter pair with the same name is allowed. Static and instance members are separate,
so a static method may share a name with an instance method. Names are compared by value, so
`'size'` and `size` are the same name. Computed names other than literals aren't checked.


## Incorrect

```javascript
export class Cart {
    add(item) {
        this.items.push(item);
    }

    remove(item) {
        this.items.splice(this.items.indexOf(item), 1);
    }

    add(item, quantity) {
        this.items.push({item, quantity});
    }
}
```

```javascript
export class Counter {
    count = 0;

    count() {
        return this.count;
    }
}
```


## Correct

```javascript
export class Cart {
    add(item, quantity = 1) {
        this.items.push({item, quantity});
    }

    remove(item) {
        this.items.splice(this.items.indexOf(item), 1);
    }
}
```

```javascript
export class Counter {
    #count = 0;

    get count() {
        return this.#count;
    }

    set count(value) {
        this.#count = value;
    }
}
```


## ESLint

This rule matches ESLint's [no-dupe-class-members](https://eslint.org/docs/latest/rules/no-dupe-class-members).
