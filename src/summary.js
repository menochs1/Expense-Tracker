import { categorise } from './rules.js';

export function assertMonth(month) {
  if (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new Error(`invalid month "${month}", expected YYYY-MM`);
  }
  return month;
}

export function previousMonth(month) {
  assertMonth(month);
  let y = parseInt(month.slice(0, 4), 10);
  let m = parseInt(month.slice(5), 10) - 1;
  if (m === 0) {
    m = 12;
    y -= 1;
  }
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}`;
}

export function monthlySummary(transactions, rules, month) {
  assertMonth(month);
  const prev = previousMonth(month);
  const byCat = new Map();
  for (const t of transactions) {
    const isCur = t.date.startsWith(`${month}-`);
    if (!isCur && !t.date.startsWith(`${prev}-`)) continue;
    const category = categorise(t.description, rules);
    const row = byCat.get(category) ?? { category, totalCents: 0, previousCents: 0, changeCents: 0 };
    if (isCur) row.totalCents += t.amountCents;
    else row.previousCents += t.amountCents;
    byCat.set(category, row);
  }
  const categories = [...byCat.values()].sort((a, b) => (a.category < b.category ? -1 : a.category > b.category ? 1 : 0));
  let totalCents = 0;
  let previousTotalCents = 0;
  for (const r of categories) {
    r.changeCents = r.totalCents - r.previousCents;
    totalCents += r.totalCents;
    previousTotalCents += r.previousCents;
  }
  return {
    month,
    previousMonth: prev,
    categories,
    totalCents,
    previousTotalCents,
    changeCents: totalCents - previousTotalCents,
  };
}
