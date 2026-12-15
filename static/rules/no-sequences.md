# no-sequences

[simple-esm-lint rules](#url=README.md)

Disallow comma operators (unless parenthesized)

This rule reports the comma operator, which evaluates several expressions and returns the last one.
A comma operator is easy to miss when reading - it hides side effects inside an expression, and it
is often a typo, for example a comma where a semicolon or `&&` was intended.

A comma expression is allowed when it is wrapped in its own parentheses, which shows that it is
deliberate. The parentheses that belong to an `if`, `while`, `do-while`, or `switch` statement don't
count, and an arrow function body needs two sets of parentheses. Commas in the initializer and update
of a `for` loop are always allowed.


## Incorrect

```javascript
let retries = 0;
if (retries++, retries < 3) {
    retry();
}
```

```javascript
const toEntry = (key) => (seen.add(key), [key, values[key]]);
```

```javascript
function reset(state) {
    state.count = 0, render(state);
}
```


## Correct

```javascript
let retries = 0;
retries++;
if (retries < 3) {
    retry();
}
```

```javascript
const toEntry = (key) => {
    seen.add(key);
    return [key, values[key]];
};
```

```javascript
for (let ix = 0, jx = items.length - 1; ix < jx; ix++, jx--) {
    swap(items, ix, jx);
}
```

```javascript
// A parenthesized comma expression is allowed
let line;
while ((line = reader.next(), line !== null)) {
    lines.push(line);
}
```


## ESLint

This rule matches ESLint's [no-sequences](https://eslint.org/docs/latest/rules/no-sequences) with
parenthesized sequences allowed (`allowInParentheses`).
