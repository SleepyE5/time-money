'use strict';

/*
 * Copies the extension's real scripts into docs/ for the GitHub Pages demo.
 * Pages serves docs/ as the site root, so the demo cannot reach ../core.js.
 * Run after editing core.js or content.js; test/demo-sync.test.js fails if you forget.
 *
 *   node scripts/make-demo.js
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const FILES = ['core.js', 'content.js', 'content.css'];

function main() {
  for (const name of FILES) {
    fs.copyFileSync(path.join(ROOT, name), path.join(ROOT, 'docs', name));
    console.log('synced docs/' + name);
  }
}

if (require.main === module) main();

module.exports = { FILES };
