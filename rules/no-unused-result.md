# no-unused-result

[simple-esm-lint rules](#url=README.md)

Disallow calling methods and functions that return a new value without using the result

This rule reports a call used as a statement whose result is thrown away, when the function doesn't
change anything and only returns a new value. For example, `name.trim();` doesn't trim `name` - it
returns a trimmed copy. Discarding the result means the call did nothing, which is almost always a
bug.

The rule reports these calls:

- the string and array methods `concat`, `padEnd`, `padStart`, `repeat`, `replace`, `replaceAll`,
  `slice`, `substring`, `toLowerCase`, `toReversed`, `toSorted`, `toSpliced`, `toUpperCase`, `trim`,
  `trimEnd`, and `trimStart`
- the global functions `parseInt`, `parseFloat`, `String`, `Number`, `Boolean`, `isNaN`, `isFinite`,
  `encodeURI`, `encodeURIComponent`, `decodeURI`, and `decodeURIComponent`
- every `Math` function, `JSON.stringify`, `Array.from`, `Array.isArray`, `Array.of`, the `Number`
  functions `isFinite`, `isInteger`, `isNaN`, `isSafeInteger`, `parseFloat`, and `parseInt`, and the
  `Object` functions `entries`, `fromEntries`, `getOwnPropertyNames`, `getPrototypeOf`, `hasOwn`,
  `is`, `keys`, and `values`

A method is reported only when it is called with the number of arguments the built-in method takes,
so a different method with the same name, like `location.replace(url)`, is not reported. Methods
called on `this` or `super` are not reported. Methods that change their object, like `sort`,
`reverse`, and `splice`, are fine.

A `replace` or `replaceAll` call isn't reported when its replacement is a function, which may be
called for its side effects, or when it is called on a `classList`, whose `replace` method changes
the list.

A call of `encodeURI`, `encodeURIComponent`, `decodeURI`, `decodeURIComponent`, or `JSON.stringify`
isn't reported when it is a statement of a `try` block. These functions throw for a value they
can't convert, so the call may be there to find out whether it throws.


## Incorrect

```javascript
function normalizeName(name) {
    name.trim();
    name.toLowerCase();
    return name;
}
```

```javascript
const scores = [72, 95, 88];
scores.toSorted((a, b) => a - b);
```

```javascript
items.concat(newItems);
```


## Correct

```javascript
function normalizeName(name) {
    return name.trim().toLowerCase();
}
```

```javascript
const scores = [72, 95, 88];
scores.sort((a, b) => a - b);
const ranked = scores.toSorted((a, b) => b - a);
```

```javascript
items.push(...newItems);
location.replace('/login');
```


## ESLint

ESLint's
[no-unused-expressions](https://eslint.org/docs/latest/rules/no-unused-expressions) is related:
it reports expressions that have no effect.
