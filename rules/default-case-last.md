# default-case-last

[simple-esm-lint rules](#url=README.md)

Enforce `default` clauses in `switch` statements to be last

This rule reports a `default` clause that isn't the last clause of its `switch` statement. A
`default` clause in the middle is easy to misread as a fallback that runs last, and it makes any
fallthrough into the following cases hard to follow.


## Incorrect

```javascript
switch (command) {
default:
    showHelp();
    break;
case 'run':
    run();
    break;
}
```


## Correct

```javascript
switch (command) {
case 'run':
    run();
    break;
default:
    showHelp();
    break;
}
```


## ESLint

This rule matches ESLint's [default-case-last](https://eslint.org/docs/latest/rules/default-case-last).
