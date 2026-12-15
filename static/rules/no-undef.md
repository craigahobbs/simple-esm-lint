# no-undef

[simple-esm-lint rules](#url=README.md)

Disallow the use of undeclared variables and confusing browser globals

This rule reports references to variables that are not declared in the file and are not known
globals. An undeclared name is usually a typo, a missing import, or a missing declaration, and it
throws a `ReferenceError` when the code runs. The known globals are the ECMAScript and browser
globals, plus names declared in a `/* global name */` comment. A name used only as the operand
of `typeof` is not reported, so
`typeof process !== 'undefined'` checks are allowed.

The rule also reports browser globals whose names are easy to use by accident without `window.`,
such as `name`, `event`, `status`, `parent`, `length`, `top`, `open`, and `close`. For example, a
function that uses `event` without declaring it gets the global `window.event` instead of an error.
Use `window.name` if the global is intended, otherwise declare the variable. A local variable or
parameter with one of these names is fine, and so is a name that is declared with a
`/* global name */` comment or the `--global` option.

When an undeclared name matches a member of the enclosing class, and the reference is where `this` is
that class (in a method, field initializer, or static block, or an arrow function inside one), the
message suggests `this.name`.


## Incorrect

```javascript
export function exit(code) {
    process.exit(code);
}
```

```javascript
export function handleClick() {
    console.log(event.target);
}
```

```javascript
export class Counter {
    count = 0;

    increment() {
        count += 1;
    }
}
```


## Correct

```javascript
export const isNode = typeof process !== 'undefined';
```

```javascript
export function handleClick(event) {
    console.log(event.target);
}
```

```javascript
export class Counter {
    count = 0;

    increment() {
        this.count += 1;
    }
}
```


## ESLint

This rule matches ESLint's [no-undef](https://eslint.org/docs/latest/rules/no-undef), with `typeof`
operands allowed. simple-esm-lint adds the confusing browser globals check and the `this.name`
suggestion.
