import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseCsv } from '../src/csv.js';
import { assertMonth, previousMonth, monthlySummary } from '../src/summary.js';

const rows = parseCsv(fs.readFileSync('test/fixtures/sample.csv', 'utf8'));
const rules = [
  { contains: 'TESCO', category: 'Groceries' },
  { contains: 'PAYROLL', category: 'Income' },
  { contains: 'NETFLIX', category: 'Subscriptions' },
  { contains: 'SHELL', category: 'Transport' },
  { contains: 'CAFE', category: 'Eating out' },
];
const row = (category, totalCents, previousCents, changeCents) => ({ category, totalCents, previousCents, changeCents });

test('summary for 2026-02', () => {
  assert.deepEqual(monthlySummary(rows, rules, '2026-02'), {
    month: '2026-02',
    previousMonth: '2026-01',
    categories: [
      row('Eating out', -750, 0, -750),
      row('Groceries', -5210, -8395, 3185),
      row('Income', 250000, 250000, 0),
      row('Subscriptions', 0, -1599, 1599),
      row('Transport', -6000, 0, -6000),
    ],
    totalCents: 238040,
    previousTotalCents: 240006,
    changeCents: -1966,
  });
});

test('summary for 2026-01 has empty previous month', () => {
  const s = monthlySummary(rows, rules, '2026-01');
  assert.equal(s.previousMonth, '2025-12');
  assert.ok(s.categories.length > 0);
  assert.ok(s.categories.every((c) => c.previousCents === 0));
});

test('empty month', () => {
  assert.deepEqual(monthlySummary(rows, rules, '2026-05'), {
    month: '2026-05',
    previousMonth: '2026-04',
    categories: [],
    totalCents: 0,
    previousTotalCents: 0,
    changeCents: 0,
  });
});

test('no rules gives Uncategorised', () => {
  const s = monthlySummary(rows, [], '2026-02');
  assert.equal(s.categories.length, 1);
  assert.equal(s.categories[0].category, 'Uncategorised');
});

test('previous-month boundary date counts as previous', () => {
  const s = monthlySummary([{ date: '2026-02-01', description: 'TESCO', amountCents: -100 }], rules, '2026-03');
  assert.deepEqual(s.categories, [row('Groceries', 0, -100, 100)]);
});

test('previousMonth rolls over year', () => {
  assert.equal(previousMonth('2026-01'), '2025-12');
});

test('assertMonth rejects bad input', () => {
  for (const m of ['2026-13', '2026-00', '26-01', undefined]) assert.throws(() => assertMonth(m), /invalid month/);
});
