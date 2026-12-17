const $ = (id) => document.getElementById(id);

async function api(method, url, body, type) {
  const res = await fetch(url, { method, body, headers: type ? { 'Content-Type': type } : {} });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

function status(text, isError) {
  $('status').textContent = text;
  $('status').classList.toggle('error', !!isError);
}

function formatCents(cents) {
  const abs = Math.abs(cents);
  return `${cents < 0 ? '-' : ''}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

function formatChange(cents) {
  return (cents > 0 ? '+' : '') + formatCents(cents);
}

function el(tag, text, attrs = {}) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}

function renderSummary(s) {
  const box = $('summary');
  if (!s.categories.length) {
    box.replaceChildren(el('p', `No transactions for ${s.month} or ${s.previousMonth}.`));
    return;
  }
  const table = el('table');
  table.append(el('caption', `${s.month} compared with ${s.previousMonth}`));
  const head = el('tr');
  for (const h of ['Category', s.month, s.previousMonth, 'Change']) head.append(el('th', h, { scope: 'col' }));
  const thead = el('thead');
  thead.append(head);
  table.append(thead);
  const body = el('tbody');
  const line = (name, a, b, c, parent) => {
    const tr = el('tr');
    tr.append(el('th', name, { scope: 'row' }), el('td', formatCents(a)), el('td', formatCents(b)), el('td', formatChange(c)));
    parent.append(tr);
  };
  for (const c of s.categories) line(c.category, c.totalCents, c.previousCents, c.changeCents, body);
  const foot = el('tfoot');
  line('Total', s.totalCents, s.previousTotalCents, s.changeCents, foot);
  table.append(body, foot);
  box.replaceChildren(table);
}

async function loadSummary() {
  const m = $('month').value;
  if (!m) return;
  $('export-json').href = `/api/export.json?month=${m}`;
  $('export-html').href = `/api/export.html?month=${m}`;
  try {
    renderSummary(await api('GET', `/api/summary?month=${m}`));
  } catch (err) {
    status(err.message, true);
  }
}

const now = new Date();
$('month').value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
$('month').addEventListener('change', loadSummary);
loadSummary();

$('import-btn').addEventListener('click', async () => {
  const file = $('csv-file').files[0];
  if (!file) return status('Choose a CSV file first.', true);
  try {
    const { added, skipped } = await api('POST', '/api/import', await file.text(), 'text/csv');
    status(`Imported ${added} transactions, skipped ${skipped} duplicates.`);
    $('csv-file').value = '';
    loadSummary();
  } catch (err) {
    status(err.message, true);
  }
});

let rules = [];

function renderRules() {
  const tbody = document.querySelector('#rules tbody');
  tbody.replaceChildren();
  rules.forEach((rule, i) => {
    const n = i + 1;
    const tr = el('tr');
    for (const [key, label] of [['contains', `Contains text, rule ${n}`], ['category', `Category, rule ${n}`]]) {
      const input = el('input', undefined, { type: 'text', 'aria-label': label });
      input.value = rule[key];
      input.addEventListener('input', () => { rule[key] = input.value; });
      const td = el('td');
      td.append(input);
      tr.append(td);
    }
    const actions = el('td');
    // fn returns the aria-label to focus after re-rendering, so keyboard users keep their place
    const btn = (text, label, fn) => {
      const b = el('button', text, { type: 'button', 'aria-label': label });
      b.addEventListener('click', () => {
        const next = fn();
        renderRules();
        (document.querySelector(`[aria-label="${next}"]`) ?? $('add-rule')).focus();
      });
      actions.append(b);
    };
    const swap = (j, dir) => {
      if (j < 0 || j >= rules.length) return `Move rule ${n} ${dir}`;
      [rules[i], rules[j]] = [rules[j], rules[i]];
      return `Move rule ${j + 1} ${dir}`;
    };
    btn('Up', `Move rule ${n} up`, () => swap(i - 1, 'up'));
    btn('Down', `Move rule ${n} down`, () => swap(i + 1, 'down'));
    btn('Delete', `Delete rule ${n}`, () => {
      rules.splice(i, 1);
      return `Delete rule ${Math.min(n, rules.length)}`;
    });
    tr.append(actions);
    tbody.append(tr);
  });
}

$('add-rule').addEventListener('click', () => {
  rules.push({ contains: '', category: '' });
  renderRules();
  document.querySelector('#rules tbody tr:last-child input').focus();
});

$('save-rules').addEventListener('click', async () => {
  try {
    rules = await api('PUT', '/api/rules', JSON.stringify(rules), 'application/json');
    status('Rules saved.');
    renderRules();
    loadSummary();
  } catch (err) {
    status(err.message, true);
  }
});

try {
  rules = await api('GET', '/api/rules');
  renderRules();
} catch (err) {
  status(err.message, true);
}
