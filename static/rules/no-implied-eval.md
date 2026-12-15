# no-implied-eval

[simple-esm-lint rules](#url=README.md)

Disallow the use of eval()-like methods ('setTimeout' with a string)

This rule reports calls to `setTimeout` or `setInterval` whose first argument is a string: a string
literal, a template literal, or a `+` concatenation with a string operand. A string argument is
evaluated as code, with the same security and debugging problems as `eval`. Pass a function
instead.

The global functions are checked whether called by name or through `window`, `globalThis`, or
`self`.


## Incorrect

```javascript
setTimeout('refresh()', 1000);
```

```javascript
window.setInterval(`poll('${endpoint}')`, 5000);
```


## Correct

```javascript
setTimeout(refresh, 1000);
```

```javascript
window.setInterval(() => poll(endpoint), 5000);
```


## ESLint

This rule matches ESLint's [no-implied-eval](https://eslint.org/docs/latest/rules/no-implied-eval),
except that simple-esm-lint doesn't check Internet Explorer's `execScript`.
