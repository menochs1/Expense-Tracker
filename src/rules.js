import { readFileSync } from 'node:fs';

export function rulesPath() {
  return process.env.EXPENSES_RULES ?? 'rules.json';
}

export function validateRules(value) {
  if (!Array.isArray(value)) throw new Error('rules must be a JSON array');
  value.forEach((r, i) => {
    const n = i + 1;
    if (r === null || typeof r !== 'object' || Array.isArray(r)) throw new Error(`rule ${n}: must be an object`);
    for (const k of ['contains', 'category']) {
      if (typeof r[k] !== 'string' || r[k].trim() === '') {
        throw new Error(`rule ${n}: "${k}" must be a non-empty string`);
      }
    }
  });
  return value;
}

export function loadRules() {
  const path = rulesPath();
  try {
    return validateRules(JSON.parse(readFileSync(path, 'utf8')));
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw new Error(`Cannot read ${path}: ${err.message}`);
  }
}

export function categorise(description, rules) {
  const d = description.toLowerCase();
  const rule = rules.find((r) => d.includes(r.contains.toLowerCase()));
  return rule ? rule.category : 'Uncategorised';
}
