# grouped-accessor-pairs

[simple-esm-lint rules](#url=README.md)

Require grouped accessor pairs in object literals and classes

This rule reports a getter and setter for the same property that are not next to each other in an
object literal or class. Keeping the pair together makes it easy to see how a property is read and
written. The getter and setter may appear in either order.


## Incorrect

```javascript
const temperature = {
    get celsius() {
        return this.value;
    },
    fahrenheit: 32,
    set celsius(value) {
        this.value = value;
    }
};
```

```javascript
class Account {
    get balance() {
        return this.total;
    }

    deposit(amount) {
        this.total += amount;
    }

    set balance(value) {
        this.total = value;
    }
}
```


## Correct

```javascript
class Account {
    set balance(value) {
        this.total = value;
    }

    get balance() {
        return this.total;
    }

    deposit(amount) {
        this.total += amount;
    }
}
```


## ESLint

This rule matches ESLint's
[grouped-accessor-pairs](https://eslint.org/docs/latest/rules/grouped-accessor-pairs) with the
`"anyOrder"` option.
