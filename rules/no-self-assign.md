# no-self-assign

[simple-esm-lint rules](#url=README.md)

Disallow assignments where both sides are exactly the same

This rule reports assigning a variable or property to itself, such as `count = count` or
`user.email = user.email`. Self-assignment does nothing, so it is almost always a mistake - usually
the wrong name on one side.

The rule checks `=`, `&&=`, `||=`, and `??=`. It compares variables, `this`, and property accesses,
including `obj.name` with `obj['name']`, and computed accesses by the same variable or literal
(`list[ix] = list[ix]`). It also matches up the elements of array and object destructuring, so
`[first, second] = [first, second]` is reported.

Compound assignments like `total += total` are not reported, and neither are computed properties
with calls or other expressions (`list[next()] = list[next()]`), which may refer to different
properties.


## Incorrect

```javascript
function update(user, data) {
    user.name = data.name;
    user.email = user.email;
}
```

```javascript
let first = 1;
let second = 2;
[first, second] = [first, second];
```


## Correct

```javascript
function update(user, data) {
    user.name = data.name;
    user.email = data.email;
}
```

```javascript
let first = 1;
let second = 2;
[first, second] = [second, first];
```


## ESLint

This rule matches ESLint's [no-self-assign](https://eslint.org/docs/latest/rules/no-self-assign),
with property assignments checked (`props` on).
