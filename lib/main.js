// Licensed under the MIT License
// https://github.com/craigahobbs/simple-esm-lint/blob/main/LICENSE

/** @module lib/main */

import {dirname, join, relative, resolve, sep} from 'node:path';
import {existsSync, readFileSync, readdirSync, statSync} from 'node:fs';
import {getPatternIdentifiers, parse} from './parser.js';
import {lint, ruleNames} from './linter.js';
import process from 'node:process';


// The JavaScript module file extensions
const rJavaScriptFile = /\.m?js$/;

// The number of problems at which the problem counts by rule are reported
const ruleSummaryCount = 50;


const usage = `\
usage: simple-esm-lint [-h] [--ignore-pattern GLOB]... [--disable RULE]... [--global NAME]...
                       [--max-len N] PATH...

simple-esm-lint - find errors and inconsistencies in JavaScript ES modules

positional arguments:
  PATH                   the JavaScript files or directories to lint

options:
  -h, --help             show this help message and exit
  --ignore-pattern GLOB  ignore files and directories matching the glob pattern (relative to the current directory)
  --disable RULE         disable a rule
  --global NAME          define a global variable (e.g. "process")
  --max-len N            the maximum line length (default is 140)

The rules are documented at https://craigahobbs.github.io/simple-esm-lint/rules/`;


/**
 * The simple-esm-lint command-line application entry point
 *
 * @param {string[]} args - The command-line arguments
 * @param {Object} [options = {}] - The options object
 * @param {string} [options.cwd] - The current working directory (default is process.cwd())
 * @param {function} [options.log] - The output function (default is console.log)
 * @returns {number} The process exit code - 0 if no problems, 1 if problems were found, 2 on usage error
 */
export function main(args, options = {}) {
    const log = options.log ?? console.log;
    try {
        return lintPaths(args, options.cwd ?? process.cwd(), log);
    } catch (error) {
        // A file system error (e.g. a file that can't be read) is a usage error - anything else is a bug
        if (error.syscall === undefined) {
            throw error;
        }
        log(`simple-esm-lint: error: ${error.message}`);
        return 2;
    }
}


// Lint the paths of the command-line arguments - returns the process exit code
function lintPaths(args, cwd, log) {
    // Parse the arguments ("--option value" or "--option=value")
    const paths = [];
    const ignorePatterns = [];
    const rules = new Set(ruleNames);
    const globals = [];
    let maxLen = 140;
    for (let ix = 0; ix < args.length; ix++) {
        const [, arg = args[ix], argValue = null] = /^(--[a-z-]+)=(.*)$/s.exec(args[ix]) ?? [];
        if (arg === '-h' || arg === '--help') {
            log(usage);
            return 0;
        } else if (arg === '--ignore-pattern' || arg === '--disable' || arg === '--global' || arg === '--max-len') {
            if (argValue === null && ix + 1 === args.length) {
                log(`simple-esm-lint: error: argument ${arg}: expected one argument\n\n${usage}`);
                return 2;
            }
            const value = argValue ?? args[++ix];
            if (arg === '--ignore-pattern') {
                ignorePatterns.push(globToRegExp(value));
            } else if (arg === '--global') {
                globals.push(value);
            } else if (arg === '--max-len') {
                if (!/^[1-9]\d*$/.test(value)) {
                    log(`simple-esm-lint: error: argument --max-len: invalid line length '${value}'\n\n${usage}`);
                    return 2;
                }
                maxLen = Number(value);
            } else if (ruleNames.has(value)) {
                rules.delete(value);
            } else {
                log(`simple-esm-lint: error: unknown rule '${value}'\n\n${usage}`);
                return 2;
            }
        } else if (arg.startsWith('-')) {
            log(`simple-esm-lint: error: unrecognized argument '${args[ix]}'\n\n${usage}`);
            return 2;
        } else {
            paths.push(arg);
        }
    }
    if (paths.length === 0) {
        log(`simple-esm-lint: error: no paths specified\n\n${usage}`);
        return 2;
    }

    // Collect the files
    const files = [];
    for (const path of paths) {
        const absPath = resolve(cwd, path);
        if (!existsSync(absPath)) {
            log(`simple-esm-lint: error: no such file or directory '${path}'`);
            return 2;
        }
        collectFiles(absPath, files);
    }

    // A file is ignored if an ignore pattern matches the file or any of its directories
    const isIgnored = (file) => {
        const parts = relative(cwd, file).split(sep);
        return parts.some((part, ix) => {
            const path = parts.slice(0, ix + 1).join('/');
            return ignorePatterns.some((pattern) => pattern.test(path));
        });
    };

    // Lint the files
    const exportsCache = new Map();
    const ruleCounts = new Map();
    let problemCount = 0;
    for (const file of [...new Set(files)].filter((filePath) => !isIgnored(filePath)).sort()) {
        const messages = lint(readFileSync(file, 'utf8'), {
            rules,
            globals,
            maxLen,
            'resolveImport': (specifier) => resolveImport(resolve(dirname(file), specifier), exportsCache)
        });
        const displayPath = relative(cwd, file);
        for (const message of messages) {
            const {ruleId} = message;
            log(`${displayPath}:${message.line}:${message.column}: ${message.message}${ruleId ? ` (${ruleId})` : ''}`);
            if (ruleId !== null) {
                ruleCounts.set(ruleId, (ruleCounts.get(ruleId) ?? 0) + 1);
            }
        }
        problemCount += messages.length;
    }
    if (problemCount === 0) {
        return 0;
    }
    log(`\n${problemCount} problem${problemCount === 1 ? '' : 's'}`);

    // When there are many problems, report the problem counts by rule to help decide which rules to fix or disable
    if (problemCount >= ruleSummaryCount && ruleCounts.size !== 0) {
        const counts = [...ruleCounts].sort(([ruleA, countA], [ruleB, countB]) => countB - countA || ruleA.localeCompare(ruleB));
        const width = `${counts[0][1]}`.length;
        log('\nProblems by rule (fix them, or use "--disable RULE" to turn off a rule):\n');
        for (const [ruleId, count] of counts) {
            log(`  ${`${count}`.padStart(width)}  ${ruleId}`);
        }
    }
    return 1;
}


