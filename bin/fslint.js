#!/usr/bin/env node
// Licensed under the MIT License
// https://github.com/craigahobbs/fslint/blob/main/LICENSE

import {main} from '../lib/main.js';
import process from 'node:process';

process.exitCode = main(process.argv.slice(2));
