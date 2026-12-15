# no-misleading-character-class

[simple-esm-lint rules](#url=README.md)

Disallow multi-code-point characters in regular expression character classes

A character class like `[abc]` matches a single code point (or, without the `u` or `v` flag, a
single UTF-16 code unit). Some characters that look like one character are made of several, so a
class containing one matches each part separately rather than the whole character. This rule
reports character classes in regular expression literals, and in `RegExp` calls whose arguments
have a known value (such as string literals, constants, and concatenations of them), that contain:

- a surrogate pair (such as an emoji outside the Basic Multilingual Plane) without the `u` or `v`
  flag
- a base character followed by a combining mark, such as `A` followed by U+0301 (combining acute
  accent)
- an emoji followed by a skin tone modifier (U+1F3FB to U+1F3FF)
- a pair of regional indicator symbols, which form a national flag
- characters joined by a zero-width joiner (U+200D)

Characters written as escapes, such as `\u0301`, are checked too. Use the `u` flag for surrogate
pairs, and an alternation such as `(?:...|...)` for multi-code-point characters.


## Incorrect

```javascript
const rThumbs = /^[\uD83D\uDC4D\uD83D\uDC4E]$/;
```

```javascript
const rAccented = /[e\u0301a\u0301]/u;
```

```javascript
const rFamily = /^[\u{1F468}\u200D\u{1F469}\u200D\u{1F466}]$/u;
```


## Correct

```javascript
const rThumbs = /^[\u{1F44D}\u{1F44E}]$/u;
```

```javascript
const rAccented = /(?:e\u0301|a\u0301)/u;
```

```javascript
const rFamily = /^\u{1F468}\u200D\u{1F469}\u200D\u{1F466}$/u;
```


## ESLint

This rule matches ESLint's
[no-misleading-character-class](https://eslint.org/docs/latest/rules/no-misleading-character-class),
with escaped characters checked.
