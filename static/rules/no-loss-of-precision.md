# no-loss-of-precision

[simple-esm-lint rules](#url=README.md)

Disallow literal numbers that lose precision

JavaScript numbers are 64-bit floating point values, so they hold about 15-17 significant decimal
digits and integers exactly only up to 2<sup>53</sup> (9007199254740992). This rule reports number literals
whose value at runtime differs from what is written, because the literal has more precision than a
number can hold. The program silently uses a different value, often an off-by-one ID or an
overflowed constant.

Use a `BigInt` literal (`123n`) or a string for values that need more precision, or write the value
the number actually holds.


## Incorrect

```javascript
const maxId = 9007199254740993;
const ratio = 1.0000000000000001;
const mask = 0x20000000000001;
```


## Correct

```javascript
const maxId = 9007199254740993n;
const ratio = 1.000000000000001;
const mask = 0x1fffffffffffff;
const accountNumber = '12345678901234567890';
```


## ESLint

This rule matches ESLint's [no-loss-of-precision](https://eslint.org/docs/latest/rules/no-loss-of-precision).
