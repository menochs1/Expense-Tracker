#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseCsv } from './csv.js';
import { addTransactions, loadTransactions } from './store.js';
import { categorise, loadRules } from './rules.js';
import { formatCents, formatChange } from './format.js';
import { assertMonth, monthlySummary } from './summary.js';
import { toJson, toHtml } from './report.js';

const USAGE = 'Usage: node src/cli.js import <file.csv>\n       node src/cli.js list <YYYY-MM>\n       node src/cli.js summary <YYYY-MM>\n       node src/cli.js export <YYYY-MM> [--json <file>] [--html <file>]';

const commands = {
  import(file) {
    if (!file) return false;
    const { added, skipped } = addTransactions(parseCsv(readFileSync(file, 'utf8')));
    console.log(`Imported ${added} transactions, skipped ${skipped} duplicates.`);
  },
  list(month) {
    if (!month) return false;
    assertMonth(month);
    const rules = loadRules();
    const rows = loadTransactions()
      .filter((t) => t.date.startsWith(`${month}-`))
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    if (!rows.length) return void console.log(`No transactions for ${month}.`);
    const cats = rows.map((t) => categorise(t.description, rules));
    const width = Math.max(...cats.map((c) => c.length));
    rows.forEach((t, i) =>
      console.log([t.date, formatCents(t.amountCents).padStart(10), cats[i].padEnd(width), t.description].join('  ')));
  },
  summary(month) {
    if (!month) return false;
    assertMonth(month);
    const s = monthlySummary(loadTransactions(), loadRules(), month);
    if (s.categories.length === 0) return void console.log(`No transactions for ${s.month} or ${s.previousMonth}.`);
    const w = Math.max('Category'.length, ...s.categories.map((r) => r.category.length));
    const row = (label, a, b, c) => console.log([label.padEnd(w), a.padStart(10), b.padStart(10), c.padStart(10)].join('  '));
    console.log(`Summary for ${s.month} compared with ${s.previousMonth}`);
    row('Category', s.month, s.previousMonth, 'Change');
    for (const r of s.categories) row(r.category, formatCents(r.totalCents), formatCents(r.previousCents), formatChange(r.changeCents));
    row('Total', formatCents(s.totalCents), formatCents(s.previousTotalCents), formatChange(s.changeCents));
  },
  export(month, ...rest) {
    if (!month) return false;
    assertMonth(month);
    const out = {};
    for (let i = 0; i < rest.length; i += 2) {
      const flag = rest[i];
      if (!['--json', '--html'].includes(flag) || i + 1 >= rest.length || rest[i + 1].startsWith('--') || flag in out) return false;
      out[flag] = rest[i + 1];
    }
    if (!rest.length) return false;
    if (out['--json'] && out['--html'] && resolve(out['--json']) === resolve(out['--html'])) throw new Error('--json and --html must be different files');
    const s = monthlySummary(loadTransactions(), loadRules(), month);
    for (const [flag, render] of [['--json', toJson], ['--html', toHtml]]) {
      if (!(flag in out)) continue;
      writeFileSync(out[flag], render(s));
      console.log(`Wrote ${out[flag]}`);
    }
  },
};

try {
  const [cmd, ...args] = process.argv.slice(2);
  const handler = Object.hasOwn(commands, cmd) ? commands[cmd] : undefined;
  if (!handler || handler(...args) === false) {
    console.error(USAGE);
    process.exitCode = 1;
  }
} catch (err) {
  console.error(`Error: ${err.message}`);
  process.exitCode = 1;
}
