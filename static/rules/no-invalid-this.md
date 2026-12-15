# no-invalid-this

[simple-esm-lint rules](#url=README.md)

Disallow 'this' where it is undefined

In an ES module, `this` is `undefined` at the top level and in functions called without an object.
This rule reports `this` where it is likely `undefined`: at the top level of a module, in arrow
functions there, and in functions that don't appear to be methods or constructors. Using `this`
there throws a `TypeError` as soon as a property is read or written.

`this` is allowed in class methods, field initializers, and static blocks, and in a function that
is:

- an object literal method or property value
- named with a capital letter, or assigned to a capitalized variable (a constructor)
- assigned to a property, such as `obj.handler = function () {}`
- immediately bound or called with `.bind()`, `.call()`, or `.apply()`
- passed to an array method (`every`, `filter`, `find`, `findIndex`, `findLast`, `findLastIndex`,
  `flatMap`, `forEach`, `map`, or `some`) together with a `thisArg` argument, or to `Array.from`
  (or a typed array's `from`) or `Array.fromAsync` with a `thisArg`, or to `Reflect.apply`
- preceded by a `/** @this ... */` JSDoc comment

A function is also found through `&&`, `||`, `??`, and `? :` expressions, and when it is returned
from an immediately-invoked function.


## Incorrect

```javascript
export function setTitle(title) {
    this.title = title;
}
```

```javascript
export function scaleAll(values) {
    return values.map(function (value) {
        return value * this.factor;
    });
}
```


## Correct

```javascript
export class Page {
    setTitle(title) {
        this.title = title;
    }
}
```

```javascript
export class Scaler {
    constructor(factor) {
        this.factor = factor;
    }

    scaleAll(values) {
        return values.map((value) => value * this.factor);
    }
}
```

```javascript
/** @this {HTMLElement} */
export function toggleActive() {
    this.classList.toggle('active');
}
```


## ESLint

This rule matches ESLint's [no-invalid-this](https://eslint.org/docs/latest/rules/no-invalid-this),
with capitalized functions treated as constructors.
