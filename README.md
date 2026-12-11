# 3168 House — Cosmetics Storefront Website, POS Terminal & Backend System

A complete full-stack retail system built for **3168 House** (`លក់សម្ភារៈ គ្រឿងសម្អាងគ្រប់ប្រភេទ` — Telegram `086 46 09 31`), pre-loaded with **37 cosmetic & beauty equipment products** across **7 categories** extracted from your product photos.

## Modules Included

1. **Customer Website (`/`)**
   - Bilingual **English / ខ្មែរ (Khmer)** toggle
   - Live search, category tabs, bestseller filter, real product photos, and variant picker (colors, sizes S/M/L, 70%–90% human hair)
   - Dual-currency pricing (`$ USD` and `៛ KHR`)
   - Shopping cart drawer & online checkout (`ABA KHQR`, `Cash on Delivery`, `Wing Pay`) with live stock deduction and direct Telegram order button
2. **POS Cashier Terminal (`/pos`)**
   - Fast barcode/SKU scan bar (enter SKU like `3168-ST01` + `Enter` to add instantly)
   - Category grid with real-time stock counters and variant selection
   - Hold & Restore multiple customer carts
   - Fixed `$` or `%` discounts, dual USD/KHR totals, Cash tendered & change calculator
   - Payment methods: `Cash`, `ABA KHQR`, `Wing`, `Card`
   - **80mm Thermal Receipt** preview & print (`window.print()`)
3. **Backend Management System (`/admin`)**
   - **Overview & Analytics**: Today's & overall revenue, 7-day sales chart, POS vs. Online breakdown, payment split, top products, low-stock alerts with 1-click `+10 Stock`
   - **Inventory**: Search/filter products, profit margin %, Quick Restock, Add/Edit Product with image file upload, variants, and bilingual descriptions
   - **Orders & POS Sales**: Manage online order fulfillment (`PENDING` → `CONFIRMED` → `SHIPPED` → `COMPLETED`), print receipts, or cancel/void orders with automatic inventory restock
   - **Categories & Store Settings**: Customize store info, Telegram number, USD→KHR exchange rate, tax rate, and receipt footer

## Running Locally

```bash
# 1. Start the full-stack server (Website + POS + Backend + SQLite API)
npm start
```

Then open in your browser:
- **Customer Website:** http://localhost:3168/
- **POS Cashier Terminal:** http://localhost:3168/pos
- **Backend Admin System:** http://localhost:3168/admin

### Default Staff Credentials
| Role | Username | Password |
|---|---|---|
| Admin Owner (Full Access) | `admin` | `admin123` |
| POS Cashier | `cashier` | `cashier123` |

### Development Mode (Hot Reload)
```bash
npm run dev
```
- Frontend dev server: `http://localhost:5173` (proxies API/images to `http://localhost:3168`)
- Rebuild production bundle: `npm run build`
