# no-case-declarations

[simple-esm-lint rules](#url=README.md)

Disallow lexical declarations in case clauses

This rule reports `let`, `const`, `function`, and `class` declarations directly inside a `case` or
`default` clause. These declarations are scoped to the whole `switch` body, not to their clause, so
other clauses can see them. But a `let`, `const`, or `class` binding is only initialized when its
own clause runs, so using it from another clause throws a `ReferenceError`.

Wrap the clause's statements in braces to give the declarations their own block.


## Incorrect

```javascript
switch (action.type) {
case 'add':
    const item = createItem(action.payload);
    items.push(item);
    break;
case 'clear':
    items.length = 0;
    break;
default:
    break;
}
```


## Correct

```javascript
switch (action.type) {
case 'add': {
    const item = createItem(action.payload);
    items.push(item);
    break;
}
case 'clear':
    items.length = 0;
    break;
default:
    break;
}
```


## ESLint

This rule matches ESLint's [no-case-declarations](https://eslint.org/docs/latest/rules/no-case-declarations).
