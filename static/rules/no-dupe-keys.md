# no-dupe-keys

[simple-esm-lint rules](#url=README.md)

Disallow duplicate keys in object literals

This rule reports an object literal property whose key was already used earlier in the same
object. The later value silently replaces the earlier one, which is usually a copy-paste error or a
merge mistake.

Keys are compared by value, so `'name'` and `name` are the same key, as are `1` and `0x1`. A getter
and setter pair with the same name is allowed. Computed keys other than literals aren't checked.


## Incorrect

```javascript
const defaults = {
    timeout: 5000,
    retries: 3,
    timeout: 10000
};
```

```javascript
const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'Accept': 'text/html'
};
```


## Correct

```javascript
const defaults = {
    timeout: 10000,
    retries: 3
};
```

```javascript
const temperature = {
    celsius: 20,
    get fahrenheit() {
        return this.celsius * 9 / 5 + 32;
    },
    set fahrenheit(value) {
        this.celsius = (value - 32) * 5 / 9;
    }
};
```


## ESLint

This rule matches ESLint's [no-dupe-keys](https://eslint.org/docs/latest/rules/no-dupe-keys).
