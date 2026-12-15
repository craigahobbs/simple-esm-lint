# id-length

[simple-esm-lint rules](#url=README.md)

Enforce minimum and maximum identifier lengths

This rule reports one-character names, such as `x` or `e`. A descriptive name tells the reader what
a value holds without making them look up where it came from.

The rule checks declarations (variables, functions, classes, parameters, and catch parameters),
import names, object and class member names, and assignment targets, including the object and
property of an assigned member (`a.b = 1` reports both). Most uses of a variable, such as `f(x)`, aren't
reported, since the declaration already is. Length is counted in user-perceived characters.


## Incorrect

```javascript
const x = getPosition();
```

```javascript
items.forEach((i) => console.log(i));
```

```javascript
try {
    load();
} catch (e) {
    report(e);
}
```


## Correct

```javascript
const position = getPosition();
```

```javascript
items.forEach((item) => console.log(item));
```

```javascript
try {
    load();
} catch (error) {
    report(error);
}
```


## ESLint

This rule matches ESLint's [id-length](https://eslint.org/docs/latest/rules/id-length) with the
options `min: 2` and `properties: "always"` (and no maximum length).
