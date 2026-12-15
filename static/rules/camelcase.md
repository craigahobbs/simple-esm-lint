# camelcase

[simple-esm-lint rules](#url=README.md)

Enforce camelcase naming convention

This rule reports names that contain an underscore, such as `user_name`, so that names are
consistently written in camelCase (`userName`). Leading and trailing underscores are ignored, and
all-uppercase constant names such as `MAX_SIZE` are allowed.

The rule checks variable, function, class, and parameter declarations, imports, labels, re-export
names, object literal and class member names, and properties that are assigned (`obj.user_name = 1`).
It doesn't report reading a property (`response.user_name`), since you often can't choose the
property names of external data. Uses of a badly named variable are reported too, except as a call
callee, a call argument, or a default value.


## Incorrect

```javascript
const user_name = 'Ada';
```

```javascript
function get_total(item_list) {
    return item_list.length;
}
```

```javascript
const options = {max_retries: 3};
request.retry_count = 0;
```


## Correct

```javascript
const userName = 'Ada';
const MAX_RETRIES = 3;
const _private = true;
```

```javascript
function getTotal(itemList) {
    return itemList.length;
}
```

```javascript
// Reading a property isn't reported
const name = response.user_name;
```


## ESLint

This rule matches ESLint's [camelcase](https://eslint.org/docs/latest/rules/camelcase) with the
default options (`properties: "always"`, with destructuring, imports, and globals all checked).
