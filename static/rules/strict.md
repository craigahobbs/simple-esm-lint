# strict

[simple-esm-lint rules](#url=README.md)

Require or disallow strict mode directives

ES modules are always strict mode code, so this rule reports every `'use strict'` statement as
unnecessary. A `'use strict'` directive in a function with default, destructured, or rest parameters
is a syntax error, so a parenthesized `('use strict')` statement in such a function is reported as
such.


## Incorrect

```javascript
'use strict';

export function parse(text) {
    return JSON.parse(text);
}
```

```javascript
export function parse(text) {
    'use strict';
    return JSON.parse(text);
}
```


## Correct

```javascript
export function parse(text) {
    return JSON.parse(text);
}
```


## ESLint

This rule matches ESLint's [strict](https://eslint.org/docs/latest/rules/strict) for ES modules,
where it reports all `'use strict'` directives (the `"safe"` option).
