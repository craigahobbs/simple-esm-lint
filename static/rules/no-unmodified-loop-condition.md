# no-unmodified-loop-condition

[simple-esm-lint rules](#url=README.md)

Disallow loop conditions whose variables are never modified in the loop

This rule reports variables in the condition of a `while`, `do-while`, or `for` loop that are never
modified by the loop. If nothing in the loop changes the condition, the loop either never runs or
never ends - usually the loop updates the wrong variable, or the update was forgotten.

The condition is split into parts by `&&`, `||`, and `??`. A comparison or `? :` part is reported
only if none of its variables are modified, so `while (low < high)` is fine if the loop changes
either `low` or `high`. A part that contains a function call, `new`, a property access, `yield`, or a
tagged template is not checked, since it can change without the variables changing.

A variable counts as modified if it is assigned anywhere inside the loop, including its condition
and update, or inside a function declaration that the loop refers to.


## Incorrect

```javascript
const count = items.length;
let index = 0;
while (index < count) {
    console.log(items[index]);
}
```

```javascript
let attempts = 0;
let connected = false;
while (!connected && attempts < 5) {
    connected = tryConnect();
}
```


## Correct

```javascript
const count = items.length;
let index = 0;
while (index < count) {
    console.log(items[index]);
    index++;
}
```

```javascript
let attempts = 0;
let connected = false;
while (!connected && attempts < 5) {
    connected = tryConnect();
    attempts++;
}
```

```javascript
// The variable is modified by a function the loop calls
let pending = true;
function finish() {
    pending = false;
}
while (pending) {
    step(finish);
}
```


## ESLint

This rule matches ESLint's
[no-unmodified-loop-condition](https://eslint.org/docs/latest/rules/no-unmodified-loop-condition).
