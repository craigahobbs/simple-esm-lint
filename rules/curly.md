# curly

[simple-esm-lint rules](#url=README.md)

Enforce consistent brace style for all control statements

This rule reports `if`, `else`, `for`, `for-in`, `for-of`, `while`, and `do` statements whose body
is a single statement without braces. An unbraced body invites bugs: a second statement added
later looks like part of the body but always runs.

An `else if` is allowed, since the nested `if` statement is checked on its own.


## Incorrect

```javascript
function getName(user) {
    if (!user) return null;
    return user.name;
}
```

```javascript
for (const item of items)
    total += item.price;
```

```javascript
if (isReady) start();
else wait();
```


## Correct

```javascript
function getName(user) {
    if (!user) {
        return null;
    }
    return user.name;
}
```

```javascript
for (const item of items) {
    total += item.price;
}
```

```javascript
if (isReady) {
    start();
} else if (isPending) {
    wait();
} else {
    fail();
}
```


## ESLint

This rule matches ESLint's [curly](https://eslint.org/docs/latest/rules/curly) with the `all`
option: braces are required around every control statement body.
