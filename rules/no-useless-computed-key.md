# no-useless-computed-key

[simple-esm-lint rules](#url=README.md)

Disallow unnecessary computed property keys in objects and classes

This rule reports computed property keys that are a string or number literal, such as
`{['name']: value}`, in object literals, destructuring patterns, and classes. The brackets add
noise without changing the meaning, so write the key directly.

Computed keys that differ from their plain form are allowed: `['__proto__']` in an object literal
(the plain key sets the prototype), and `['constructor']` and `['prototype']` in classes where the
plain name has a special meaning or is a syntax error.


## Incorrect

```javascript
const headers = {['Content-Type']: 'application/json'};
```

```javascript
class Point {
    ['x'] = 0;

    ['toString']() {
        return `${this.x}`;
    }
}
```


## Correct

```javascript
const headers = {'Content-Type': 'application/json', [headerName]: headerValue};
```

```javascript
class Point {
    x = 0;

    ['constructor'] = 'not the constructor';

    toString() {
        return `${this.x}`;
    }
}
```


## ESLint

This rule matches ESLint's
[no-useless-computed-key](https://eslint.org/docs/latest/rules/no-useless-computed-key) with the
`enforceForClassMembers: true` option.
