# for-direction

[simple-lint rules](#url=README.md)

Enforce a 'for' loop update clause that moves the counter in the right direction

This rule reports a `for` loop whose update clause moves the counter away from the loop's end
condition. For example, a loop that runs while `i < length` but decrements `i` never ends (or runs
until the counter is out of range). This is almost always a typo.

The condition must compare the counter variable using `<`, `<=`, `>`, or `>=`, with the counter on
either side. The update must be `i++`, `i--`, `i += n`, or `i -= n`, where `n` is a number literal
(possibly negative). Other updates, such as `i += step` or `i *= 2`, aren't checked.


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
