# Phase 4: Export

Goal: `node src/cli.js export <YYYY-MM> --json <file> --html <file>` writes the monthly summary as a JSON file and as a self-contained HTML report; `npm test` covers both formats and the command.
Run with: sonnet (Sonnet 5.5), one new subagent per task

## Task 4.1: Report module
Status: done
- [x] 1. In `src/format.js`, export `formatChange(cents)` returning `(cents > 0 ? '+' : '') + formatCents(cents)`. In `src/cli.js`, delete the local `const change = ...` and import `formatChange` from `src/format.js` in its place (rename the two call sites in `summary`). Check: `npm test` passes (summary output unchanged)
- [x] 2. Add tests to `test/format.test.js`: `formatChange(3185)` → `+31.85`, `formatChange(0)` → `0.00`, `formatChange(-1966)` → `-19.66`. Check: `npm test` passes
- [x] 3. Create `src/report.js` exporting `toJson(summary)`, returning `JSON.stringify(summary, null, 2) + '\n'` (the object from `monthlySummary` in `src/summary.js` as is; amounts stay integer cents). Check: `node -e "import('./src/report.js').then(m=>process.stdout.write(m.toJson({a:1})))"` prints `{`, `  "a": 1`, `}` on three lines
- [x] 4. Export `escapeHtml(text)`: `String(text)` with `&`→`&amp;` first, then `<`→`&lt;`, `>`→`&gt;`, `"`→`&quot;`, `'`→`&#39;`. Check: `node -e "import('./src/report.js').then(m=>console.log(m.escapeHtml('<a href=\"x\">&\'')))"` prints `&lt;a href=&quot;x&quot;&gt;&amp;&#39;`
- [x] 5. Export `toHtml(summary)` returning exactly the template below (`esc` = `escapeHtml`, applied to every category name and month; amounts use `formatCents`, changes use `formatChange`; each row is one line; join lines with `\n`; end with a trailing `\n`). `BODY` is, when `summary.categories.length === 0`, the single line `<p>No transactions for ${month} or ${previousMonth}.</p>`; otherwise the table shown. Check: `npm test` passes after step 6
```html
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Expense summary ${month}</title>
<style>body{font-family:system-ui,sans-serif;margin:2rem;color:#222}table{border-collapse:collapse}th,td{padding:.3rem .8rem;border-bottom:1px solid #ddd}td{text-align:right;font-variant-numeric:tabular-nums}th{text-align:left}tfoot{font-weight:bold}</style>
</head>
<body>
<h1>Expense summary for ${month}</h1>
<p>Compared with ${previousMonth}. Negative amounts are money out.</p>
BODY
</body>
</html>
```
  Table form of `BODY` (one line per element shown, rows from `summary.categories` in order):
```html
<table>
<thead><tr><th scope="col">Category</th><th scope="col">${month}</th><th scope="col">${previousMonth}</th><th scope="col">Change</th></tr></thead>
<tbody>
<tr><th scope="row">${category}</th><td>${formatCents(totalCents)}</td><td>${formatCents(previousCents)}</td><td>${formatChange(changeCents)}</td></tr>
</tbody>
<tfoot><tr><th scope="row">Total</th><td>${formatCents(s.totalCents)}</td><td>${formatCents(s.previousTotalCents)}</td><td>${formatChange(s.changeCents)}</td></tr></tfoot>
</table>
```
- [x] 6. Create `test/report.test.js` (`node:test`, `node:assert/strict`). Build the summary with `monthlySummary(parseCsv(fs.readFileSync('test/fixtures/sample.csv', 'utf8')), rules, '2026-02')` using the same five inline rules as `test/summary.test.js`. Cover: `JSON.parse(toJson(s))` deep-equals `s` and `toJson(s)` ends with `}\n`; `toHtml(s)` starts with `<!DOCTYPE html>\n`, contains `<title>Expense summary 2026-02</title>`, contains the line `<tr><th scope="row">Groceries</th><td>-52.10</td><td>-83.95</td><td>+31.85</td></tr>`, contains `<tfoot><tr><th scope="row">Total</th><td>2380.40</td><td>2400.06</td><td>-19.66</td></tr></tfoot>`, has exactly 5 `<tr><th scope="row">` rows inside `<tbody>`, and contains no `<script`; a summary for `'2026-05'` contains `<p>No transactions for 2026-05 or 2026-04.</p>` and no `<table>`; with a rule `{ contains: 'CAFE', category: '<b>Food & "Drink"</b>' }` the output contains `&lt;b&gt;Food &amp; &quot;Drink&quot;&lt;/b&gt;` and not `<b>`; `escapeHtml` cases from step 4. Check: `npm test` passes
Do not touch: `src/summary.js`, `src/csv.js`, `src/store.js`, `src/rules.js`, the `import`/`list`/`summary` behavior of `src/cli.js`, anything under `plans/`.
Done when: `npm test` exits 0

