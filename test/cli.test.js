import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const setup = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'exp-'));
  const store = path.join(dir, 't.json');
  const run = (...args) =>
    spawnSync(process.execPath, ['src/cli.js', ...args], {
      env: { ...process.env, EXPENSES_DATA: store },
      encoding: 'utf8',
    });
  return { dir, store, run };
};

test('import then re-import', () => {
  const { store, run } = setup();
  let r = run('import', 'test/fixtures/sample.csv');
  assert.equal(r.stdout.trim(), 'Imported 8 transactions, skipped 0 duplicates.');
  assert.equal(JSON.parse(fs.readFileSync(store, 'utf8')).length, 8);
  r = run('import', 'test/fixtures/sample.csv');
  assert.equal(r.stdout.trim(), 'Imported 0 transactions, skipped 8 duplicates.');
});

test('bad row exits 1 and saves nothing', () => {
  const { dir, store, run } = setup();
  const bad = path.join(dir, 'bad.csv');
  fs.writeFileSync(bad, 'date,description,amount\nnot-a-date,x,1.00\n');
  const r = run('import', bad);
  assert.equal(r.status, 1);
  assert.ok(r.stderr.startsWith('Error: Line '), r.stderr);
  assert.equal(fs.existsSync(store), false);
});

test('no arguments prints usage', () => {
  const r = setup().run();
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Usage:/);
});

test('missing input file', () => {
  const { dir, run } = setup();
  const r = run('import', path.join(dir, 'nope.csv'));
  assert.equal(r.status, 1);
  assert.ok(r.stderr.startsWith('Error: '));
});
