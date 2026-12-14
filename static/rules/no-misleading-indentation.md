# no-misleading-indentation

[simple-lint rules](#url=README.md)

Disallow statements indented as if they were part of a preceding unbraced body

An `if`, `else`, `for`, or `while` without braces controls only the single statement that follows
it. A second statement indented to line up with the body looks like part of it, but it always runs.
This is the cause of famous bugs, such as Apple's "goto fail" security flaw.

This rule reports a statement that follows an unbraced `if`, `else`, `for`, `for...in`,
`for...of`, or `while` body when the body starts on its own line, indented more than the
controlling statement, and the next statement starts on a later line at the same column as the
body. For an `if...else` chain, the body of the final branch is checked. Bodies in braces are never
reported.


## Incorrect

```javascript
export function deleteAccount(user) {
    if (!user.isAdmin)
        logAccessDenied(user);
        return;
    database.remove(user);
}
```

```javascript
for (const file of files)
    validate(file);
    upload(file);
```


## Correct

```javascript
export function deleteAccount(user) {
    if (!user.isAdmin) {
        logAccessDenied(user);
        return;
    }
    database.remove(user);
}
```

```javascript
for (const file of files) {
    validate(file);
    upload(file);
}
```

```javascript
for (const user of users)
    notify(user);
logSummary(users);
```


## ESLint

simple-lint adds this rule. ESLint's [curly](https://eslint.org/docs/latest/rules/curly) rule
avoids the problem by requiring braces around every body.
