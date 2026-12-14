# no-floating-promise

[simple-lint rules](#url=README.md)

Disallow ignoring the promise of a known async function call (missing 'await')

Calling an async function without `await` starts it but doesn't wait for it to finish. Its errors
become unhandled rejections, and code that follows runs before the work is done. This rule reports
three forms of the mistake:

- a call to a known async function as a statement in an async function, where `await` was most
  likely forgotten
- a call to a known async function used as a condition (in `if`, `while`, `do...while`, `for`, or
  `? :`) or negated with `!`. A promise is always truthy, so the condition never depends on the
  result.
- an async callback passed to `forEach`, which doesn't wait for the promises its callback returns

A known async function is an `async` function declaration or a `const` initialized with an async
function or arrow function, in the same file, or `this.method()` for an async method of the
enclosing class. Calls in statement position outside async functions aren't reported. To start an
async call without waiting for it on purpose, use `void` or handle the promise with `.catch()`.


## Incorrect

```javascript
async function saveUser(user) {
    await database.write(user);
}

export async function register(user) {
    saveUser(user);
    await sendWelcomeEmail(user);
}
```

```javascript
async function isAuthorized(user) {
    const roles = await fetchRoles(user);
    return roles.includes('admin');
}

export function handle(request) {
    if (isAuthorized(request.user)) {
        deleteAccount(request.params.id);
    }
}
```

```javascript
export async function saveAll(users) {
    users.forEach(async (user) => {
        await database.write(user);
    });
}
```


## Correct

```javascript
async function saveUser(user) {
    await database.write(user);
}

export async function register(user) {
    await saveUser(user);
    await sendWelcomeEmail(user);
}
```

```javascript
async function isAuthorized(user) {
    const roles = await fetchRoles(user);
    return roles.includes('admin');
}

export async function handle(request) {
    if (await isAuthorized(request.user)) {
        deleteAccount(request.params.id);
    }
}
```

```javascript
export async function saveAll(users) {
    for (const user of users) {
        await database.write(user);
    }
}
```

```javascript
async function refreshCache() {
    await cache.reload();
}

export async function start() {
    void refreshCache();
    await listen();
}
```


## ESLint

simple-lint adds this rule. ESLint has no core equivalent. typescript-eslint's
[no-floating-promises](https://typescript-eslint.io/rules/no-floating-promises/) and
[no-misused-promises](https://typescript-eslint.io/rules/no-misused-promises/) report these
mistakes for any promise, using type information.
