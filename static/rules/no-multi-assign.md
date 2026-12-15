# no-multi-assign

[simple-esm-lint rules](#url=README.md)

Disallow use of chained assignment expressions

This rule reports chained assignments, such as `a = b = c`, in assignments, variable declarations,
and class field initializers. Chained assignments are hard to read, and in a declaration they can
silently create or overwrite an outer variable: `let a = b = 0` declares `a` but assigns to an
existing `b`.


## Incorrect

```javascript
let width = height = 0;
```

```javascript
first.next = second.prev = null;
```


## Correct

```javascript
let width = 0;
let height = 0;
```

```javascript
first.next = null;
second.prev = null;
```


## ESLint

This rule matches ESLint's [no-multi-assign](https://eslint.org/docs/latest/rules/no-multi-assign)
with the `ignoreNonDeclaration` option off: chained assignments are reported everywhere, not only
in declarations.
