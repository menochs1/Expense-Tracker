# Expense Tracker

A local Node.js 22 expense tracker with no dependencies.

## Usage

```
node src/cli.js import test/fixtures/sample.csv
npm test
```

CSV needs `date,description,amount` columns, dates `MM/DD/YYYY` or `YYYY-MM-DD`, and data is stored in `data/transactions.json` (override with `EXPENSES_DATA`).
