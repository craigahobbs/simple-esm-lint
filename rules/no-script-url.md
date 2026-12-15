# no-script-url

[simple-esm-lint rules](#url=README.md)

Disallow `javascript:` URLs

This rule reports string literals and untagged template literals (without substitutions) that
start with `javascript:`, ignoring case. A `javascript:` URL runs its code when the browser
navigates to it, so it's a form of `eval`. Use an event listener instead.


## Incorrect

```javascript
link.href = 'javascript:void(0)';
```

```javascript
frame.src = `JavaScript:alert('hi')`;
```


## Correct

```javascript
link.href = '#';
link.addEventListener('click', (event) => {
    event.preventDefault();
});
```


## ESLint

This rule matches ESLint's [no-script-url](https://eslint.org/docs/latest/rules/no-script-url).
