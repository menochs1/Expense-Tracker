import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCsv } from '../src/csv.js';

const H = 'date,description,amount\n';
const one = (amt) => parseCsv(`${H}2026-01-01,x,${amt}`)[0].amountCents;
const err = (t, msg) => assert.throws(() => parseCsv(t), { message: msg });

test('fixture', () => {
  const rows = parseCsv(readFileSync(new URL('./fixtures/sample.csv', import.meta.url), 'utf8'));
  assert.equal(rows.length, 8);
  assert.deepEqual(rows[1], { date: '2026-01-05', description: 'ACME CORP, PAYROLL', amountCents: 250000 });
  assert.equal(rows[6].description, 'CAFE "LUNA"');
  assert.equal(rows[7].amountCents, -6000);
});

test('CRLF and BOM', () => {
  const a = parseCsv(`${H}01/02/2026,x,-1.5`);
  assert.deepEqual(parseCsv('\uFEFF' + `${H}01/02/2026,x,-1.5`.replace(/\n/g, '\r\n')), a);
});

test('ISO dates and column order', () => {
  assert.equal(parseCsv(`${H}2026-02-03,x,1`)[0].date, '2026-02-03');
  assert.deepEqual(parseCsv('amount,extra,description,date\n2,z,y,03/04/2026'),
    [{ date: '2026-03-04', description: 'y', amountCents: 200 }]);
});

test('amounts', () => {
  assert.equal(one('"1,234.5"'), 123450);
  assert.equal(one('-0.07'), -7);
  assert.equal(one('+3'), 300);
  assert.equal(one('-0.00'), 0);
  assert.ok(Object.is(one('-0.00'), 0));
});

test('errors', () => {
  err('  \n', 'Line 1: file is empty');
  err('date,description\n', 'Line 1: missing column "amount"');
  err(`${H}2026-01-01,x,1\n2026-01-01,x`, 'Line 3: expected 3 fields, got 2');
  err(`${H}02/30/2026,x,1`, 'Line 2: invalid date "02/30/2026"');
  err(`${H}13/01/2026,x,1`, 'Line 2: invalid date "13/01/2026"');
  err(`${H}2026-01-01,x,12.345`, 'Line 2: invalid amount "12.345"');
  err(`${H}2026-01-01, ,1`, 'Line 2: empty description');
  err(`${H}2026-01-01,"x,1`, 'Line 2: unclosed quote');
});
