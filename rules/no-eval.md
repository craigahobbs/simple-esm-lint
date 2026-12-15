# no-eval

[simple-esm-lint rules](#url=README.md)

Disallow the use of 'eval()'

This rule reports uses of the global `eval` function, through the bare name or through `window`,
`globalThis`, or `self`. `eval` runs a string as code, which is a security risk when any part of the
string comes from outside the program, and it makes code harder to read, debug, and optimize.

Every reference to the global `eval` is reported, not only calls, so indirect uses such as
`const run = eval;` and `(0, eval)(code)` are reported too.


## Incorrect

```javascript
const settings = eval(`(${text})`);
```

```javascript
const value = globalThis.eval(expression);
```


## Correct

```javascript
const settings = JSON.parse(text);
```


## ESLint

This rule matches ESLint's [no-eval](https://eslint.org/docs/latest/rules/no-eval), with indirect
`eval` reported.
