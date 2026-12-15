# no-lone-blocks

[simple-esm-lint rules](#url=README.md)

Disallow unnecessary nested blocks

This rule reports standalone blocks that have no effect: blocks at the top level, inside another
block, or inside a `switch` case that don't declare a block-scoped `let`, `const`, `class`, or
(in strict mode) function. Such a block suggests scoping that doesn't exist, which misleads readers.

A block that is the only statement of a `switch` case is allowed. A block that is the only
statement inside another block is always reported, even if it declares block-scoped variables.


## Incorrect

```javascript
{
    console.log('starting');
}
```

```javascript
function reset(state) {
    state.count = 0;
    {
        state.items.length = 0;
    }
}
```


## Correct

```javascript
function reset(state) {
    state.count = 0;
    {
        const {items} = state;
        items.length = 0;
    }
}
```

```javascript
switch (action.type) {
case 'add': {
    const item = createItem(action);
    items.push(item);
    break;
}
}
```


## ESLint

This rule matches ESLint's [no-lone-blocks](https://eslint.org/docs/latest/rules/no-lone-blocks).
