# no-unused-vars

[simple-esm-lint rules](#url=README.md)

Disallow unused variables

This rule reports variables, functions, classes, imports, parameters, and `catch` parameters that are
declared but never read. An unused declaration is dead code that a reader has to understand anyway,
and it often points to a bug - a value that was computed but then forgotten, or a misspelled name
used instead.

Assigning a variable doesn't count as using it, and neither does updating it from itself in a
statement (`count++`, `count += 1`, or `count = count + 1`). A function or class that only refers to
itself, as in recursion, is unused. Exported declarations are used. Each variable of a destructuring
pattern is checked separately, including the variables beside a `...rest` element.

A plain parameter is reported only if no later parameter is used, so a parameter needed to reach a
later one is allowed. Destructured parameters and parameters with a default value are reported even
when a later parameter is used. Parameters whose names start with `_` are allowed, and so are setter
parameters. The
`_` allowance applies only to parameters - not to variables or `catch` parameters. Use `catch {` with
no parameter when the error isn't needed.

A name declared in a `/* global */` comment and never used is reported too.


## Incorrect

```javascript
import {format, parse} from './util.js';

export function show(value) {
    return format(value);
}
```

```javascript
export function handle(request, response, next) {
    response.send('ok');
}
```

```javascript
let retries = 0;

export function retry() {
    retries++;
}
```

```javascript
try {
    save();
} catch (error) {
    showMessage('Save failed');
}
```


## Correct

```javascript
import {format} from './util.js';

export function show(value) {
    return format(value);
}
```

```javascript
export function handle(_request, response) {
    response.send('ok');
}
```

```javascript
let retries = 0;

export function retry() {
    retries++;
    return retries < 3;
}
```

```javascript
try {
    save();
} catch {
    showMessage('Save failed');
}
```


## ESLint

This rule matches ESLint's [no-unused-vars](https://eslint.org/docs/latest/rules/no-unused-vars) with
parameters checked after the last used parameter (`args: "after-used"`), parameters matching `^_`
allowed (`argsIgnorePattern`), `catch` parameters checked (`caughtErrors: "all"`), and the siblings of
rest elements checked (`ignoreRestSiblings` off).
