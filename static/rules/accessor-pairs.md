# accessor-pairs

[simple-esm-lint rules](#url=README.md)

Enforce getter and setter pairs in objects and classes

This rule reports a setter that has no matching getter, in object literals and in classes (static
and instance members are checked separately). A property you can write but not read is almost
always a mistake: reading it silently returns `undefined`.

The rule also reports property descriptors passed to `Object.defineProperty`,
`Reflect.defineProperty`, `Object.defineProperties`, and `Object.create` that have a `set` function
but no `get` function. A getter without a setter (a read-only property) is allowed.


## Incorrect

```javascript
const settings = {
    set theme(value) {
        this.themeName = value;
    }
};
```

```javascript
class Player {
    set volume(level) {
        this.level = Math.min(level, 100);
    }
}
```

```javascript
Object.defineProperty(player, 'volume', {
    set(level) {
        player.level = level;
    }
});
```


## Correct

```javascript
const settings = {
    get theme() {
        return this.themeName;
    },
    set theme(value) {
        this.themeName = value;
    }
};
```

```javascript
class Player {
    get volume() {
        return this.level;
    }

    get muted() {
        return this.level === 0;
    }
}
```


## ESLint

This rule matches ESLint's [accessor-pairs](https://eslint.org/docs/latest/rules/accessor-pairs)
with the options `setWithoutGet: true`, `getWithoutSet: false`, and `enforceForClassMembers: true`.
