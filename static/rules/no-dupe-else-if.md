# no-dupe-else-if

[simple-esm-lint rules](#url=README.md)

Disallow duplicate conditions in if-else-if chains

This rule reports an `else if` condition that can never be true because earlier conditions in the
same chain already cover it. The branch is dead code, and it usually means a condition was copied
and not updated.

It also understands `||` and `&&`: after `if (a || b)`, a later `else if (a)` can't run, and after
`if (a)`, a later `else if (a && b)` can't run either.


## Incorrect

```javascript
if (status === 'active') {
    start();
} else if (status === 'paused') {
    pause();
} else if (status === 'active') {
    resume();
}
```

```javascript
if (isAdmin || isOwner) {
    allowEdit();
} else if (isOwner) {
    allowView();
}
```


## Correct

```javascript
if (status === 'active') {
    start();
} else if (status === 'paused') {
    pause();
} else if (status === 'resumed') {
    resume();
}
```

```javascript
if (isAdmin) {
    allowEdit();
} else if (isOwner) {
    allowView();
}
```


## ESLint

This rule matches ESLint's [no-dupe-else-if](https://eslint.org/docs/latest/rules/no-dupe-else-if).
