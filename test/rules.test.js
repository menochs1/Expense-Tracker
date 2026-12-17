import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { validateRules, loadRules, saveRules, categorise } from '../src/rules.js';

function tmpRules(content) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'exp-'));
  const file = path.join(dir, 'r.json');
  if (content !== undefined) fs.writeFileSync(file, content);
  process.env.EXPENSES_RULES = file;
  return file;
}
const msg = (v) => {
  try {
    validateRules(v);
  } catch (e) {
    return e.message;
  }
};

test('validateRules error messages', () => {
  assert.equal(msg({}), 'rules must be a JSON array');
  assert.equal(msg([null]), 'rule 1: must be an object');
  assert.equal(msg([{ contains: 'A', category: 'X' }, []]), 'rule 2: must be an object');
  assert.equal(msg([{ contains: '  ', category: 'X' }]), 'rule 1: "contains" must be a non-empty string');
  assert.equal(msg([{ contains: 5, category: 'X' }]), 'rule 1: "contains" must be a non-empty string');
  assert.equal(msg([{ contains: 'A' }]), 'rule 1: "category" must be a non-empty string');
  assert.equal(msg([{ contains: 'A', category: ' ' }]), 'rule 1: "category" must be a non-empty string');
});

test('validateRules returns a valid list unchanged', () => {
  const list = [{ contains: 'A', category: 'X', extra: 1 }];
  assert.equal(validateRules(list), list);
});

test('loadRules on missing file returns []', () => {
  tmpRules();
  assert.deepEqual(loadRules(), []);
});

test('loadRules errors are wrapped', () => {
  tmpRules('{}');
  assert.throws(loadRules, (e) => e.message.startsWith('Cannot read ') && e.message.endsWith('rules must be a JSON array'));
  tmpRules('nope');
  assert.throws(loadRules, /^Error: Cannot read /);
});

test('categorise', () => {
  const rules = [
    { contains: 'TESCO', category: 'Groceries' },
    { contains: 'metro', category: 'Other' },
  ];
  assert.equal(categorise('Tesco Metro', rules), 'Groceries');
  assert.equal(categorise('Big METRO', rules), 'Other');
  assert.equal(categorise('Nothing', rules), 'Uncategorised');
  assert.equal(categorise('Tesco', []), 'Uncategorised');
});

test('project rules.json loads with 5 rules', () => {
  process.env.EXPENSES_RULES = path.join(import.meta.dirname, '..', 'rules.json');
  assert.equal(loadRules().length, 5);
});

test('saveRules round-trips, rejects invalid, leaves no tmp', () => {
  const file = tmpRules();
  const good = [{ contains: 'A', category: 'B' }];
  assert.deepEqual(saveRules(good), good);
  assert.deepEqual(loadRules(), good);
  assert.throws(() => saveRules([1]), { message: 'rule 1: must be an object' });
  assert.deepEqual(loadRules(), good);
  assert.equal(fs.existsSync(file + '.tmp'), false);
});
