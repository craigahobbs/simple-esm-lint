# no-new-native-nonconstructor

[simple-esm-lint rules](#url=README.md)

Disallow 'new' operators with global non-constructor functions

This rule reports `new Symbol(...)` and `new BigInt(...)`. `Symbol` and `BigInt` are functions, not
constructors - using them with `new` always throws a `TypeError`. Call them without `new`.

Only the global `Symbol` and `BigInt` are reported. A local variable with the same name is not.


## Incorrect

```javascript
const id = new Symbol('id');
```

```javascript
const largeId = new BigInt('9007199254740993');
```


## Correct

```javascript
const id = Symbol('id');
const largeId = BigInt('9007199254740993');
```


## ESLint

This rule matches ESLint's
[no-new-native-nonconstructor](https://eslint.org/docs/latest/rules/no-new-native-nonconstructor).
