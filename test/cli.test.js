import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const setup = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'exp-'));
  const store = path.join(dir, 't.json');
  const rules = path.join(dir, 'rules.json');
  fs.copyFileSync('rules.json', rules);
  const run = (...args) =>
    spawnSync(process.execPath, ['src/cli.js', ...args], {
      env: { ...process.env, EXPENSES_DATA: store, EXPENSES_RULES: rules },
      encoding: 'utf8',
    });
  return { dir, store, rules, run };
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

test('list prints sorted categorised rows', () => {
  const { run } = setup();
  run('import', 'test/fixtures/sample.csv');
  const r = run('list', '2026-01');
  assert.equal(r.stdout, [
    '2026-01-03      -45.20  Groceries      TESCO STORES 1234',
    '2026-01-05     2500.00  Income         ACME CORP, PAYROLL',
    '2026-01-12      -15.99  Subscriptions  NETFLIX.COM',
    '2026-01-20      -38.75  Groceries      TESCO STORES 1234',
    '',
  ].join('\n'));
});

test('list with empty rules shows Uncategorised', () => {
  const { run, rules } = setup();
  run('import', 'test/fixtures/sample.csv');
  fs.writeFileSync(rules, '[]');
  const lines = run('list', '2026-01').stdout.trim().split('\n');
  assert.equal(lines.length, 4);
  for (const l of lines) assert.match(l, /Uncategorised/);
});

test('list empty month', () => {
  const r = setup().run('list', '2026-03');
  assert.equal(r.status, 0);
  assert.equal(r.stdout.trim(), 'No transactions for 2026-03.');
});

test('list without month prints usage', () => {
  const r = setup().run('list');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Usage:/);
});

test('list invalid month', () => {
  const r = setup().run('list', '2026-1');
  assert.equal(r.status, 1);
  assert.equal(r.stderr.trim(), 'Error: invalid month "2026-1", expected YYYY-MM');
});

test('list with bad rules file', () => {
  const { run, rules } = setup();
  fs.writeFileSync(rules, '{}');
  const r = run('list', '2026-01');
  assert.equal(r.status, 1);
  assert.ok(r.stderr.startsWith('Error: Cannot read '), r.stderr);
});

test('summary compares months', () => {
  const { run } = setup();
  run('import', 'test/fixtures/sample.csv');
  assert.equal(run('summary', '2026-02').stdout, [
    'Summary for 2026-02 compared with 2026-01',
    'Category          2026-02     2026-01      Change',
    'Eating out          -7.50        0.00       -7.50',
    'Groceries          -52.10      -83.95      +31.85',
    'Income            2500.00     2500.00        0.00',
    'Subscriptions        0.00      -15.99      +15.99',
    'Transport          -60.00        0.00      -60.00',
    'Total             2380.40     2400.06      -19.66',
    '',
  ].join('\n'));
});

test('summary empty month', () => {
  const r = setup().run('summary', '2026-05');
  assert.equal(r.status, 0);
  assert.equal(r.stdout.trim(), 'No transactions for 2026-05 or 2026-04.');
});

test('summary without month prints usage', () => {
  const r = setup().run('summary');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Usage:/);
});

test('summary invalid month', () => {
  const r = setup().run('summary', '2026-1');
  assert.equal(r.status, 1);
  assert.equal(r.stderr.trim(), 'Error: invalid month "2026-1", expected YYYY-MM');
});

test('export writes json and html', () => {
  const { dir, run } = setup();
  run('import', 'test/fixtures/sample.csv');
  const j = path.join(dir, 's.json'), h = path.join(dir, 's.html');
  let r = run('export', '2026-02', '--json', j, '--html', h);
  assert.equal(r.status, 0);
  assert.equal(r.stdout, `Wrote ${j}\nWrote ${h}\n`);
  const s = JSON.parse(fs.readFileSync(j, 'utf8'));
  assert.equal(s.totalCents, 238040);
  assert.equal(s.categories.length, 5);
  assert.ok(fs.readFileSync(h, 'utf8').includes('<tfoot><tr><th scope="row">Total</th><td>2380.40</td>'));
  const h2 = path.join(dir, 'only.html');
  r = run('export', '2026-02', '--html', h2);
  assert.equal(r.stdout, `Wrote ${h2}\n`);
  assert.equal(fs.existsSync(path.join(dir, 'only.json')), false);
  const e = path.join(dir, 'e.json');
  assert.equal(run('export', '2026-05', '--json', e).status, 0);
  assert.deepEqual(JSON.parse(fs.readFileSync(e, 'utf8')).categories, []);
});

test('export usage and errors', () => {
  const { dir, run } = setup();
  for (const args of [[], ['2026-02'], ['2026-02', '--json'], ['2026-02', '--pdf', 'x'], ['2026-02', '--json', 'a', '--json', 'b'], ['2026-02', '--json', '--html'], ['2026-02', '--json', '--html', 'x.html']]) {
    const r = run('export', ...args);
    assert.equal(r.status, 1);
    assert.ok(r.stderr.includes('Usage:'), r.stderr);
  }
  const same = path.join(dir, 'same');
  let r = run('export', '2026-02', '--json', same, '--html', path.join(dir, '.', 'same'));
  assert.equal(r.status, 1);
  assert.equal(r.stderr.trim(), 'Error: --json and --html must be different files');
  assert.equal(fs.existsSync(same), false);
  r = run('export', '2026-1', '--json', 'x');
  assert.equal(r.status, 1);
  assert.equal(r.stderr.trim(), 'Error: invalid month "2026-1", expected YYYY-MM');
  r = run('export', '2026-02', '--json', path.join(dir, 'missing', 's.json'));
  assert.equal(r.status, 1);
  assert.ok(r.stderr.startsWith('Error: '), r.stderr);
});
