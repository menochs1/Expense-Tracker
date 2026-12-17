export function splitCsvLine(line) {
  const out = [];
  let i = 0;
  while (true) {
    let f = '';
    if (line[i] === '"') {
      i++;
      while (true) {
        if (i >= line.length) throw new Error('unclosed quote');
        if (line[i] === '"') {
          if (line[i + 1] === '"') { f += '"'; i += 2; continue; }
          i++;
          break;
        }
        f += line[i++];
      }
      while (i < line.length && line[i] !== ',') f += line[i++];
    } else {
      while (i < line.length && line[i] !== ',') f += line[i++];
    }
    out.push(f);
    if (i >= line.length) break;
    i++; // skip comma
  }
  return out;
}

function parseDate(raw) {
  const s = raw.trim();
  let y, m, d, x;
  if ((x = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s))) [m, d, y] = [x[1], x[2], x[3]].map(Number);
  else if ((x = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s))) [y, m, d] = [x[1], x[2], x[3]].map(Number);
  else return null;
  if (m < 1 || m > 12 || d < 1 || d > new Date(Date.UTC(y, m, 0)).getUTCDate()) return null;
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function parseAmount(raw) {
  const x = /^([+-]?)(\d+)(?:\.(\d{1,2}))?$/.exec(raw.trim().replace(/[,$ ]/g, ''));
  if (!x) return null;
  const cents = Number(x[2]) * 100 + Number((x[3] ?? '').padEnd(2, '0'));
  return x[1] === '-' && cents !== 0 ? -cents : cents;
}

export function parseCsv(text) {
  if (text.startsWith('\uFEFF')) text = text.slice(1);
  // shortcut: quoted fields cannot contain line breaks; upgrade if a bank exports multi-line descriptions
  const lines = text.split(/\r?\n/)
    .map((l, i) => ({ l, n: i + 1 }))
    .filter(({ l }) => l.trim() !== '');
  if (!lines.length) throw new Error('Line 1: file is empty');
  const split = ({ l, n }) => {
    try { return splitCsvLine(l); } catch (e) { throw new Error(`Line ${n}: ${e.message}`); }
  };
  const header = split(lines[0]).map((h) => h.trim().toLowerCase());
  const idx = {};
  for (const c of ['date', 'description', 'amount']) {
    idx[c] = header.indexOf(c);
    if (idx[c] < 0) throw new Error(`Line ${lines[0].n}: missing column "${c}"`);
  }
  return lines.slice(1).map((ln) => {
    const f = split(ln);
    const { n } = ln;
    if (f.length !== header.length) throw new Error(`Line ${n}: expected ${header.length} fields, got ${f.length}`);
    const date = parseDate(f[idx.date]);
    if (!date) throw new Error(`Line ${n}: invalid date "${f[idx.date]}"`);
    const description = f[idx.description].trim();
    if (!description) throw new Error(`Line ${n}: empty description`);
    const amountCents = parseAmount(f[idx.amount]);
    if (amountCents === null) throw new Error(`Line ${n}: invalid amount "${f[idx.amount]}"`);
    return { date, description, amountCents };
  });
}
