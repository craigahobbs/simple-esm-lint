// Licensed under the MIT License
// https://github.com/craigahobbs/simple-esm-lint/blob/main/LICENSE

import {lint, rules} from '../lib/simpleEsmLint.js';
import {readFileSync, readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';


// The rule documentation directory
const rulesDir = new URL('../static/rules/', import.meta.url);


// The import resolver for documentation examples - "./missing.js" doesn't exist, other modules export "format" and "parse"
function resolveImport(specifier) {
    if (specifier === './missing.js') {
        return {'exists': false, 'exports': null};
    }
    return {'exists': true, 'exports': new Set(['format', 'parse'])};
}


// Get the JavaScript code blocks of a markdown document by section ("## Section" header)
function getCodeBlocks(markdown) {
    const blocks = [];
    let section = null;
    let code = null;
    for (const line of markdown.split('\n')) {
        if (code !== null) {
            if (line === '```') {
                blocks.push({section, 'code': code.join('\n')});
                code = null;
            } else {
                code.push(line);
            }
        } else if (line.startsWith('## ')) {
            section = line.slice(3);
        } else if (line === '```javascript') {
            code = [];
        }
    }
    return blocks;
}


test('docs, rule index', () => {
    const index = readFileSync(new URL('README.md', rulesDir), 'utf8');
    const rows = [...index.matchAll(/^\| \[([a-z-]+)\]\(#url=([a-z-]+)\.md\) \| (.*) \|$/gm)];
    const indexRules = rows.map(([, name]) => name);
    assert.deepEqual(indexRules.toSorted(), rules.map((rule) => rule.name).toSorted());
    for (const [, name, page, description] of rows) {
        assert.equal(page, name);
        assert.equal(description, rules.find((rule) => rule.name === name).description, name);
    }
});


// The rule documentation page file names (the other pages are the index and the left-out ESLint rules)
const pages = readdirSync(rulesDir).filter((file) => file.endsWith('.md') && file !== 'README.md' && file !== 'left-out-eslint-rules.md');


test('docs, rule page files', () => {
    assert.deepEqual(pages.toSorted(), rules.map((rule) => `${rule.name}.md`).toSorted());
});


test('docs, rule pages', () => {
    for (const rule of rules.filter(({name}) => pages.includes(`${name}.md`))) {
        const markdown = readFileSync(new URL(`${rule.name}.md`, rulesDir), 'utf8');
        const lines = markdown.split('\n');
        assert.equal(lines[0], `# ${rule.name}`);
        assert.ok(lines.includes(rule.description), `${rule.name}: missing description`);
        assert.ok(lines.includes('[simple-esm-lint rules](#url=README.md)'), `${rule.name}: missing rules link`);

        // Every incorrect example has a problem, and no correct example has one
        const blocks = getCodeBlocks(markdown);
        assert.ok(blocks.some((block) => block.section === 'Incorrect'), `${rule.name}: no incorrect examples`);
        assert.ok(blocks.some((block) => block.section === 'Correct'), `${rule.name}: no correct examples`);
        for (const {section, code} of blocks) {
            const messages = lint(code, {'rules': new Set([rule.name]), resolveImport});
            const errors = messages.filter((message) => message.ruleId === null);
            assert.deepEqual(errors, [], `${rule.name}: ${section} example error:\n${code}`);
            const problemCount = messages.filter((message) => message.ruleId === rule.name).length;
            if (section === 'Incorrect') {
                assert.ok(problemCount !== 0, `${rule.name}: incorrect example has no problems:\n${code}`);
            } else if (section === 'Correct') {
                assert.equal(problemCount, 0, `${rule.name}: correct example has problems:\n${code}`);
            }
        }
    }
});


test('docs, left-out ESLint rules', () => {
    const markdown = readFileSync(new URL('left-out-eslint-rules.md', rulesDir), 'utf8');
    const leftOut = [...markdown.matchAll(/^\| `([a-z-]+)` \| .+ \|$/gm)].map(([, name]) => name);
    assert.ok(leftOut.length !== 0);
    assert.deepEqual(leftOut.filter((name) => rules.some((rule) => rule.name === name)), []);
    assert.equal(new Set(leftOut).size, leftOut.length);
});
