'use strict';

const test = require('node:test');
const assert = require('node:assert');
const CORE = require('../core.js');

test('parseAmount reads both thousands conventions', function () {
  assert.strictEqual(CORE.parseAmount('1,234.56'), 1234.56);
  assert.strictEqual(CORE.parseAmount('1.234,56'), 1234.56);
  assert.strictEqual(CORE.parseAmount('1,234'), 1234);
  assert.strictEqual(CORE.parseAmount('12.99'), 12.99);
  assert.strictEqual(CORE.parseAmount('49'), 49);
});

test('findPrices catches symbol-prefixed and code-suffixed prices', function () {
  const hits = CORE.findPrices('Only $1,299.00 left, was EUR 899');
  assert.strictEqual(hits.length, 2);
  assert.strictEqual(hits[0].text, '$1,299.00');
  assert.strictEqual(hits[1].text, 'EUR 899');
  assert.strictEqual(CORE.parseAmount(hits[0].text.replace(/[^0-9.,]/g, '')), 1299);
});

test('findPrices rejects lookalikes', function () {
  assert.deepStrictEqual(CORE.findPrices('a 15% off coupon'), []);
  assert.deepStrictEqual(CORE.findPrices('v1.234 released 2026.11'), []);
  assert.deepStrictEqual(CORE.findPrices('12 and 34'), []);
});

test('toTime scales with net wage and workday length', function () {
  const settings = CORE.withDefaults({ wage: 50, taxRate: 0, workdayHours: 8 });
  assert.strictEqual(CORE.toTime(25, settings).label, '30 min');
  assert.strictEqual(CORE.toTime(150, settings).label, '3h 00m');
  assert.strictEqual(CORE.toTime(400, settings).label, '1.0 workdays');

  const taxed = CORE.withDefaults({ wage: 100, taxRate: 50 });
  assert.strictEqual(CORE.toTime(100, taxed).label, '2h 00m');
});

test('threshold suppresses trivial purchases', function () {
  const settings = CORE.withDefaults({ wage: 20, minMinutes: 10 });
  const coffee = CORE.toTime(1.5, settings);
  assert.strictEqual(CORE.belowThreshold(coffee, settings), true);
  assert.strictEqual(CORE.belowThreshold(CORE.toTime(20, settings), settings), false);
});

test('withDefaults repairs bad stored values', function () {
  const fixed = CORE.withDefaults({ wage: -5, mode: 'nonsense', pausedHosts: 'example.com' });
  assert.strictEqual(fixed.wage, -5);
  assert.strictEqual(fixed.mode, 'annotate');
  assert.deepStrictEqual(fixed.pausedHosts, []);
});
