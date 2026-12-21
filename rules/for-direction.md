# for-direction

[simple-esm-lint rules](#url=README.md)

Enforce a 'for' loop update clause that moves the counter in the right direction

This rule reports a `for` loop whose update clause moves the counter away from the loop's end
condition. For example, a loop that runs while `i < length` but decrements `i` never ends (or runs
until the counter is out of range). This is almost always a typo.

The condition must compare the counter variable using `<`, `<=`, `>`, or `>=`, with the counter on
either side. The update must be `i++`, `i--`, `i += n`, or `i -= n`, where `n` is a number whose
value is known, such as a literal (possibly negative) or a `const` variable that is set to one.
Other updates, such as `i *= 2` or `i += step` where `step` is a parameter, aren't checked.

When both sides of the condition are counters that the update changes, as in
`lo < hi; lo++, hi--`, the loop is reported if the difference between them doesn't move toward the
loop's end.


## Incorrect

```javascript
for (let i = 0; i < items.length; i--) {
    process(items[i]);
}
```

```javascript
for (let i = items.length - 1; i >= 0; i += 1) {
    process(items[i]);
}
```


## Correct

```javascript
for (let i = 0; i < items.length; i++) {
    process(items[i]);
}
```

```javascript
for (let i = items.length - 1; i >= 0; i -= 1) {
    process(items[i]);
}
```


## ESLint

This rule matches ESLint's [for-direction](https://eslint.org/docs/latest/rules/for-direction).
