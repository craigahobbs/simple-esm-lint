# no-empty-pattern

[simple-esm-lint rules](#url=README.md)

Disallow empty destructuring patterns

This rule reports empty object and array destructuring patterns, such as `const {} = options` or
`const {data: {}} = response`. An empty pattern declares nothing. It's usually a mistake for a
default value: `{data = {}}` declares `data` with a default, but `{data: {}}` destructures `data`
into nothing.

Empty patterns are reported everywhere, including function parameters.


## Incorrect

```javascript
const {settings: {}} = config;
```

```javascript
export function render({}) {
    return '<div></div>';
}
```


## Correct

```javascript
const {settings = {}} = config;
```

```javascript
export function render() {
    return '<div></div>';
}
```


## ESLint

This rule matches ESLint's [no-empty-pattern](https://eslint.org/docs/latest/rules/no-empty-pattern),
with empty object patterns reported in function parameters too.
