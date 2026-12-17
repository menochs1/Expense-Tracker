import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatCents, formatChange } from '../src/format.js';

test('formatCents', () => {
  for (const [c, s] of [[-4520, '-45.20'], [5, '0.05'], [-7, '-0.07'], [250000, '2500.00'], [0, '0.00'], [-0, '0.00'], [100, '1.00'], [-123456, '-1234.56']]) {
    assert.equal(formatCents(c), s);
  }
});

test('formatChange', () => {
  assert.equal(formatChange(3185), '+31.85');
  assert.equal(formatChange(0), '0.00');
  assert.equal(formatChange(-1966), '-19.66');
});
