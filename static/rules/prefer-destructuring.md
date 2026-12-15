# prefer-destructuring

[simple-esm-lint rules](#url=README.md)

Require destructuring from arrays and objects

This rule reports a variable declaration or `=` assignment that reads one array element or object
property where destructuring would say the same thing more directly:

- an element at an integer index, such as `const first = items[0]` - use `const [first] = items`
- a property with the same name as the variable, such as `const name = user.name` (or
  `user['name']`) - use `const {name} = user`

An array index is reported for any assignment target, including properties (`this.first = items[0]`).
A property is reported only when assigned to a variable with the same name. Properties with a
different name (`const id = user.userId`), computed indexes (`items[ix]`), optional chains,
`super` properties, private fields, compound assignments, parameter defaults, and `using`
declarations (which can't be destructured) are not reported.


## Incorrect

```javascript
const first = items[0];
```

```javascript
const name = user.name;
const email = user['email'];
```

```javascript
let config;
config = options.config;
```


## Correct

```javascript
const [first] = items;
const {name, email} = user;
```

```javascript
let config;
({config} = options);
```

```javascript
const id = user.userId;
const last = items[items.length - 1];
```


## ESLint

This rule matches ESLint's
[prefer-destructuring](https://eslint.org/docs/latest/rules/prefer-destructuring) with its default
options - arrays and objects are checked in both declarations and assignments, and renamed
properties are not reported.
