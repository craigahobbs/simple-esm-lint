# no-import-assign

[simple-esm-lint rules](#url=README.md)

Disallow assigning to imported bindings

Imported bindings are read-only: assigning to one throws a `TypeError`. This rule reports
assignments, increments, destructuring assignments, and `for...in` or `for...of` targets that write
to an imported name. For a namespace import (`import * as config`), it also reports writing or
deleting a member (`config.debug = true`), and passing the namespace to `Object.assign`,
`Object.defineProperty`, `Object.defineProperties`, `Object.freeze`, `Object.setPrototypeOf`,
`Reflect.defineProperty`, `Reflect.deleteProperty`, `Reflect.set`, or `Reflect.setPrototypeOf`.

Changing a property of an imported object, such as `settings.debug = true` after
`import {settings} from './config.js'`, is allowed.


## Incorrect

```javascript
import {count} from './counter.js';

count += 1;
```

```javascript
import * as config from './config.js';

config.debug = true;
```


## Correct

```javascript
import {increment} from './counter.js';

increment();
```

```javascript
import * as config from './config.js';

const options = {...config, debug: true};
```


## ESLint

This rule matches ESLint's [no-import-assign](https://eslint.org/docs/latest/rules/no-import-assign).
