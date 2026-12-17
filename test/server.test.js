import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createServer } from '../src/server.js';

const RULES = [
  { contains: 'TESCO', category: 'Groceries' },
  { contains: 'PAYROLL', category: 'Income' },
  { contains: 'NETFLIX', category: 'Subscriptions' },
  { contains: 'SHELL', category: 'Transport' },
  { contains: 'CAFE', category: 'Eating out' },
];
const CSV = fs.readFileSync('test/fixtures/sample.csv', 'utf8');
let server, port, rulesFile;

before(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'exp-'));
  process.env.EXPENSES_DATA = path.join(dir, 't.json');
  rulesFile = process.env.EXPENSES_RULES = path.join(dir, 'rules.json');
  fs.writeFileSync(rulesFile, JSON.stringify(RULES));
  server = createServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  port = server.address().port;
});
after(() => server.close());

const call = (method, url, { headers = {}, body } = {}) =>
  new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: url, headers: { Host: `127.0.0.1:${port}`, ...headers } }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end(body);
  });
const json = (r) => JSON.parse(r.body);
const put = (body, headers = {}) => call('PUT', '/api/rules', { headers: { 'Content-Type': 'application/json', ...headers }, body });
const imp = (body, type = 'text/csv') => call('POST', '/api/import', { headers: { 'Content-Type': type }, body });

test('static files', async () => {
  const r = await call('GET', '/');
  assert.equal(r.status, 200);
  assert.match(r.headers['content-type'], /^text\/html/);
  assert.equal(r.headers['content-security-policy'], "default-src 'self'");
  for (const id of ['id="month"', 'id="summary"', 'id="csv-file"', 'id="rules"', 'id="save-rules"', 'id="status"', 'src="/app.js"']) assert.ok(r.body.includes(id), id);
  assert.ok(!/<script(?![^>]*\bsrc=)/.test(r.body));
  const app = await call('GET', '/app.js');
  assert.equal(app.status, 200);
  assert.ok(!app.body.includes('innerHTML'));
  assert.equal((await call('GET', '/style.css')).status, 200);
  assert.equal((await call('GET', '/../package.json')).status, 404);
  assert.equal((await call('GET', '/src/server.js')).status, 404);
});

test('import, summary, rules, export', async () => {
  assert.deepEqual(json(await imp(CSV)), { added: 8, skipped: 0 });
  assert.deepEqual(json(await imp(CSV)), { added: 0, skipped: 8 });
  const bad = await imp('date,description,amount\nnot-a-date,x,1.00\n');
  assert.equal(bad.status, 400);
  assert.ok(json(bad).error.startsWith('Line '));
  const plain = await imp(CSV, 'text/plain');
  assert.equal(plain.status, 403);
  assert.equal(json(plain).error, 'Unsupported content type');

  const s = json(await call('GET', '/api/summary?month=2026-02'));
  assert.equal(s.totalCents, 238040);
  assert.equal(s.categories.length, 5);
  assert.equal((await call('GET', '/api/summary?month=2026-13')).status, 400);
  const none = await call('GET', '/api/summary');
  assert.equal(none.status, 400);
  assert.equal(json(none).error, 'invalid month "null", expected YYYY-MM');

  assert.equal(json(await call('GET', '/api/rules')).length, 5);
  const badRules = await put('[{}]');
  assert.equal(badRules.status, 400);
  assert.equal(json(badRules).error, 'rule 1: "contains" must be a non-empty string');
  assert.equal(json(await call('GET', '/api/rules')).length, 5);
  const badJson = await put('{bad');
  assert.equal(badJson.status, 400);
  assert.equal(json(badJson).error, 'Invalid JSON');

  const ex = await call('GET', '/api/export.html?month=2026-02');
  assert.equal(ex.status, 200);
  assert.equal(ex.headers['content-disposition'], 'attachment; filename="summary-2026-02.html"');
  assert.ok(ex.body.startsWith('<!DOCTYPE html>'));
  assert.equal(json(await call('GET', '/api/export.json?month=2026-02')).month, '2026-02');

  assert.equal((await put('[{"contains":"SHELL","category":"Fuel"}]')).status, 200);
  const s2 = json(await call('GET', '/api/summary?month=2026-02'));
  assert.ok(s2.categories.some((c) => c.category === 'Fuel'));
});

test('request guards', async () => {
  const host = await call('GET', '/', { headers: { Host: 'evil.example' } });
  assert.equal(host.status, 403);
  assert.equal(json(host).error, 'Forbidden host');
  const origin = await put('[]', { Origin: 'http://evil.example' });
  assert.equal(origin.status, 403);
  assert.equal(json(origin).error, 'Forbidden origin');
  assert.equal((await put('[{"contains":"A","category":"B"}]', { Origin: `http://127.0.0.1:${port}` })).status, 200);
  assert.equal((await call('DELETE', '/api/rules', { headers: { 'Content-Type': 'application/json' } })).status, 405);
  assert.equal((await imp('x'.repeat(6 * 1024 * 1024))).status, 413);
});
