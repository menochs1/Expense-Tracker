# Expense tracker

Goal: a local Node.js command-line expense tracker that imports bank CSVs, categorises transactions with editable rules, shows a monthly summary against the previous month, and exports it as JSON and HTML, with `npm test` covering every part.

## End state
- `node src/cli.js import <file.csv>` reads a bank CSV (`date,description,amount`) and adds its transactions to the local store, skipping rows already imported.
- Categories come from rules in `rules.json` (e.g. description contains `TESCO` → `Groceries`); the user edits that file by hand or in the web UI. Unmatched transactions are `Uncategorised`.
- `node src/cli.js summary <YYYY-MM>` prints the net (signed) total per category for that month, so refunds reduce a category and income shows as a positive category, the previous month's total, and the difference.
- `node src/cli.js export <YYYY-MM> --json <out.json>` and `--html <out.html>` write the same summary to a file.
- `node src/server.js` serves a local web page at http://127.0.0.1:3000 where the user can pick a month and see its summary, import a CSV, add/edit/reorder/delete rules, and download the JSON and HTML reports. The CLI keeps working alongside.
- `npm test` runs every test with one command.

## Decisions
- Node 22, ES modules (`"type": "module"`), zero dependencies. Tests use built-in `node:test` and `node:assert/strict`; `npm test` = `node --test`.
- Layout: `src/csv.js` (parse), `src/store.js` (load/save transactions), `src/rules.js` (categorise), `src/summary.js` (monthly totals and comparison), `src/report.js` (JSON and HTML output), `src/format.js` (`formatCents`, shared money formatting), `src/cli.js` (argument handling only), `src/server.js` (node:http JSON API + static files), `public/index.html`, `public/style.css` and `public/app.js` (plain HTML/CSS/JS page). Tests in `test/<module>.test.js`, fixtures in `test/fixtures/`.
- Money is stored as integer cents (`amountCents`, hundredths of the currency unit) to avoid floating-point errors; formatted to 2 decimals only on output.
- Transaction shape: `{ date: "YYYY-MM-DD", description: string, amountCents: number }`. Negative = money out, as banks export it.
- Store: `data/transactions.json` (an array), path overridable with env `EXPENSES_DATA` so tests use a temp dir. `data/` is gitignored.
- Rules: `rules.json` at the project root, edited by hand or through the web UI (no CLI rules commands), an ordered array `[{ "contains": "TESCO", "category": "Groceries" }]`; case-insensitive substring match, first match wins. Path overridable with env `EXPENSES_RULES`. Category is computed when summarising, not stored, so editing rules re-sorts old transactions.
- CSV: first row is a header naming `date`, `description`, `amount` (any order, case-insensitive). Fields may be double-quoted with `""` escapes (descriptions contain commas). Dates `MM/DD/YYYY` (US) or `YYYY-MM-DD`. A bad row stops the import with the line number; nothing is saved.
- Duplicate detection on import: a row whose date+description+amount already exists in the store is skipped; the CLI reports added/skipped counts.
- Web UI: built-in `node:http`, no framework or dependencies; listens on 127.0.0.1 only (port from env `PORT`, default 3000, `npm start`). It rejects requests whose `Host` or `Origin` is not its own address and writes that are not JSON or CSV, so other sites open in the browser cannot change data. The page calls a small JSON API that reuses the same modules as the CLI; CSV import sends the file's text in the request body. The UI reads and writes `rules.json` whole, validating it before saving.
- HTML report: one self-contained file, inline CSS, no JavaScript; all text HTML-escaped.

## Phases
1. Import: CSV parser, transaction store, `import` command. The user can import a sample CSV and see `data/transactions.json`. Tasks: `phase-1.md`
2. Categories: `rules.json`, the categoriser, and a `list <YYYY-MM>` command that prints each transaction with its category. Tasks: `phase-2.md`
3. Monthly summary: totals per category, previous-month comparison, `summary` command. Tasks: `phase-3.md`
4. Export: JSON and HTML report files via `export`. Tasks: `phase-4.md`
5. Web UI: local server, JSON API and page for summary, import, rule editing and export downloads. Tasks: `phase-5.md`

## Out of scope
- Hosting beyond localhost, login/auth, front-end frameworks or build tools, databases, multiple currencies, budgets, editing or deleting single transactions, bank-specific CSV layouts beyond the header rule above.

## Open questions
