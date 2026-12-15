# new-cap

[simple-esm-lint rules](#url=README.md)

Require constructor names to begin with a capital letter

By convention, constructors and classes have capitalized names and other functions don't. This
rule reports `new` with a callee name that starts with a lowercase letter, and a call without `new`
to a name that starts with an uppercase letter. Following the convention makes it obvious which
functions must be called with `new`.

Names that start with a non-letter character, such as `$` or `_`, aren't checked. Calling the
global `Array`, `BigInt`, `Boolean`, `Date`, `Error`, `Function`, `Number`, `Object`, `RegExp`,
`String`, and `Symbol` functions (and `Date.UTC`) without `new` is allowed.


## Incorrect

```javascript
const widget = new widgetFactory();
```

```javascript
const user = CreateUser('Ada');
```

```javascript
const parser = new xml.parser();
```


## Correct

```javascript
const widget = new Widget();
const user = createUser('Ada');
const parser = new xml.Parser();
```

```javascript
const label = String(count);
const timestamp = Date.UTC(2024, 0, 1);
```


## ESLint

This rule matches ESLint's [new-cap](https://eslint.org/docs/latest/rules/new-cap) with the
default options (`newIsCap`, `capIsNew`, and `properties` enabled, with no exceptions).
