# no-useless-rename

[simple-esm-lint rules](#url=README.md)

Disallow renaming import, export, and destructured assignments to the same name

This rule reports renaming a binding to its own name: `{name: name}` in destructuring,
`import {name as name}`, and `export {name as name}`. The rename has no effect, so the shorter form
is easier to read.


## Incorrect

```javascript
const {width: width, height: height = 0} = size;
```

```javascript
import {format as format} from './util.js';
export {format as format};
```


## Correct

```javascript
const {width, height = 0} = size;
const {title: pageTitle} = page;
```

```javascript
import {format} from './util.js';
export {format, format as formatText};
```


## ESLint

This rule matches ESLint's [no-useless-rename](https://eslint.org/docs/latest/rules/no-useless-rename).
