import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export function dataPath() {
  return process.env.EXPENSES_DATA ?? 'data/transactions.json';
}

export function loadTransactions() {
  const path = dataPath();
  let list;
  try {
    list = JSON.parse(readFileSync(path, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw new Error(`Cannot read ${path}: ${err.message}`);
  }
  if (!Array.isArray(list)) throw new Error(`Cannot read ${path}: not a JSON array`);
  return list;
}

export function saveTransactions(list) {
  const path = dataPath();
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path + '.tmp', JSON.stringify(list, null, 2) + '\n');
  renameSync(path + '.tmp', path);
}

export function addTransactions(incoming) {
  const existing = loadTransactions();
  const key = (t) => `${t.date}|${t.description}|${t.amountCents}`;
  const seen = new Set(existing.map(key));
  const fresh = incoming.filter((t) => !seen.has(key(t)));
  if (fresh.length > 0) saveTransactions([...existing, ...fresh]);
  return { added: fresh.length, skipped: incoming.length - fresh.length };
}
