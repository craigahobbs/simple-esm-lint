# no-irregular-whitespace

[simple-esm-lint rules](#url=README.md)

Disallow irregular whitespace

This rule reports invisible and unusual whitespace characters: vertical tab, form feed, next line
(U+0085), no-break space (U+00A0), ogham space mark (U+1680), Mongolian vowel separator (U+180E),
the U+2000 to U+200B spaces (including the zero-width space), line separator (U+2028), paragraph
separator (U+2029), narrow no-break space (U+202F), medium mathematical space (U+205F),
ideographic space (U+3000), and the byte order mark (U+FEFF). They usually arrive by copying code
from a web page or a word processor. They look like ordinary spaces, or like nothing, so they cause
confusing syntax errors, unexpected text in output, and comparisons that fail for no visible
reason.

The characters are reported anywhere in the source, including comments, template literals, and
regular expressions, except inside string literals. A byte order mark at the start of a file is
allowed. To include one of these characters in a template literal or regular expression, use
an escape such as `\u00a0`.


## Incorrect

The template literal below contains a no-break space (U+00A0) between `Total:` and the value,
instead of an ordinary space.

```javascript
const label = `Total: ${total}`;
```


## Correct

```javascript
const label = `Total:\u00a0${total}`;
const unit = 'kg\u00a0';
```


## ESLint

This rule matches ESLint's [no-irregular-whitespace](https://eslint.org/docs/latest/rules/no-irregular-whitespace),
with string literals skipped and comments, template literals, and regular expressions checked.
