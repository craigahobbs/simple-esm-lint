// Licensed under the MIT License
// https://github.com/craigahobbs/simple-esm-lint/blob/main/LICENSE

import {dirname, join} from 'node:path';
import {globToRegExp, main} from '../lib/main.js';
import {mkdirSync, mkdtempSync, rmSync, symlinkSync, unlinkSync, writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import test from 'node:test';
import {tmpdir} from 'node:os';


// Create a temporary directory with files (and symbolic links), run the main entry point in it, and return the exit
// code and output. The optional onLog function is called with the directory and each output line.
function runMain(files, args, links = {}, onLog = null) {
    const cwd = mkdtempSync(join(tmpdir(), 'simple-esm-lint-'));
    try {
        for (const [path, content] of Object.entries(files)) {
            mkdirSync(dirname(join(cwd, path)), {'recursive': true});
            writeFileSync(join(cwd, path), content);
        }
        for (const [path, target] of Object.entries(links)) {
            symlinkSync(target, join(cwd, path));
        }
        const output = [];
        const code = main(args, {
            cwd,
            'log': (line) => {
                output.push(line);
                onLog?.(cwd, line);
            }
        });
        return [code, output.join('\n')];
    } finally {
        rmSync(cwd, {'recursive': true});
    }
}


test('main, help', () => {
    const [code, output] = runMain({}, ['-h']);
    assert.equal(code, 0);
    assert.match(output, /^usage: simple-esm-lint/);
    assert.equal(runMain({}, ['--help'])[0], 0);
});


test('main, default options', () => {
    const output = [];
    const {log} = console;
    try {
        console.log = (line) => output.push(line);
        assert.equal(main(['--help']), 0);
    } finally {
        console.log = log;
    }
    assert.match(output.join('\n'), /^usage: simple-esm-lint/);
});


test('main, usage errors', () => {
    let [code, output] = runMain({}, []);
    assert.equal(code, 2);
    assert.match(output, /^simple-esm-lint: error: no paths specified\n\nusage: simple-esm-lint/);

    [code, output] = runMain({}, ['--bad', 'lib']);
    assert.equal(code, 2);
    assert.match(output, /^simple-esm-lint: error: unrecognized argument '--bad'\n\nusage: simple-esm-lint/);

    for (const option of ['--ignore-pattern', '--disable', '--global', '--max-len']) {
        [code, output] = runMain({}, ['lib', option]);
        assert.equal(code, 2);
        assert.ok(output.startsWith(`simple-esm-lint: error: argument ${option}: expected one argument\n\nusage: simple-esm-lint`));
    }

    [code, output] = runMain({}, ['missing.js']);
    assert.equal(code, 2);
    assert.equal(output, "simple-esm-lint: error: no such file or directory 'missing.js'");

    [code, output] = runMain({}, ['--disable', 'no-such-rule', 'lib']);
    assert.equal(code, 2);
    assert.match(output, /^simple-esm-lint: error: unknown rule 'no-such-rule'\n\nusage: simple-esm-lint/);

    for (const value of ['0', '-1', '1.5', 'abc', '']) {
        [code, output] = runMain({}, ['--max-len', value, 'lib']);
        assert.equal(code, 2);
        assert.ok(
            output.startsWith(`simple-esm-lint: error: argument --max-len: invalid line length '${value}'\n\nusage: simple-esm-lint`)
        );
    }
});


test('main, option values with equals', () => {
    const files = {
        'a.js': `debugger;\nexport const value = '${'a'.repeat(100)}';\nexport const other = process;\n`,
        'lib/b.js': 'debugger;\n'
    };
    let [code, output] = runMain(files, ['--max-len=100', '--disable=no-debugger', '--global=process', '--ignore-pattern=lib', '.']);
    assert.equal(code, 1);
    assert.equal(output, 'a.js:2:1: This line has a length of 124. Maximum allowed is 100. (max-len)\n\n1 problem');

    // An empty value is a value
    [code, output] = runMain(files, ['--max-len=', 'a.js']);
    assert.equal(code, 2);
    assert.ok(output.startsWith("simple-esm-lint: error: argument --max-len: invalid line length ''\n\nusage: simple-esm-lint"));

    // Only options take values
    [code, output] = runMain(files, ['--bad=1', 'a.js']);
    assert.equal(code, 2);
    assert.match(output, /^simple-esm-lint: error: unrecognized argument '--bad=1'\n\nusage: simple-esm-lint/);
    [code, output] = runMain(files, ['--help=1']);
    assert.equal(code, 0);
    assert.match(output, /^usage: simple-esm-lint/);
});


test('main, file system error', () => {
    // A file that can't be read (here, deleted while linting) is reported without a stack trace
    const files = {'a.js': 'debugger;\n', 'b.js': 'debugger;\n'};
    const [code, output] = runMain(files, ['.'], {}, (cwd, line) => {
        if (line.startsWith('a.js:')) {
            unlinkSync(join(cwd, 'b.js'));
        }
    });
    assert.equal(code, 2);
    const [problem, error] = output.split('\n');
    assert.equal(problem, "a.js:1:1: Unexpected 'debugger' statement. (no-debugger)");
    assert.match(error, /^simple-esm-lint: error: ENOENT: no such file or directory, open '.*b\.js'$/);

    // Any other error is not caught
    assert.throws(
        () => runMain(files, ['.'], {}, () => {
            throw new Error('unexpected');
        }),
        {'message': 'unexpected'}
    );
});


test('main, max-len', () => {
    const files = {
        'a.js': `export const value = '${'a'.repeat(120)}';\nexport const other = '${'b'.repeat(80)}';\n`
    };
    let [code, output] = runMain(files, ['a.js']);
    assert.equal(code, 1);
    assert.equal(output, 'a.js:1:1: This line has a length of 144. Maximum allowed is 140. (max-len)\n\n1 problem');

    [code, output] = runMain(files, ['--max-len', '100', 'a.js']);
    assert.equal(code, 1);
    assert.equal(
        output,
        'a.js:1:1: This line has a length of 144. Maximum allowed is 100. (max-len)\n' +
            'a.js:2:1: This line has a length of 104. Maximum allowed is 100. (max-len)\n\n2 problems'
    );

    [code, output] = runMain(files, ['--max-len', '150', 'a.js']);
    assert.equal(code, 0);
    assert.equal(output, '');
});


test('main, disable', () => {
    const files = {
        'a.js': "debugger;\nexport const value = 1 + 'b'; // eslint-disable-line prefer-template\n"
    };
    let [code, output] = runMain(files, ['a.js']);
    assert.equal(code, 1);
    assert.equal(output, "a.js:1:1: Unexpected 'debugger' statement. (no-debugger)\n\n1 problem");

    // A directive for a disabled rule is not an unused directive
    [code, output] = runMain(files, ['--disable', 'prefer-template', 'a.js']);
    assert.equal(code, 1);
    assert.equal(output, "a.js:1:1: Unexpected 'debugger' statement. (no-debugger)\n\n1 problem");

    [code, output] = runMain(files, ['--disable', 'no-debugger', 'a.js']);
    assert.equal(code, 0);
    assert.equal(output, '');
});


test('main, no problems', () => {
    const [code, output] = runMain({'lib/a.js': 'export const answer = 1;\n'}, ['lib']);
    assert.equal(code, 0);
    assert.equal(output, '');
});


test('main, problems', () => {
    const files = {
        'lib/a.js': 'debugger;\n',
        'lib/sub/b.mjs': 'foo();\n',
        'lib/c.cjs': 'module.exports = require("x");\n',
        'lib/d.txt': 'not javascript',
        'lib/.hidden/e.js': 'debugger;\n',
        'lib/node_modules/f.js': 'debugger;\n',
        'g.js': 'let a = ;\n'
    };
    let [code, output] = runMain(files, ['lib', 'g.js', 'lib/a.js']);
    assert.equal(code, 1);
    assert.equal(output, `\
g.js:1:9: Parsing error: Unexpected token ';'
lib/a.js:1:1: Unexpected 'debugger' statement. (no-debugger)
lib/sub/b.mjs:1:1: 'foo' is not defined. (no-undef)

3 problems`);

    // Single problem
    [code, output] = runMain(files, ['g.js']);
    assert.equal(code, 1);
    assert.equal(output, "g.js:1:9: Parsing error: Unexpected token ';'\n\n1 problem");
});


test('main, global', () => {
    const files = {
        'a.js': 'export const args = process.argv.slice(2);\nexport const size = Buffer.byteLength(args[0]);\n'
    };
    let [code, output] = runMain(files, ['a.js']);
    assert.equal(code, 1);
    assert.equal(output, "a.js:1:21: 'process' is not defined. (no-undef)\na.js:2:21: 'Buffer' is not defined. (no-undef)\n\n2 problems");

    [code, output] = runMain(files, ['--global', 'process', '--global', 'Buffer', 'a.js']);
    assert.equal(code, 0);
    assert.equal(output, '');
});


test('main, links', () => {
    const files = {
        'lib/a.js': 'debugger;\n',
        'other/b.js': 'debugger;\n'
    };
    const links = {
        'lib/broken.js': 'missing.js',
        'lib/linked.js': '../other/b.js',
        'lib/other': '../other'
    };
    const [code, output] = runMain(files, ['lib'], links);
    assert.equal(code, 1);
    assert.equal(output, `\
lib/a.js:1:1: Unexpected 'debugger' statement. (no-debugger)
lib/linked.js:1:1: Unexpected 'debugger' statement. (no-debugger)

2 problems`);
});


test('main, ignore pattern', () => {
    const files = {
        'lib/a.js': 'debugger;\n',
        'lib/sub/b.js': 'debugger;\n',
        'lib/sub/c.js': 'debugger;\n'
    };
    let [code, output] = runMain(files, ['--ignore-pattern', 'lib/sub/**', 'lib']);
    assert.equal(code, 1);
    assert.equal(output, "lib/a.js:1:1: Unexpected 'debugger' statement. (no-debugger)\n\n1 problem");

    [code, output] = runMain(files, ['--ignore-pattern', '**/a.js', '--ignore-pattern', './lib/sub/?.js', 'lib']);
    assert.equal(code, 0);
    assert.equal(output, '');

    // A pattern that matches a directory ignores the directory's files
    for (const pattern of ['lib/sub', 'lib/sub/', '**/sub', 'lib/s*']) {
        [code, output] = runMain(files, ['--ignore-pattern', pattern, 'lib']);
        assert.equal(code, 1, pattern);
        assert.equal(output, "lib/a.js:1:1: Unexpected 'debugger' statement. (no-debugger)\n\n1 problem", pattern);
    }
    assert.equal(runMain(files, ['--ignore-pattern', 'lib', '.'])[0], 0);
});


test('main, problems by rule', () => {
    const files = {
        'a.js': `${'debugger;\n'.repeat(9)}${'foo();\n'.repeat(20)}${'bar();\n'.repeat(20)}`,
        'b.js': 'let a = ;\n'
    };

    // Fewer problems than the summary count
    let [code, output] = runMain(files, ['a.js']);
    assert.equal(code, 1);
    assert.ok(output.endsWith("a.js:49:1: 'bar' is not defined. (no-undef)\n\n49 problems"));

    [code, output] = runMain(files, ['a.js', 'b.js']);
    assert.equal(code, 1);
    assert.ok(output.endsWith(`\
b.js:1:9: Parsing error: Unexpected token ';'

50 problems

Problems by rule (fix them, or use "--disable RULE" to turn off a rule):

  40  no-undef
   9  no-debugger`));

    // Rules with the same count are sorted by name
    files['a.js'] = `${'debugger;\n'.repeat(30)}${'foo();\n'.repeat(30)}`;
    [code, output] = runMain(files, ['a.js']);
    assert.equal(code, 1);
    assert.ok(output.endsWith('\n\n  30  no-debugger\n  30  no-undef'));

    // Only parsing errors
    [code, output] = runMain(Object.fromEntries(Array.from({'length': 50}, (unused, ix) => [`f${ix}.js`, 'let a = ;\n'])), ['.']);
    assert.equal(code, 1);
    assert.ok(output.endsWith('\n\n50 problems'));
});


test('main, unresolved imports', () => {
    const files = {
        'lib/a.js': `\
import {b1, b2, bMissing} from './b.js';
import b from './b.js?query';
import * as c from './c.js';
import {cMissing} from './c2.js';
import {dMissing} from './d.json';
import {eMissing} from './e.js';
import {fMissing} from './f.js';
import {gMissing} from './g.js';
import {hMissing} from './h.js';
import {x} from 'package';
import missing from './missing.js';
export {b1 as b3, b2, bMissing, b, c, cMissing, dMissing, eMissing, fMissing, gMissing, hMissing, missing, x};
export * from './missing2.js';
export {default as bDefault} from './b.js';
export const loaded = import('./missing3.js');
export const loaded2 = import(\`./\${b}\`);
`,
        'lib/b.js': `\
export const b1 = 1, {b2, ...b4} = {}, [b5] = [];
export function b6() {}
export class B7 {}
export default b1;
export {b1 as 'b 8'};
export * as b9 from './c.js';
export * as 'b 10' from './c.js';
`,
        'lib/c.js': "export * from './b.js';\nexport * from './c2.js';\n",
        'lib/c2.js': "export * from './c.js';\nexport const c2 = 1;\n",
        'lib/d.json': '{}',
        'lib/e.js': "export * from 'package';\n",
        'lib/f.js': "export * from './missing.js';\n",
        'lib/g.js': 'syntax error',
        'lib/h.js': "import {cMissing} from './c.js';\nexport {cMissing};\n"
    };
    const [code, output] = runMain(files, ['--disable', 'sort-imports', '--disable', 'id-length', 'lib/a.js', 'lib/h.js']);
    assert.equal(code, 1);
    assert.equal(output, `\
lib/a.js:1:17: 'bMissing' is not exported by './b.js'. (no-unresolved-import)
lib/a.js:4:9: 'cMissing' is not exported by './c2.js'. (no-unresolved-import)
lib/a.js:9:9: 'hMissing' is not exported by './h.js'. (no-unresolved-import)
lib/a.js:11:21: Unable to resolve path to module './missing.js'. (no-unresolved-import)
lib/a.js:13:15: Unable to resolve path to module './missing2.js'. (no-unresolved-import)
lib/a.js:15:30: Unable to resolve path to module './missing3.js'. (no-unresolved-import)
lib/h.js:1:9: 'cMissing' is not exported by './c.js'. (no-unresolved-import)

7 problems`);
});


test('main, unresolved imports, export cycle', () => {
    const files = {
        'lib/a.js': "export * from './b.js';\nexport const a1 = 1;\n",
        'lib/b.js': "export * from './a.js';\nexport * from './c.js';\nexport const b1 = 2;\n",
        'lib/c.js': 'export const c1 = 3;\n',
        'lib/d.js': "import {a1, b1, c1, d1} from './b.js';\nexport {a1, b1, c1, d1};\n",
        'lib/e.js': "import {a1, b1, c1, e1} from './a.js';\nexport {a1, b1, c1, e1};\n"
    };
    const [code, output] = runMain(files, ['--disable', 'id-length', 'lib']);
    assert.equal(code, 1);
    assert.equal(output, `\
lib/d.js:1:21: 'd1' is not exported by './b.js'. (no-unresolved-import)
lib/e.js:1:21: 'e1' is not exported by './a.js'. (no-unresolved-import)

2 problems`);
});


test('globToRegExp', () => {
    assert.deepEqual(globToRegExp('lib/*.js'), /^lib\/[^/]*\.js$/);
    assert.deepEqual(globToRegExp('./lib/**/a?.js'), /^lib\/(?:.*\/)?a[^/]\.js$/);
    assert.deepEqual(globToRegExp('lib/**'), /^lib\/(?:.*\/)?.*$/);
    assert.deepEqual(globToRegExp('lib/sub/'), /^lib\/sub$/);
    assert.ok(globToRegExp('lib/**').test('lib/a/b.js'));
    assert.ok(globToRegExp('**/*.js').test('a.js'));
    assert.ok(globToRegExp('**/*.js').test('lib/a.js'));
    assert.ok(!globToRegExp('lib/*.js').test('lib/a/b.js'));
});
