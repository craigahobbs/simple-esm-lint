# no-empty-static-block

[simple-esm-lint rules](#url=README.md)

Disallow empty static blocks

This rule reports class `static` blocks that contain no statements and no comments. An empty static
block does nothing, so it is usually leftover or unfinished code.

A static block that contains only a comment is allowed, since the comment documents that it is
intentionally empty.


## Incorrect

```javascript
class Config {
    static {}
}
```


## Correct

```javascript
class Config {
    static {
        Config.defaults = loadDefaults();
    }
}

class Plugin {
    static {
        // Intentionally empty - subclasses register themselves
    }
}
```


## ESLint

This rule matches ESLint's [no-empty-static-block](https://eslint.org/docs/latest/rules/no-empty-static-block).
