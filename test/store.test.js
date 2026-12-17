import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadTransactions, saveTransactions, addTransactions } from '../src/store.js';

function tmpStore(sub = '') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'exp-'));
  process.env.EXPENSES_DATA = path.join(dir, sub, 't.json');
  return dir;
}
const row = (d = 'a') => ({ date: '2024-01-01', description: d, amountCents: 100 });

test('load on missing file returns []', () => {
  tmpStore();
  assert.deepEqual(loadTransactions(), []);
});

test('save/load round-trips, creates dirs, leaves no .tmp', () => {
  const dir = tmpStore('x/y');
  saveTransactions([row()]);
  assert.deepEqual(loadTransactions(), [row()]);
  assert.equal(fs.existsSync(process.env.EXPENSES_DATA + '.tmp'), false);
  assert.ok(dir);
});

test('addTransactions dedupes against existing rows', () => {
  tmpStore();
  const rows = [row('a'), row('b')];
  assert.deepEqual(addTransactions(rows), { added: 2, skipped: 0 });
  assert.deepEqual(addTransactions(rows), { added: 0, skipped: 2 });
});

test('identical rows within one call are both added', () => {
  tmpStore();
  assert.deepEqual(addTransactions([row(), row()]), { added: 2, skipped: 0 });
});

test('non-array store throws', () => {
  tmpStore();
  fs.writeFileSync(process.env.EXPENSES_DATA, '{}');
  assert.throws(() => loadTransactions(), /^Error: Cannot read /);
});
