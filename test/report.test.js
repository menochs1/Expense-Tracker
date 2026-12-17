import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseCsv } from '../src/csv.js';
import { monthlySummary } from '../src/summary.js';
import { toJson, toHtml, escapeHtml } from '../src/report.js';

const rows = parseCsv(fs.readFileSync('test/fixtures/sample.csv', 'utf8'));
const rules = [
  { contains: 'TESCO', category: 'Groceries' },
  { contains: 'PAYROLL', category: 'Income' },
  { contains: 'NETFLIX', category: 'Subscriptions' },
  { contains: 'SHELL', category: 'Transport' },
  { contains: 'CAFE', category: 'Eating out' },
];
const s = monthlySummary(rows, rules, '2026-02');

test('toJson', () => {
  assert.deepEqual(JSON.parse(toJson(s)), s);
  assert.ok(toJson(s).endsWith('}\n'));
});

test('toHtml', () => {
  const h = toHtml(s);
  assert.ok(h.startsWith('<!DOCTYPE html>\n'));
  assert.ok(h.includes('<title>Expense summary 2026-02</title>'));
  assert.ok(h.includes('<tr><th scope="row">Groceries</th><td>-52.10</td><td>-83.95</td><td>+31.85</td></tr>'));
  assert.ok(h.includes('<tfoot><tr><th scope="row">Total</th><td>2380.40</td><td>2400.06</td><td>-19.66</td></tr></tfoot>'));
  const tbody = h.slice(h.indexOf('<tbody>'), h.indexOf('</tbody>'));
  assert.equal(tbody.split('<tr><th scope="row">').length - 1, 5);
  assert.ok(!h.includes('<script'));
});

test('toHtml empty month', () => {
  const h = toHtml(monthlySummary(rows, rules, '2026-05'));
  assert.ok(h.includes('<p>No transactions for 2026-05 or 2026-04.</p>'));
  assert.ok(!h.includes('<table>'));
});

test('toHtml escapes category', () => {
  const h = toHtml(monthlySummary(rows, [{ contains: 'CAFE', category: '<b>Food & "Drink"</b>' }, ...rules], '2026-02'));
  assert.ok(h.includes('&lt;b&gt;Food &amp; &quot;Drink&quot;&lt;/b&gt;'));
  assert.ok(!h.includes('<b>'));
});

test('escapeHtml', () => {
  assert.equal(escapeHtml('<a href="x">&\''), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;');
});
