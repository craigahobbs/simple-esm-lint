# no-class-assign

[simple-esm-lint rules](#url=README.md)

Disallow reassigning class members

This rule reports assignments to the name of a class declaration, and to the name of a named class
expression from inside the class. Reassigning a class name is almost always a mistake, such as a
typo or a name collision, and it breaks every later use of the class.


## Incorrect

```javascript
class Logger {}
Logger = createLogger();
```

```javascript
class Counter {
    reset() {
        Counter = null;
    }
}
```


## Correct

```javascript
class Logger {}
const logger = new Logger();
```

```javascript
let Shape = class Circle {};
Shape = class Square {};
```


## ESLint

This rule matches ESLint's [no-class-assign](https://eslint.org/docs/latest/rules/no-class-assign).