## Task 4.2: Export command
Status: done
- [x] 1. In `src/cli.js`, add an `export(month, ...rest)` handler to `commands`. No month → `return false`. Call `assertMonth(month)` (from `src/summary.js`). Read `rest` as flag/value pairs: allowed flags are `--json` and `--html`, each followed by a file path; an unknown flag, a flag with no following value, or the same flag twice → `return false` (usage). No flag at all → `return false`. Check: `node src/cli.js export 2026-02; echo $?` prints the usage text then `1`
- [x] 2. Then `s = monthlySummary(loadTransactions(), loadRules(), month)`; for `--json` write `toJson(s)` and for `--html` write `toHtml(s)` (from `src/report.js`) with `writeFileSync(path, text)`, JSON first when both are given; after each write print `Wrote ${path}`. An empty month still writes both files. Errors (for example a missing directory) reach the existing catch and print `Error: ...` with exit 1. Check: `D=$(mktemp -d); EXPENSES_DATA=$D/t.json node src/cli.js import test/fixtures/sample.csv >/dev/null; EXPENSES_DATA=$D/t.json node src/cli.js export 2026-02 --json $D/s.json --html $D/s.html` prints `Wrote <dir>/s.json` then `Wrote <dir>/s.html`
- [x] 3. Add a fourth line to `USAGE`: `       node src/cli.js export <YYYY-MM> [--json <file>] [--html <file>]` (7 leading spaces). Check: `node src/cli.js 2>&1 | wc -l` prints `4`
- [x] 4. Add tests to `test/cli.test.js` using the existing `setup()` and writing outputs into its temp `dir`: after importing the fixture, `export 2026-02 --json <dir>/s.json --html <dir>/s.html` exits 0, stdout is exactly `Wrote <dir>/s.json\nWrote <dir>/s.html\n`, the JSON file parses with `totalCents === 238040` and 5 categories, and the HTML file contains `<tfoot><tr><th scope="row">Total</th><td>2380.40</td>`; `--html` alone writes only the HTML file; `export 2026-05 --json <dir>/e.json` writes a file whose `categories` is `[]`; each of these exits 1 with `Usage:` in stderr: `export`, `export 2026-02`, `export 2026-02 --json`, `export 2026-02 --pdf x`, `export 2026-02 --json a --json b`; `export 2026-1 --json x` exits 1 with stderr `Error: invalid month "2026-1", expected YYYY-MM`; `--json <dir>/missing/s.json` exits 1 with stderr starting `Error: `. Check: `npm test` passes
- [x] 5. In `README.md` `## Usage`, add the fenced command `node src/cli.js export 2026-02 --json summary.json --html summary.html` after the summary command, and one line: JSON keeps amounts as integer cents; the HTML report is one self-contained file to open in a browser. Check: `grep -c "export 2026-02" README.md` prints `1`
Do not touch: `src/report.js`, `src/format.js` and their tests (task 4.1), `src/summary.js`, `src/csv.js`, `src/store.js`, `src/rules.js`, anything under `plans/`.
Done when: `npm test` exits 0
