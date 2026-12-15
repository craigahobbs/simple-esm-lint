# array-callback-return

[simple-esm-lint rules](#url=README.md)

Require return values in array method callbacks

This rule checks function and arrow function callbacks passed directly to the array methods that
use the callback's return value: `every`, `filter`, `find`, `findIndex`, `findLast`,
`findLastIndex`, `flatMap`, `map`, `reduce`, `reduceRight`, `some`, `sort`, and `toSorted`, and the
second argument of `Array.from` (or a typed array's `from`, such as `Uint8Array.from`) and
`Array.fromAsync`. It reports a `return` statement without a value, and a callback
whose end can be reached without returning. A callback that forgets to return produces `undefined`
for every element, so `map` returns an array of `undefined` and `filter` returns an empty array.

A callback may end by throwing instead of returning. Callbacks of `forEach` aren't checked, and
neither are generator callbacks or async callbacks (except for `Array.fromAsync`). The method is
recognized by name, on any object. A callback is also found through `&&`, `||`, `??`, and `? :`
expressions, and when it is returned from an immediately-invoked function.


## Incorrect

```javascript
const names = users.map((user) => {
    user.name.trim();
});
```

```javascript
const adults = people.filter(function (person) {
    if (person.age >= 18) {
        return true;
    }
});
```

```javascript
const labels = Array.from(items, (item) => {
    console.log(item.label);
});
```


## Correct

```javascript
const names = users.map((user) => user.name.trim());
```

```javascript
const adults = people.filter(function (person) {
    return person.age >= 18;
});
```

```javascript
const labels = Array.from(items, (item) => item.label);
```

```javascript
items.forEach((item) => {
    console.log(item.label);
});
```


## ESLint

This rule matches ESLint's [array-callback-return](https://eslint.org/docs/latest/rules/array-callback-return),
with implicit `return;` statements disallowed and `forEach` callbacks not checked.
