# max-len

[simple-esm-lint rules](#url=README.md)

Enforce a maximum line length (140 by default)

This rule reports lines longer than 140 characters. Long lines are hard to read, and they force
horizontal scrolling in editors, diffs, and code review tools.

To use a different maximum, use the `--max-len` command-line option:

```
npx simple-esm-lint --max-len 100 lib/
```

This is simple-esm-lint's only rule setting. From JavaScript, use the `lint` function's `maxLen` option.

Every line counts, including comments, strings, template literals, and URLs. A tab counts as the
spaces needed to reach the next multiple of 4 columns. A character outside the Basic Multilingual
Plane, such as an emoji, counts as one character.


## Incorrect

```javascript
export const message = `The configuration file "${configPath}" could not be loaded because line ${lineNumber} has an error: ${error.message}`;
```


## Correct

```javascript
export const message = `The configuration file "${configPath}" could not be loaded ` +
    `because line ${lineNumber} has an error: ${error.message}`;
```


## ESLint

This rule matches ESLint's [max-len](https://eslint.org/docs/latest/rules/max-len) with its `code`
option set to the maximum line length and a tab width of 4. Comments, strings, and URLs aren't
exempt.
