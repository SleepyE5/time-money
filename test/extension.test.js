'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));

/** Reads width/height straight out of the IHDR chunk; no image library needed. */
function pngSize(file) {
  const buf = fs.readFileSync(file);
  assert.strictEqual(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'not a PNG: ' + file);
  // Layout: 8-byte signature, then chunks of length(4) + type(4) + data + crc(4).
  assert.strictEqual(buf.readUInt32BE(8), 13, 'IHDR data must be 13 bytes: ' + file);
  assert.strictEqual(buf.subarray(12, 16).toString('ascii'), 'IHDR', 'IHDR must be first: ' + file);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), colourType: buf[25] };
}

test('manifest is a valid MV3 extension', function () {
  assert.strictEqual(manifest.manifest_version, 3);
  assert.ok(Number(manifest.version.split('.').length >= 2));
  assert.deepStrictEqual(manifest.permissions, ['storage']);
});

test('every file the manifest names actually exists', function () {
  const listed = [manifest.action.default_popup];
  for (const entry of manifest.content_scripts) {
    listed.push(...entry.js, ...entry.css);
  }
  for (const file of listed.filter(Boolean)) {
    assert.ok(fs.existsSync(path.join(ROOT, file)), 'missing ' + file);
  }
});

test('icons are square, sized correctly, and truecolour with alpha', function () {
  for (const [px, file] of Object.entries(manifest.icons)) {
    const size = pngSize(path.join(ROOT, file));
    assert.strictEqual(size.width, Number(px), file + ' width');
    assert.strictEqual(size.height, Number(px), file + ' height');
    assert.strictEqual(size.colourType, 6, file + ' must be RGBA');
  }

  for (const px of ['16', '48', '128']) {
    assert.strictEqual(manifest.action.default_icon[px], manifest.icons[px]);
  }
});

test('the popup wires up its own assets', function () {
  const html = fs.readFileSync(path.join(ROOT, 'popup.html'), 'utf8');
  for (const file of ['popup.css', 'core.js', 'popup.js']) {
    assert.ok(html.includes(file), 'popup.html should reference ' + file);
  }
});
