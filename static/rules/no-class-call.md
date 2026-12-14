# no-class-call

[simple-lint rules](#url=README.md)

Disallow calling a class without 'new'

Unlike a constructor function, a class can't be called as a function. Calling one without `new`
always throws a `TypeError`. This rule reports calls of a class by name when the class is declared
in the same file with a `class` declaration.

Classes assigned to variables (`const Point = class {}`) and imported classes aren't checked.


## Incorrect

```javascript
class Point {
    constructor(x, y) {
        this.x = x;
        this.y = y;
    }
}

const origin = Point(0, 0);
```


## Correct

```javascript
class Point {
    constructor(x, y) {
        this.x = x;
        this.y = y;
    }
}

const origin = new Point(0, 0);
```


## ESLint

simple-lint adds this rule. ESLint's [new-cap](https://eslint.org/docs/latest/rules/new-cap) reports
calling any capitalized function without `new`, based only on its name.
