#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseCsv } from './csv.js';
import { addTransactions, loadTransactions } from './store.js';
import { categorise, loadRules } from './rules.js';
import { formatCents } from './format.js';

const USAGE = 'Usage: node src/cli.js import <file.csv>\n       node src/cli.js list <YYYY-MM>';

const commands = {
  import(file) {
    if (!file) return false;
    const { added, skipped } = addTransactions(parseCsv(readFileSync(file, 'utf8')));
    console.log(`Imported ${added} transactions, skipped ${skipped} duplicates.`);
  },
  list(month) {
    if (!month) return false;
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error(`invalid month "${month}", expected YYYY-MM`);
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
