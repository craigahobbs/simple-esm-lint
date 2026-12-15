# no-prototype-builtins

[simple-esm-lint rules](#url=README.md)

Disallow calling some Object.prototype methods directly on objects

This rule reports calling `hasOwnProperty`, `isPrototypeOf`, or `propertyIsEnumerable` as a method of
an object, such as `settings.hasOwnProperty('theme')`. It also reports computed and optional calls
like `settings['hasOwnProperty']('theme')` and `settings?.hasOwnProperty('theme')`.

These methods come from `Object.prototype`, and not every object has them. An object created with
`Object.create(null)` has no prototype, so the call throws. An object built from outside data (for
example, parsed JSON) can have its own `hasOwnProperty` key that hides the method. Use
`Object.hasOwn`, or call the method from `Object.prototype` with `.call`.


## Incorrect

```javascript
if (settings.hasOwnProperty('theme')) {
    applyTheme(settings.theme);
}
```

```javascript
const isWidget = Widget.prototype.isPrototypeOf(value);
```


## Correct

```javascript
if (Object.hasOwn(settings, 'theme')) {
    applyTheme(settings.theme);
}
```

```javascript
const isWidget = Object.prototype.isPrototypeOf.call(Widget.prototype, value);
const isListed = Object.prototype.propertyIsEnumerable.call(record, 'id');
```


## ESLint

This rule matches ESLint's [no-prototype-builtins](https://eslint.org/docs/latest/rules/no-prototype-builtins).
