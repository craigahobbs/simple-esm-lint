# no-this-before-super

[simple-esm-lint rules](#url=README.md)

Disallow 'this'/'super' before calling 'super()' in constructors

In the constructor of a derived class (a class with `extends`), `this` doesn't exist until `super()`
is called. Using `this` or `super.x` before then throws a `ReferenceError`.

This rule reports `this` and `super` used where `super()` may not have been called yet. It follows
the paths through the constructor - `if`/`else`, conditional and logical expressions, loops,
`switch`, and `try` - so `this` after a `super()` call that only happens on some paths is reported.
Uses inside nested functions are not reported, since they may run later. Classes that extend `null`
are not checked.


## Incorrect

```javascript
class Dialog extends Component {
    constructor(props) {
        this.isOpen = false;
        super(props);
    }
}
```

```javascript
class Dialog extends Component {
    constructor(props) {
        if (props.modal) {
            super(props);
        }
        this.isOpen = false;
    }
}
```


## Correct

```javascript
class Dialog extends Component {
    constructor(props) {
        super(props);
        this.isOpen = false;
    }
}
```

```javascript
class Dialog extends Component {
    constructor(props) {
        if (props.modal) {
            super({...props, 'backdrop': true});
        } else {
            super(props);
        }
        this.isOpen = false;
    }
}
```


## ESLint

This rule matches ESLint's [no-this-before-super](https://eslint.org/docs/latest/rules/no-this-before-super).
