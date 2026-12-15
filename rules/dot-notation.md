# dot-notation

[simple-esm-lint rules](#url=README.md)

Enforce dot notation whenever possible

This rule reports property access with brackets and a constant name that could be written with a
dot, such as `user['name']` or ``user[`name`]``. Dot notation is shorter and easier to read, and
it makes the code consistent.

A name is reported if it is a valid ASCII identifier: letters, digits, `_`, and `$`, not starting
with a digit. Reserved words like `class` are reported too, since `obj.class` is valid. Names with
spaces, dashes, or non-ASCII characters, numbers, and computed expressions are allowed. The rule
applies only to property access; quoted keys in object literals are fine.


## Incorrect

```javascript
const name = user['name'];
config['timeout'] = 5000;
const type = node[`type`];
```


## Correct

```javascript
const name = user.name;
config.timeout = 5000;
const type = node.type;
const contentType = headers['content-type'];
const first = items[0];
const value = record[fieldName];
```


## ESLint

This rule matches ESLint's [dot-notation](https://eslint.org/docs/latest/rules/dot-notation), with
keywords allowed as dot-notation names.
