# Sari-Sari Store Food Inventory

A simple inventory system built with HTML, CSS, and vanilla JavaScript. No npm packages, database server, or internet connection required.

## Run
1. Extract the ZIP file.
2. Open the folder in VS Code.
3. Open index.html in a web browser (or use VS Code Live Server).

## Features
- Add, edit, and delete food products.
- Track quantity, original purchase price, selling price in Philippine pesos, category, and optional expiry date.
- Adjust stock one unit at a time with + and −.
- Search by product name or category; filter low/out-of-stock and expired items.
- Dashboard shows total products, units, low/out-of-stock products and retail stock value (including expired items still recorded).
- Low stock threshold: 5 units or fewer.
- Records persist in localStorage in the same browser/profile and URL origin. File URL storage behavior can vary; Live Server is recommended for consistent storage.

## Price and profit
- Original price: purchase cost per item.
- Profit per item: selling price minus original price.
- Potential profit: profit per item multiplied by quantity of unexpired stock. Negative amounts indicate a potential loss.
- The dashboard also shows original stock cost (including expired items) and potential gross profit. These figures are not actual sales profit and do not account for operating expenses.
- Existing records without original prices are kept. Edit them to enter their actual purchase cost; they are excluded from the applicable cost/profit totals until updated. The dashboard labels partial totals.
- To retain records, replace the three source files in your existing folder and reopen using the same browser/profile and URL origin. Back up your old files first.

This is a single-browser inventory, not a sales ledger. It has no cloud backup, accounts, or multi-device synchronization. Clearing browser data may remove inventory. For items with different expiry dates, add separate product entries.
