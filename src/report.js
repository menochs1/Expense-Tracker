import { formatCents, formatChange } from './format.js';

export function toJson(summary) {
  return JSON.stringify(summary, null, 2) + '\n';
}

export function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function toHtml(s) {
  const esc = escapeHtml;
  const month = esc(s.month);
  const previousMonth = esc(s.previousMonth);
  const body = s.categories.length === 0
    ? [`<p>No transactions for ${month} or ${previousMonth}.</p>`]
    : [
        '<table>',
        `<thead><tr><th scope="col">Category</th><th scope="col">${month}</th><th scope="col">${previousMonth}</th><th scope="col">Change</th></tr></thead>`,
        '<tbody>',
        ...s.categories.map((r) => `<tr><th scope="row">${esc(r.category)}</th><td>${formatCents(r.totalCents)}</td><td>${formatCents(r.previousCents)}</td><td>${formatChange(r.changeCents)}</td></tr>`),
        '</tbody>',
        `<tfoot><tr><th scope="row">Total</th><td>${formatCents(s.totalCents)}</td><td>${formatCents(s.previousTotalCents)}</td><td>${formatChange(s.changeCents)}</td></tr></tfoot>`,
        '</table>',
      ];
  return [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    `<title>Expense summary ${month}</title>`,
    '<style>body{font-family:system-ui,sans-serif;margin:2rem;color:#222}table{border-collapse:collapse}th,td{padding:.3rem .8rem;border-bottom:1px solid #ddd}td{text-align:right;font-variant-numeric:tabular-nums}th{text-align:left}tfoot{font-weight:bold}</style>',
    '</head>',
    '<body>',
    `<h1>Expense summary for ${month}</h1>`,
    `<p>Compared with ${previousMonth}. Negative amounts are money out.</p>`,
    ...body,
    '</body>',
    '</html>',
  ].join('\n') + '\n';
}
