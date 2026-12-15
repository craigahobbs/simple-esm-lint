# no-extend-native

[simple-esm-lint rules](#url=README.md)

Disallow extending native types

This rule reports adding properties to the prototype of a built-in ECMAScript object, such as
`Array.prototype` or `Object.prototype`, by assignment or with `Object.defineProperty` and
`Object.defineProperties`. Changes to built-in prototypes affect all code in the program, can
collide with future language features, and can break `for...in` loops in other code.

Prototypes of other globals, such as browser classes, and locally declared variables that shadow a
built-in aren't reported.


## Incorrect

```javascript
Array.prototype.last = function() {
    return this[this.length - 1];
};
```

```javascript
Object.defineProperty(String.prototype, 'capitalize', {
    value() {
        return this[0].toUpperCase() + this.slice(1);
    }
});
```


## Correct

```javascript
function last(array) {
    return array[array.length - 1];
}
```

```javascript
class Stack extends Array {
    peek() {
        return this[this.length - 1];
    }
}
```


## ESLint

This rule matches ESLint's [no-extend-native](https://eslint.org/docs/latest/rules/no-extend-native).
