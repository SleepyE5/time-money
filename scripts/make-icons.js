'use strict';

/*
 * Renders the icon at 16/48/128 px as PNG without any image library. Pixels are
 * computed below, encoded by hand, deflated with zlib.
 *
 *   node scripts/make-icons.js
 */

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const SIZES = [16, 48, 128];
const SUPERSAMPLE = 3;

const BG = [15, 23, 42, 255];        // slate-900
const RING = [245, 158, 11];         // amber-500
const HAND = [248, 250, 252];        // slate-50
const TICK = [251, 191, 36];         // amber-400

const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunk(type, data) {
  const out = Buffer.alloc(8 + data.length + 4);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;   // bit depth
  ihdr[9] = 6;   // truecolour + alpha
  ihdr[10] = 0;  // deflate
  ihdr[11] = 0;  // filter
  ihdr[12] = 0;  // no interlace

  const stride = width * 4;
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride);
  }

  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function roundedRectAlpha(x, y, size, radius) {
  const cx = Math.max(radius, Math.min(size - radius, x));
  const cy = Math.max(radius, Math.min(size - radius, y));
  return Math.hypot(x - cx, y - cy) <= radius ? 1 : 0;
}

/** One pixel of the clock face, drawn for the size it will be shown at. */
function pixel(x, y, size) {
  const small = size < 48;
  const c = size / 2;
  const r = size * 0.34;

  if (!roundedRectAlpha(x, y, size, size * 0.22)) return [0, 0, 0, 0];

  const d = Math.hypot(x - c, y - c);

  // Ticks read fine from 48px up and turn to mud at 16px.
  if (!small) {
    for (const angle of [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2]) {
      const tx = c + Math.cos(angle) * r;
      const ty = c + Math.sin(angle) * r;
      if (Math.hypot(x - tx, y - ty) <= size * 0.035) return [...TICK, 255];
    }
  }

  // Ring.
  if (Math.abs(d - r) <= size * (small ? 0.085 : 0.055)) return [...RING, 255];

  // Hands at 12 and 3. Perpendicular stays readable small; 2 o'clock blurs.
  const minute = distToSegment(x, y, c, c, c, c - r * 0.6);
  const hour = distToSegment(x, y, c, c, c + r * 0.5, c);
  const halfWidth = size * (small ? 0.085 : 0.045);

  if (minute <= halfWidth) return [...HAND, 255];
  if (hour <= halfWidth) return [...HAND, 255];
  if (d <= size * (small ? 0.05 : 0.07)) return [...RING, 255];

  return [...BG];
}

function render(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const ss = size >= 48 ? SUPERSAMPLE : 4;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const px = x + (sx + 0.5) / ss;
          const py = y + (sy + 0.5) / ss;
          const [pr, pg, pb, pa] = pixel(px, py, size);
          r += pr * pa; g += pg * pa; b += pb * pa; a += pa;
        }
      }
      const n = ss * ss;
      const i = (y * size + x) * 4;
      const alpha = a / n;
      if (alpha === 0) { rgba[i + 3] = 0; continue; }
      // Samples are premultiplied while averaging, so divide back out.
      rgba[i] = Math.round(a ? r / a : 0);
      rgba[i + 1] = Math.round(a ? g / a : 0);
      rgba[i + 2] = Math.round(a ? b / a : 0);
      rgba[i + 3] = Math.round(alpha);
    }
  }

  return encodePNG(size, size, rgba);
}

function main() {
  const outDir = path.join(__dirname, '..', 'icons');
  fs.mkdirSync(outDir, { recursive: true });

  for (const size of SIZES) {
    const file = path.join(outDir, 'icon' + size + '.png');
    fs.writeFileSync(file, render(size));
    console.log('wrote', path.relative(process.cwd(), file));
  }
}

if (require.main === module) main();

module.exports = { render, encodePNG, pixel };
