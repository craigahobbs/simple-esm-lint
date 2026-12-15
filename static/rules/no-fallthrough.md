# no-fallthrough

[simple-esm-lint rules](#url=README.md)

Disallow fallthrough of case statements

This rule reports a `case` or `default` clause that can be reached by falling through from the
clause before it. When a clause's statements can complete without a `break`, `return`, `throw`, or
`continue`, execution continues into the next clause, which is often a forgotten `break`.

To fall through intentionally, put a comment matching `falls through` (or `fall through`,
`fallthrough`, and so on, ignoring case) between the clause's last statement and the next clause,
or at the end of a clause's braced block. Empty clauses, which share the next clause's statements,
are allowed unless a blank line separates them from the next clause. The last clause isn't
checked.


## Incorrect

```javascript
switch (level) {
case 'error':
    logError(message);
case 'warning':
    logWarning(message);
    break;
default:
    break;
}
```


## Correct

```javascript
switch (level) {
case 'error':
    logError(message);
    break;
case 'warning':
    logWarning(message);
    break;
default:
    break;
}
```

```javascript
switch (level) {
case 'fatal':
case 'error':
    logError(message);
    // falls through
case 'warning':
    logWarning(message);
    break;
default:
    break;
}
```


## ESLint

This rule matches ESLint's [no-fallthrough](https://eslint.org/docs/latest/rules/no-fallthrough).
