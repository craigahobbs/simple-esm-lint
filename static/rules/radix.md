# radix

[simple-esm-lint rules](#url=README.md)

Enforce the use of the radix argument when using `parseInt()`

This rule reports calls to the global `parseInt` and `Number.parseInt` that don't pass a radix,
or pass a radix that isn't an integer from 2 to 36. Without a radix, `parseInt` guesses the base
from the string: `parseInt('0x10')` is 16. Passing the radix makes the intended base explicit.

A local function named `parseInt` or a local `Number` variable isn't checked. Calls that pass the
first or second argument with spread syntax aren't checked either.


## Incorrect

```javascript
const count = parseInt(input);
const port = Number.parseInt(value, '10');
```


## Correct

```javascript
const count = parseInt(input, 10);
const mask = Number.parseInt(value, 16);
```


## ESLint

This rule matches ESLint's [radix](https://eslint.org/docs/latest/rules/radix) with the default
`"always"` option.