// Collect the JavaScript files of a path (links to directories and broken links are skipped)
function collectFiles(path, files) {
    if (statSync(path).isDirectory()) {
        for (const entry of readdirSync(path, {'withFileTypes': true})) {
            if (entry.name.startsWith('.') || entry.name === 'node_modules') {
                continue;
            }
            const entryPath = join(path, entry.name);
            if (entry.isDirectory()) {
                collectFiles(entryPath, files);
            } else if (rJavaScriptFile.test(entry.name) && statSync(entryPath, {'throwIfNoEntry': false})?.isFile()) {
                files.push(entryPath);
            }
        }
    } else {
        files.push(path);
    }
}


/**
 * Convert a glob pattern to a regular expression ("**" matches any path, "*" and "?" match within a path segment)
 *
 * @param {string} glob - The glob pattern
 * @returns {RegExp}
 */
export function globToRegExp(glob) {
    const pattern = glob.replace(/^\.\//, '').replace(/(?<=.)\/$/, '').replace(/\*\*\/?|[*?]|[.+^${}()|[\]\\]/g, (match) => {
        if (match.startsWith('**')) {
            return `(?:.*/)?${match.endsWith('/') ? '' : '.*'}`;
        }
        if (match === '*') {
            return '[^/]*';
        }
        return match === '?' ? '[^/]' : `\\${match}`;
    });
    return new RegExp(`^${pattern}$`);
}


// Resolve an import path - returns an object with "exists" and "exports" (Set of export names or null if unknown)
function resolveImport(path, exportsCache) {
    if (!existsSync(path) || !statSync(path).isFile()) {
        return {'exists': false, 'exports': null};
    }
    const visit = {'seen': new Set(), 'isCyclic': false};
    return {'exists': true, 'exports': rJavaScriptFile.test(path) ? getModuleExports(path, exportsCache, visit) : null};
}


// Get the export names of a module file (or null if unknown) - "visit" is the state of the visit of a module and the
// modules it re-exports
function getModuleExports(path, exportsCache, visit) {
    if (exportsCache.has(path)) {
        return exportsCache.get(path);
    }
    const {seen} = visit;
    if (seen.has(path)) {
        visit.isCyclic = true;
        return new Set();
    }
    const isRoot = seen.size === 0;
    seen.add(path);

    let exports = new Set();
    try {
        const ast = parse(readFileSync(path, 'utf8'));
        for (const node of ast.body) {
            if (node.type === 'ExportNamedDeclaration') {
                if (node.declaration !== null) {
                    const {declaration} = node;
                    if (declaration.type === 'VariableDeclaration') {
                        for (const decl of declaration.declarations) {
                            for (const ident of getPatternIdentifiers(decl.id)) {
                                exports.add(ident.name);
                            }
                        }
                    } else {
                        exports.add(declaration.id.name);
                    }
                }
                for (const spec of node.specifiers) {
                    exports.add(spec.exported.name ?? spec.exported.value);
                }
            } else if (node.type === 'ExportDefaultDeclaration') {
                exports.add('default');
            } else if (node.type === 'ExportAllDeclaration') {
                if (node.exported !== null) {
                    exports.add(node.exported.name ?? node.exported.value);
                } else {
                    const source = node.source.value;
                    const sourcePath = resolve(dirname(path), source);
                    const sourceExports = /^\.{1,2}\//.test(source) ? getModuleExports(sourcePath, exportsCache, visit) : null;
                    if (sourceExports === null) {
                        exports = null;
                        break;
                    }
                    for (const name of sourceExports) {
                        if (name !== 'default') {
                            exports.add(name);
                        }
                    }
                }
            }
        }
    } catch {
        exports = null;
    }

    // Within an export cycle, only the first module visited has all of the cycle's exports
    if (isRoot || !visit.isCyclic) {
        exportsCache.set(path, exports);
    }
    return exports;
}

