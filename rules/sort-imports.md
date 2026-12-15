# sort-imports

[simple-esm-lint rules](#url=README.md)

Enforce sorted import declarations within modules

This rule keeps import declarations in a consistent order, so imports are easy to find and merges
are less likely to conflict. Imports are ordered first by their syntax:

1. side-effect imports with no names (`import './setup.js'`)
2. namespace imports (`import * as path from 'node:path'`)
3. imports of more than one name (`import {readFile, writeFile} from 'node:fs'`), including a default
   import with other names (`import React, {useState} from 'react'`)
4. imports of a single name (`import test from 'node:test'`)

Imports with the same syntax are sorted by their first local name - not by module path. The names
inside braces must also be sorted, by local name. Sorting is case-sensitive, by character code, so
uppercase names come before lowercase names. Blank lines and other statements between imports don't
start a new group.


## Incorrect

```javascript
import test from 'node:test';
import assert from 'node:assert';
```

```javascript
// Sorted by module path, but not by name
import {readFile} from 'node:fs';
import {join} from 'node:path';
```

```javascript
import assert from 'node:assert';
import {readFile, writeFile} from 'node:fs';
```

```javascript
import {writeFile, readFile} from 'node:fs';
```


## Correct

```javascript
import './setup.js';
import * as path from 'node:path';
import {Server, createServer} from 'node:http';
import {readFile, writeFile} from 'node:fs';
import assert from 'node:assert';
import {join} from 'node:path';
```


## ESLint

This rule matches ESLint's [sort-imports](https://eslint.org/docs/latest/rules/sort-imports) with its
default options - case-sensitive, syntax order none, all, multiple, single, and no separate groups.
