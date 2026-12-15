# no-useless-backreference

[simple-esm-lint rules](#url=README.md)

Disallow useless backreferences in regular expressions

A backreference, like `\1` or `\k<name>`, matches the text that its capturing group matched. If
the group can't have matched when the backreference is reached, the backreference always matches
the empty string. This rule reports backreferences that:

- appear inside the group they reference
- appear before the group (or after it, inside a lookbehind, which matches backward)
- are in a different alternative than the group
- reference a group inside a negative lookaround

The rule checks regular expression literals and string patterns passed to `RegExp(...)` or
`new RegExp(...)`. A backreference to a duplicate group name is reported only if every group with
that name is useless.


## Incorrect

```javascript
const repeated = /\1(\w)/;
const quoted = /(?<quote>['"]).*\k<quote>|\k<quote>/;
```

```javascript
const pair = /(?:(a)|b)\1|(c\2)/;
```


## Correct

```javascript
const repeated = /(\w)\1/;
const quoted = /(?<quote>['"]).*\k<quote>/;
const tag = new RegExp('<(\\w+)>.*</\\1>');
```


## ESLint

This rule matches ESLint's [no-useless-backreference](https://eslint.org/docs/latest/rules/no-useless-backreference).
