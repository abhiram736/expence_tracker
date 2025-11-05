# Expense Tracker (Local, No Backend)

A simple browser-based expense tracker to log daily expenses by category, view them in a table, and see analytics: weekly totals and this month by category. Data is stored locally using localStorage.

## Features
- Add expenses: date, description, amount, category (Food, Fuel, Travel, etc.)
- View all expenses in a sortable table with filters and delete
- KPIs: This week, This month, All time totals
- Charts: Weekly totals (last 8 weeks) and current month by category
- Local-only storage (no server required)

## Getting Started

Open the app with any static server from this folder:

### Option 1: Python
```bash
cd /home/abhiram-b/Desktop/projects/expense-tracker
python3 -m http.server 8000
```
Then open `http://localhost:8000` in your browser.

### Option 2: Node (serve)
```bash
cd /home/abhiram-b/Desktop/projects/expense-tracker
npx --yes serve -s . -l 8000
```

## Usage
- Fill the form and click "Add Expense".
- Use search, category filter, and date range filter to narrow the table.
- Click table headers (Date, Category, Amount) to sort.
- Use the Delete button to remove an entry.
- Charts refresh automatically when data changes.

## Notes
- Weeks start on Monday for analytics.
- Timezones are normalized to UTC for consistent weekly/monthly buckets.
- Data is saved under the localStorage key `expense_tracker_expenses_v1`.

## Backup/Restore
- To backup: open DevTools → Application/Storage → Local Storage → copy the JSON value.
- To restore: paste the JSON back into localStorage under the same key.


