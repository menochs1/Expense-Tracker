# Expense Tracker

A local Node.js 22 expense tracker with no dependencies.

## Usage

```
node src/cli.js import test/fixtures/sample.csv
node src/cli.js list 2026-01
node src/cli.js summary 2026-02
node src/cli.js export 2026-02 --json summary.json --html summary.html
npm test
```

`summary` shows the net (signed) total per category for that month, the previous month, and the change; negative means money out.

`export` writes the summary to files: JSON keeps amounts as integer cents; the HTML report is one self-contained file to open in a browser.

CSV needs `date,description,amount` columns, dates `MM/DD/YYYY` or `YYYY-MM-DD`, and data is stored in `data/transactions.json` (override with `EXPENSES_DATA`).

Categories come from `rules.json`, an ordered list of `{ "contains": "TEXT", "category": "Name" }`; matching is case-insensitive, first match wins, unmatched transactions are `Uncategorised`; override the path with `EXPENSES_RULES`.

## Web UI

```
npm start
```

Open http://127.0.0.1:3000 (set `PORT` to change it); start it from the project folder, as it uses `data/` and `rules.json` there; it only accepts requests from that address.
