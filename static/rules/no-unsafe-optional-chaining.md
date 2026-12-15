# no-unsafe-optional-chaining

[simple-esm-lint rules](#url=README.md)

Disallow optional chaining in contexts where the undefined value is not allowed

An optional chain like `response?.user` evaluates to `undefined` when `response` is null or
undefined. This rule reports optional chains used where `undefined` throws a `TypeError`:

- called, accessed, or used as a tag after the chain is closed by parentheses: `(config?.onLoad)()`,
  `(user?.address).city`
- with `new`: `new (plugins?.Editor)()`
- spread into an array or call arguments: `[...list?.items]`
- iterated by `for-of`
- destructured, in a declaration, assignment, or parameter default: `const {name} = response?.user`
- as a class's `extends` value
- on the right side of `in` or `instanceof`

The rule also finds the optional chain inside conditional expressions, logical expressions, comma
expressions, and `await`, as in `(cache || store?.get)(key)`. Continuing the chain itself, as in
`config?.onLoad()` or `user?.address.city`, is safe, and so is spreading into an object literal
(`{...options?.extra}`).


## Incorrect

```javascript
const {name, email} = response?.user;
```

```javascript
for (const item of order?.items) {
    ship(item);
}
```

```javascript
const largest = Math.max(...stats?.values);
```

```javascript
(config?.onLoad)();
```


## Correct

```javascript
const {name, email} = response?.user ?? {};
```

```javascript
for (const item of order?.items ?? []) {
    ship(item);
}
```

```javascript
const largest = Math.max(...(stats?.values ?? []));
config?.onLoad?.();
const settings = {...options?.extra};
```


## ESLint

This rule matches ESLint's
[no-unsafe-optional-chaining](https://eslint.org/docs/latest/rules/no-unsafe-optional-chaining), with
arithmetic on optional chains allowed (`disallowArithmeticOperators` off).
