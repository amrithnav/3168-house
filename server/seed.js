import { db, initSchema, setSetting } from './db.js';
import { hashPassword } from './auth.js';
import { INITIAL_CATEGORIES, INITIAL_PRODUCTS, INITIAL_SETTINGS } from './seed-data.js';

export function seedIfEmpty({ force = false } = {}) {
  initSchema();

  // Seed default settings if missing
  for (const [key, value] of Object.entries(INITIAL_SETTINGS)) {
    const existing = db.prepare('SELECT key FROM settings WHERE key = ?').get(key);
    if (!existing || force) {
      setSetting(key, value);
    }
  }

  // Seed default users if empty
  const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  if (userCount === 0) {
    const insertUser = db.prepare(
      `INSERT INTO users (username, full_name, role, password_hash) VALUES (?, ?, ?, ?)`
    );
    insertUser.run('admin', '3168 House Owner', 'ADMIN', hashPassword('admin123'));
    insertUser.run('cashier', 'Front Desk Cashier', 'CASHIER', hashPassword('cashier123'));
  }

  // Seed categories
  const catCount = db.prepare('SELECT COUNT(*) as c FROM categories').get().c;
  if (catCount === 0 || force) {
    const upsertCat = db.prepare(
      `INSERT INTO categories (slug, name_en, name_km, icon, sort_order)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(slug) DO UPDATE SET
         name_en = excluded.name_en,
         name_km = excluded.name_km,
         icon = excluded.icon,
         sort_order = excluded.sort_order`
    );
    for (const c of INITIAL_CATEGORIES) {
      upsertCat.run(c.slug, c.name_en, c.name_km, c.icon, c.sort_order);
    }
  }

  const catMap = {};
  for (const row of db.prepare('SELECT id, slug FROM categories').all()) {
    catMap[row.slug] = row.id;
  }

  // Seed products
  const prodCount = db.prepare('SELECT COUNT(*) as c FROM products').get().c;
  if (prodCount === 0 || force) {
    const upsertProd = db.prepare(
      `INSERT INTO products (
        sku, barcode, name_en, name_km, category_id, description_en, description_km,
        price_usd, cost_usd, stock_qty, low_stock_threshold, variants_json, image_url, images_json, featured
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(sku) DO UPDATE SET
        name_en = excluded.name_en,
        name_km = excluded.name_km,
        category_id = excluded.category_id,
        description_en = excluded.description_en,
        description_km = excluded.description_km,
        image_url = excluded.image_url,
        images_json = excluded.images_json,
        variants_json = excluded.variants_json,
        featured = excluded.featured`
    );

    for (const p of INITIAL_PRODUCTS) {
      const imgs = Array.isArray(p.images) && p.images.length > 0 ? p.images : p.image_url ? [p.image_url] : [];
      upsertProd.run(
        p.sku,
        p.barcode,
        p.name_en,
        p.name_km,
        catMap[p.category] || null,
        p.description_en,
        p.description_km,
        p.price_usd,
        p.cost_usd,
        p.stock_qty,
        p.low_stock_threshold,
        JSON.stringify(p.variants || []),
        p.image_url,
        JSON.stringify(imgs),
        p.featured ? 1 : 0
      );
    }
  }

  // Seed a few sample recent sales so analytics dashboard has realistic starter data
  const salesCount = db.prepare('SELECT COUNT(*) as c FROM sales').get().c;
  if (salesCount === 0) {
    const getProd = db.prepare('SELECT id, sku, name_en, price_usd FROM products WHERE sku = ?');
    const insertSale = db.prepare(`
      INSERT INTO sales (
        receipt_no, channel, customer_name, customer_phone, customer_address,
        subtotal_usd, discount_usd, tax_usd, total_usd, total_khr, exchange_rate,
        payment_method, amount_tendered_usd, change_usd, status, cashier_name, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?))
    `);
    const insertItem = db.prepare(`
      INSERT INTO sale_items (sale_id, product_id, sku, product_name, variant, unit_price_usd, qty, line_total_usd)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const sampleOrders = [
      {
        receipt_no: 'POS-261209-1042',
        channel: 'POS',
        customer_name: 'Sophea Makeup Studio',
        customer_phone: '012 889 231',
        payment_method: 'ABA_KHQR',
        status: 'COMPLETED',
        discount: 10,
        offset: '-2 days',
        items: [
          { sku: '3168-ST01', variant: 'Matte Black', qty: 1 },
          { sku: '3168-BR01', variant: 'Matte Black', qty: 2 },
        ],
      },
      {
        receipt_no: 'WEB-261210-2085',
        channel: 'ONLINE',
        customer_name: 'Srey Leak',
        customer_phone: '096 554 112',
        customer_address: 'Toul Kork, Phnom Penh',
        payment_method: 'ABA_KHQR',
        status: 'CONFIRMED',
        discount: 0,
        offset: '-1 days',
        items: [
          { sku: '3168-BG01', variant: 'Blush Pink', qty: 1 },
          { sku: '3168-BR02', variant: 'Emerald Green Pouch', qty: 1 },
          { sku: '3168-KT03', variant: 'Style B2 (Wispy)', qty: 2 },
        ],
      },
      {
        receipt_no: 'POS-261210-3319',
        channel: 'POS',
        customer_name: 'Dara Hair Academy',
        customer_phone: '089 441 009',
        payment_method: 'CASH',
        status: 'COMPLETED',
        discount: 5,
        offset: '-1 days',
        items: [
          { sku: '3168-MN03', variant: 'Long Brown', qty: 2 },
          { sku: '3168-MN04', variant: 'Heavy-Duty Black', qty: 2 },
        ],
      },
      {
        receipt_no: 'POS-261211-4410',
        channel: 'POS',
        customer_name: 'Walk-in Customer',
        customer_phone: '',
        payment_method: 'CASH',
        status: 'COMPLETED',
        discount: 0,
        offset: '-2 hours',
        items: [
          { sku: '3168-BG02', variant: 'Size L (Black)', qty: 1 },
          { sku: '3168-BR05', variant: '7-Piece Mixed Pastel', qty: 1 },
        ],
      },
      {
        receipt_no: 'WEB-261211-5521',
        channel: 'ONLINE',
        customer_name: 'Chanthou Beauty',
        customer_phone: '015 332 890',
        customer_address: 'BKK1, Phnom Penh',
        payment_method: 'COD',
        status: 'PENDING',
        discount: 0,
        offset: '-40 minutes',
        items: [
          { sku: '3168-KT02', variant: 'Red/Black Case Set', qty: 1 },
          { sku: '3168-OR01', variant: 'Ivory Gold', qty: 1 },
        ],
      },
    ];

    for (const order of sampleOrders) {
      let subtotal = 0;
      const resolved = [];
      for (const line of order.items) {
        const prod = getProd.get(line.sku);
        if (!prod) continue;
        const lineTotal = prod.price_usd * line.qty;
        subtotal += lineTotal;
        resolved.push({ ...prod, variant: line.variant, qty: line.qty, lineTotal });
      }
      const totalUsd = Math.max(0, Number((subtotal - order.discount).toFixed(2)));
      const totalKhr = Math.round(totalUsd * 4100);

      const res = insertSale.run(
        order.receipt_no,
        order.channel,
        order.customer_name,
        order.customer_phone || '',
        order.customer_address || '',
        subtotal,
        order.discount,
        0,
        totalUsd,
        totalKhr,
        4100,
        order.payment_method,
        totalUsd,
        0,
        order.status,
        order.channel === 'POS' ? '3168 House Owner' : 'Online Store',
        '',
        order.offset
      );

      for (const item of resolved) {
        insertItem.run(
          res.lastInsertRowid,
          item.id,
          item.sku,
          item.name_en,
          item.variant,
          item.price_usd,
          item.qty,
          item.lineTotal
        );
      }
    }
  }
}

// Allow running `npm run seed` directly
if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  seedIfEmpty({ force: process.argv.includes('--force') });
  console.log('Database seeded successfully.');
}
