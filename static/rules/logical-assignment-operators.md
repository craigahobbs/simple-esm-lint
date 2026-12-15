# logical-assignment-operators

[simple-esm-lint rules](#url=README.md)

Require or disallow logical assignment operator shorthand

This rule reports assignments that can use the logical assignment operators `||=`, `&&=`, and
`??=`. These are assignments whose value is a logical expression that starts with the assigned
variable, like `x = x || y`, and logical expressions that assign the same variable on the right,
like `x || (x = y)`.

The shorthand states the intent, "assign only if needed", in one operator. It also names the
target once, so the two sides can't drift apart.


## Incorrect

```javascript
options.timeout = options.timeout ?? 1000;
```

```javascript
cache || (cache = new Map());
```

```javascript
user.name = user.name || 'Anonymous';
```


## Correct

```javascript
options.timeout ??= 1000;
cache ||= new Map();
user.name ||= 'Anonymous';
const label = title || 'Untitled';
```


## ESLint

This rule matches ESLint's
[logical-assignment-operators](https://eslint.org/docs/latest/rules/logical-assignment-operators)
with the "always" option. `if` statements are not checked.
