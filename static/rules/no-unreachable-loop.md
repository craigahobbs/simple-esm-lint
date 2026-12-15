# no-unreachable-loop

[simple-esm-lint rules](#url=README.md)

Disallow loops with a body that allows only one iteration

This rule reports `while`, `do-while`, `for`, `for-in`, and `for-of` loops whose body always exits the loop - every path
ends with `break`, `return`, or `throw` - and has no `continue` for the loop. Such a loop runs its
body at most once, so it is either a mistake (often a `return` or `break` that belongs inside an
`if`) or an `if` statement written as a loop.


## Incorrect

```javascript
function findFirstEven(numbers) {
    for (let ix = 0; ix < numbers.length; ix++) {
        if (numbers[ix] % 2 === 0) {
            return numbers[ix];
        }
        return null;
    }
}
```

```javascript
while (queue.length !== 0) {
    const task = queue.shift();
    run(task);
    break;
}
```


## Correct

```javascript
function findFirstEven(numbers) {
    for (let ix = 0; ix < numbers.length; ix++) {
        if (numbers[ix] % 2 === 0) {
            return numbers[ix];
        }
    }
    return null;
}
```

```javascript
function firstKey(object) {
    const [key = null] = Object.keys(object);
    return key;
}
```


## ESLint

This rule matches ESLint's [no-unreachable-loop](https://eslint.org/docs/latest/rules/no-unreachable-loop).
