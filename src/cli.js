#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseCsv } from './csv.js';
import { addTransactions } from './store.js';

const USAGE = 'Usage: node src/cli.js import <file.csv>';

const commands = {
  import(file) {
    if (!file) return false;
    const { added, skipped } = addTransactions(parseCsv(readFileSync(file, 'utf8')));
    console.log(`Imported ${added} transactions, skipped ${skipped} duplicates.`);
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
