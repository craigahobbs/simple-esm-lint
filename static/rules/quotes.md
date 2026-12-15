# quotes

[simple-esm-lint rules](#url=README.md)

Enforce single quotes (double quotes allowed to avoid escaping)

This rule reports strings written with double quotes. Using one quote style throughout makes code
consistent and easier to scan.

A double-quoted string that contains a single quote is allowed, so it doesn't need escaping
(`"It's done"`). Template literals are always allowed. The rule applies to every string literal,
including import paths, quoted property names, and directives like `"use strict"`.


## Incorrect

```javascript
import {readFile} from "node:fs";

const message = "File not found";
const headers = {"Content-Type": "application/json"};
```


## Correct

```javascript
import {readFile} from 'node:fs';

const message = 'File not found';
const headers = {'Content-Type': 'application/json'};
const notice = "It's done";
const greeting = `Hello, ${name}`;
```


## ESLint

This rule matches ESLint's [quotes](https://eslint.org/docs/latest/rules/quotes) with single quotes,
double quotes allowed to avoid escaping (`avoidEscape`), and template literals allowed
(`allowTemplateLiterals`).
