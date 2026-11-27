'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const SHARED = ['core.js', 'content.js', 'content.css'];

test('docs/ carries byte-identical copies of the extension scripts', function () {
  for (const name of SHARED) {
    const source = fs.readFileSync(path.join(ROOT, name));
    const copy = fs.readFileSync(path.join(ROOT, 'docs', name));
    assert.ok(source.equals(copy), 'docs/' + name + ' is stale - run node scripts/make-demo.js');
  }
});

test('the demo page loads the shared scripts by relative path', function () {
  const html = fs.readFileSync(path.join(ROOT, 'docs', 'index.html'), 'utf8');
  for (const name of SHARED) {
    assert.ok(html.includes(name), 'docs/index.html should reference ' + name);
  }
});
