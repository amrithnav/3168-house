import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  db,
  UPLOADS_DIR,
  IMAGES_DIR,
  getSettingsMap,
  setSetting,
  generateReceiptNo,
} from './db.js';
import { verifyPassword, signToken, requireAuth } from './auth.js';
import { seedIfEmpty } from './seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');

// Initialize & seed SQLite database on boot
seedIfEmpty();

const app = express();
const PORT = Number(process.env.PORT) || 3168;

app.use(cors());
app.use(express.json({ limit: '25mb' }));

// Static assets: extracted product images, uploaded images, built frontend
app.use('/images/products', express.static(IMAGES_DIR));
app.use('/uploads', express.static(UPLOADS_DIR));

function formatProduct(row) {
  if (!row) return null;
  let variants = [];
  let images = [];
  try {
    variants = JSON.parse(row.variants_json || '[]');
  } catch {
    variants = [];
  }
  try {
    images = JSON.parse(row.images_json || '[]');
  } catch {
    images = [];
  }
  if (!Array.isArray(images) || images.length === 0) {
    images = row.image_url ? [row.image_url] : [];
  }
  return {
    ...row,
    image_url: images[0] || row.image_url || '',
    images,
    featured: Boolean(row.featured),
    is_active: Boolean(row.is_active),
    variants,
  };
}

// ---------- HEALTH ----------
app.get('/api/health', (_req, res) => {
  const counts = {
    products: db.prepare('SELECT COUNT(*) as c FROM products').get().c,
    categories: db.prepare('SELECT COUNT(*) as c FROM categories').get().c,
    sales: db.prepare('SELECT COUNT(*) as c FROM sales').get().c,
  };
  res.json({ ok: true, store: '3168 House', counts });
});

// ---------- AUTH ----------
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }
  const user = db
    .prepare('SELECT id, username, full_name, role, password_hash, active FROM users WHERE username = ?')
    .get(username.trim().toLowerCase());

  if (!user || !user.active || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }

  const payload = { id: user.id, username: user.username, full_name: user.full_name, role: user.role };
  const token = signToken(payload);
  res.json({ token, user: payload });
});

app.get('/api/auth/me', requireAuth(), (req, res) => {
  res.json({ user: req.user });
});

// ---------- PUBLIC STOREFRONT ----------
app.get('/api/store/catalog', (req, res) => {
  const { category, search, featured } = req.query;
  const settings = getSettingsMap();
  const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC, id ASC').all();

  let sql = `
    SELECT p.*, c.slug as category_slug, c.name_en as category_name_en, c.name_km as category_name_km
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    WHERE p.is_active = 1
  `;
  const params = [];

  if (category && category !== 'all') {
    sql += ' AND c.slug = ?';
    params.push(category);
  }
  if (featured === '1' || featured === 'true') {
    sql += ' AND p.featured = 1';
  }
  if (search && String(search).trim()) {
    const q = `%${String(search).trim()}%`;
    sql += ' AND (p.name_en LIKE ? OR p.name_km LIKE ? OR p.sku LIKE ? OR p.barcode LIKE ?)';
    params.push(q, q, q, q);
  }

  sql += ' ORDER BY p.featured DESC, p.id ASC';
  const products = db.prepare(sql).all(...params).map(formatProduct);

  res.json({ settings, categories, products });
});

// Public Online Order Checkout
app.post('/api/store/orders', (req, res) => {
  const { customer_name, customer_phone, customer_address, payment_method = 'COD', notes = '', items = [] } =
    req.body || {};

  if (!customer_name?.trim() || !customer_phone?.trim()) {
    return res.status(400).json({ error: 'Customer name and phone number are required' });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Cart is empty' });
  }

  const settings = getSettingsMap();
  const exchangeRate = Number(settings.exchange_rate) || 4100;
  const taxRate = Number(settings.tax_rate) || 0;

  try {
    db.exec('BEGIN');
    let subtotal = 0;
    const resolvedItems = [];

    for (const item of items) {
      const qty = Math.max(1, Math.floor(Number(item.qty) || 1));
      const prod = db.prepare('SELECT * FROM products WHERE id = ? AND is_active = 1').get(item.product_id);
      if (!prod) {
        throw new Error(`Product ID ${item.product_id} not found`);
      }
      if (prod.stock_qty < qty) {
        throw new Error(`Insufficient stock for ${prod.name_en} (only ${prod.stock_qty} left)`);
      }
      const lineTotal = Number((prod.price_usd * qty).toFixed(2));
      subtotal += lineTotal;
      resolvedItems.push({
        product_id: prod.id,
        sku: prod.sku,
        product_name: prod.name_en,
        variant: item.variant || '',
        unit_price_usd: prod.price_usd,
        qty,
        line_total_usd: lineTotal,
      });
    }

    subtotal = Number(subtotal.toFixed(2));
    const taxUsd = Number(((subtotal * taxRate) / 100).toFixed(2));
    const totalUsd = Number((subtotal + taxUsd).toFixed(2));
    const totalKhr = Math.round(totalUsd * exchangeRate);
    const receiptNo = generateReceiptNo('ONLINE');

    const saleRes = db
      .prepare(
        `INSERT INTO sales (
          receipt_no, channel, customer_name, customer_phone, customer_address,
          subtotal_usd, discount_usd, tax_usd, total_usd, total_khr, exchange_rate,
          payment_method, amount_tendered_usd, change_usd, status, cashier_name, notes
        ) VALUES (?, 'ONLINE', ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, 0, 'PENDING', 'Online Store', ?)`
      )
      .run(
        receiptNo,
        customer_name.trim(),
        customer_phone.trim(),
        (customer_address || '').trim(),
        subtotal,
        taxUsd,
        totalUsd,
        totalKhr,
        exchangeRate,
        payment_method,
        totalUsd,
        notes.trim()
      );

    const saleId = saleRes.lastInsertRowid;
    const insertItem = db.prepare(
      `INSERT INTO sale_items (sale_id, product_id, sku, product_name, variant, unit_price_usd, qty, line_total_usd)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const deductStock = db.prepare(
      `UPDATE products SET stock_qty = stock_qty - ?, updated_at = datetime('now') WHERE id = ?`
    );
    const logStock = db.prepare(
      `INSERT INTO stock_movements (product_id, change_qty, reason, reference_no) VALUES (?, ?, 'ONLINE_ORDER', ?)`
    );

    for (const line of resolvedItems) {
      insertItem.run(
        saleId,
        line.product_id,
        line.sku,
        line.product_name,
        line.variant,
        line.unit_price_usd,
        line.qty,
        line.line_total_usd
      );
      deductStock.run(line.qty, line.product_id);
      logStock.run(line.product_id, -line.qty, receiptNo);
    }

    db.exec('COMMIT');

    const sale = db.prepare('SELECT * FROM sales WHERE id = ?').get(saleId);
    res.status(201).json({ sale, items: resolvedItems });
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {}
    res.status(400).json({ error: err.message || 'Could not place order' });
  }
});

// ---------- PRODUCTS (POS + ADMIN) ----------
app.get('/api/products', (req, res) => {
  const { category, search, includeInactive } = req.query;
  let sql = `
    SELECT p.*, c.slug as category_slug, c.name_en as category_name_en, c.name_km as category_name_km
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    WHERE 1=1
  `;
  const params = [];

  if (includeInactive !== '1') {
    sql += ' AND p.is_active = 1';
  }
  if (category && category !== 'all') {
    sql += ' AND c.slug = ?';
    params.push(category);
  }
  if (search && String(search).trim()) {
    const q = `%${String(search).trim()}%`;
    sql += ' AND (p.name_en LIKE ? OR p.name_km LIKE ? OR p.sku LIKE ? OR p.barcode LIKE ?)';
    params.push(q, q, q, q);
  }

  sql += ' ORDER BY p.id DESC';
  const rows = db.prepare(sql).all(...params).map(formatProduct);
  res.json({ products: rows });
});

app.post('/api/products', requireAuth(['ADMIN']), (req, res) => {
  const b = req.body || {};
  if (!b.name_en?.trim() || !b.sku?.trim()) {
    return res.status(400).json({ error: 'Product name and SKU are required' });
  }
  try {
    const variantsJson = JSON.stringify(Array.isArray(b.variants) ? b.variants : []);
    const imagesList = Array.isArray(b.images)
      ? b.images.map((u) => String(u).trim()).filter(Boolean)
      : b.image_url?.trim()
      ? [b.image_url.trim()]
      : [];
    const primaryImage = imagesList[0] || (b.image_url || '').trim();
    const imagesJson = JSON.stringify(imagesList.length ? imagesList : primaryImage ? [primaryImage] : []);

    const result = db
      .prepare(
        `INSERT INTO products (
          sku, barcode, name_en, name_km, category_id, description_en, description_km,
          price_usd, cost_usd, stock_qty, low_stock_threshold, variants_json, image_url, images_json, featured, is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        b.sku.trim().toUpperCase(),
        b.barcode?.trim() || null,
        b.name_en.trim(),
        (b.name_km || '').trim(),
        b.category_id ? Number(b.category_id) : null,
        (b.description_en || '').trim(),
        (b.description_km || '').trim(),
        Number(b.price_usd) || 0,
        Number(b.cost_usd) || 0,
        Math.max(0, Math.floor(Number(b.stock_qty) || 0)),
        Math.max(0, Math.floor(Number(b.low_stock_threshold) || 5)),
        variantsJson,
        primaryImage,
        imagesJson,
        b.featured ? 1 : 0,
        b.is_active === false ? 0 : 1
      );

    const created = db
      .prepare(
        `SELECT p.*, c.slug as category_slug, c.name_en as category_name_en, c.name_km as category_name_km
         FROM products p LEFT JOIN categories c ON c.id = p.category_id WHERE p.id = ?`
      )
      .get(result.lastInsertRowid);

    if (created.stock_qty > 0) {
      db.prepare(
        `INSERT INTO stock_movements (product_id, change_qty, reason, reference_no) VALUES (?, ?, 'INITIAL_STOCK', ?)`
      ).run(created.id, created.stock_qty, created.sku);
    }

    res.status(201).json({ product: formatProduct(created) });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Failed to create product' });
  }
});

app.put('/api/products/:id', requireAuth(['ADMIN']), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Product not found' });

  const b = req.body || {};
  try {
    const variantsJson =
      b.variants !== undefined ? JSON.stringify(Array.isArray(b.variants) ? b.variants : []) : existing.variants_json;
    const newStock = b.stock_qty !== undefined ? Math.max(0, Math.floor(Number(b.stock_qty))) : existing.stock_qty;
    const diff = newStock - existing.stock_qty;

    let nextImagesJson = existing.images_json || '[]';
    let nextPrimaryImage = existing.image_url || '';
    if (Array.isArray(b.images)) {
      const cleaned = b.images.map((u) => String(u).trim()).filter(Boolean);
      nextImagesJson = JSON.stringify(cleaned);
      nextPrimaryImage = cleaned[0] || '';
    } else if (b.image_url !== undefined) {
      nextPrimaryImage = b.image_url.trim();
      nextImagesJson = JSON.stringify(nextPrimaryImage ? [nextPrimaryImage] : []);
    }

    db.prepare(
      `UPDATE products SET
        sku = ?, barcode = ?, name_en = ?, name_km = ?, category_id = ?,
        description_en = ?, description_km = ?, price_usd = ?, cost_usd = ?,
        stock_qty = ?, low_stock_threshold = ?, variants_json = ?,
        image_url = ?, images_json = ?, featured = ?, is_active = ?, updated_at = datetime('now')
      WHERE id = ?`
    ).run(
      b.sku !== undefined ? b.sku.trim().toUpperCase() : existing.sku,
      b.barcode !== undefined ? b.barcode.trim() || null : existing.barcode,
      b.name_en !== undefined ? b.name_en.trim() : existing.name_en,
      b.name_km !== undefined ? b.name_km.trim() : existing.name_km,
      b.category_id !== undefined ? (b.category_id ? Number(b.category_id) : null) : existing.category_id,
      b.description_en !== undefined ? b.description_en.trim() : existing.description_en,
      b.description_km !== undefined ? b.description_km.trim() : existing.description_km,
      b.price_usd !== undefined ? Number(b.price_usd) : existing.price_usd,
      b.cost_usd !== undefined ? Number(b.cost_usd) : existing.cost_usd,
      newStock,
      b.low_stock_threshold !== undefined ? Math.max(0, Math.floor(Number(b.low_stock_threshold))) : existing.low_stock_threshold,
      variantsJson,
      nextPrimaryImage,
      nextImagesJson,
      b.featured !== undefined ? (b.featured ? 1 : 0) : existing.featured,
      b.is_active !== undefined ? (b.is_active ? 1 : 0) : existing.is_active,
      id
    );

    if (diff !== 0) {
      db.prepare(
        `INSERT INTO stock_movements (product_id, change_qty, reason, reference_no) VALUES (?, ?, 'MANUAL_ADJUST', ?)`
      ).run(id, diff, existing.sku);
    }

    const updated = db
      .prepare(
        `SELECT p.*, c.slug as category_slug, c.name_en as category_name_en, c.name_km as category_name_km
         FROM products p LEFT JOIN categories c ON c.id = p.category_id WHERE p.id = ?`
      )
      .get(id);
    res.json({ product: formatProduct(updated) });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Failed to update product' });
  }
});

app.post('/api/products/:id/restock', requireAuth(['ADMIN']), (req, res) => {
  const id = Number(req.params.id);
  const qty = Math.floor(Number(req.body?.qty) || 0);
  const reason = (req.body?.reason || 'RESTOCK').trim();
  if (qty === 0) return res.status(400).json({ error: 'Quantity cannot be zero' });

  const prod = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!prod) return res.status(404).json({ error: 'Product not found' });

  const nextQty = Math.max(0, prod.stock_qty + qty);
  db.prepare(`UPDATE products SET stock_qty = ?, updated_at = datetime('now') WHERE id = ?`).run(nextQty, id);
  db.prepare(
    `INSERT INTO stock_movements (product_id, change_qty, reason, reference_no) VALUES (?, ?, ?, ?)`
  ).run(id, qty, reason, prod.sku);

  const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  res.json({ product: formatProduct(updated) });
});

app.delete('/api/products/:id', requireAuth(['ADMIN']), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Product not found' });
  db.prepare('DELETE FROM products WHERE id = ?').run(id);
  res.json({ ok: true });
});

// Base64 Image Upload for Admin Product Editor
app.post('/api/upload', requireAuth(['ADMIN']), (req, res) => {
  const { dataUrl, filename = 'upload.jpg' } = req.body || {};
  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    return res.status(400).json({ error: 'Valid base64 image dataUrl is required' });
  }
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/);
  if (!match) {
    return res.status(400).json({ error: 'Unsupported image format (use PNG, JPG, or WEBP)' });
  }
  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const safeBase = crypto.randomBytes(8).toString('hex');
  const outName = `prod-${safeBase}.${ext}`;
  const outPath = path.join(UPLOADS_DIR, outName);
  fs.writeFileSync(outPath, Buffer.from(match[2], 'base64'));
  res.json({ url: `/uploads/${outName}`, filename });
});

// ---------- CATEGORIES ----------
app.get('/api/categories', (_req, res) => {
  const categories = db
    .prepare(
      `SELECT c.*, COUNT(p.id) as product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id AND p.is_active = 1
       GROUP BY c.id
       ORDER BY c.sort_order ASC, c.id ASC`
    )
    .all();
  res.json({ categories });
});

app.post('/api/categories', requireAuth(['ADMIN']), (req, res) => {
  const { name_en, name_km = '', slug, icon = 'sparkles' } = req.body || {};
  if (!name_en?.trim()) return res.status(400).json({ error: 'Category name is required' });
  const finalSlug = (slug || name_en)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  try {
    const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM categories').get().m;
    const result = db
      .prepare('INSERT INTO categories (slug, name_en, name_km, icon, sort_order) VALUES (?, ?, ?, ?, ?)')
      .run(finalSlug, name_en.trim(), name_km.trim(), icon, maxOrder + 1);
    const created = db.prepare('SELECT * FROM categories WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ category: created });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/categories/:id', requireAuth(['ADMIN']), (req, res) => {
  db.prepare('DELETE FROM categories WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// ---------- SALES & POS CHECKOUT ----------
app.post('/api/sales', requireAuth(['ADMIN', 'CASHIER']), (req, res) => {
  const {
    customer_name = 'Walk-in Customer',
    customer_phone = '',
    discount_usd = 0,
    discount_percent = 0,
    payment_method = 'CASH',
    amount_tendered_usd,
    notes = '',
    items = [],
  } = req.body || {};

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Order must contain at least one item' });
  }

  const settings = getSettingsMap();
  const exchangeRate = Number(settings.exchange_rate) || 4100;
  const taxRate = Number(settings.tax_rate) || 0;

  try {
    db.exec('BEGIN');
    let subtotal = 0;
    const resolvedItems = [];

    for (const item of items) {
      const qty = Math.max(1, Math.floor(Number(item.qty) || 1));
      const prod = db.prepare('SELECT * FROM products WHERE id = ?').get(item.product_id);
      if (!prod) throw new Error(`Product ID ${item.product_id} not found`);
      if (prod.stock_qty < qty) {
        throw new Error(`Not enough stock for ${prod.name_en} (${prod.stock_qty} available)`);
      }
      const unitPrice = item.unit_price_usd !== undefined ? Number(item.unit_price_usd) : prod.price_usd;
      const lineTotal = Number((unitPrice * qty).toFixed(2));
      subtotal += lineTotal;
      resolvedItems.push({
        product_id: prod.id,
        sku: prod.sku,
        product_name: prod.name_en,
        variant: item.variant || '',
        unit_price_usd: unitPrice,
        qty,
        line_total_usd: lineTotal,
      });
    }

    subtotal = Number(subtotal.toFixed(2));
    let discountAmount = Number(discount_usd) || 0;
    if (Number(discount_percent) > 0) {
      discountAmount = Number(((subtotal * Number(discount_percent)) / 100).toFixed(2));
    }
    discountAmount = Math.min(subtotal, Math.max(0, discountAmount));

    const taxable = Math.max(0, subtotal - discountAmount);
    const taxUsd = Number(((taxable * taxRate) / 100).toFixed(2));
    const totalUsd = Number((taxable + taxUsd).toFixed(2));
    const totalKhr = Math.round(totalUsd * exchangeRate);
    const tendered =
      payment_method === 'CASH' && amount_tendered_usd !== undefined
        ? Number(amount_tendered_usd)
        : totalUsd;
    const changeUsd = Math.max(0, Number((tendered - totalUsd).toFixed(2)));
    const receiptNo = generateReceiptNo('POS');

    const saleRes = db
      .prepare(
        `INSERT INTO sales (
          receipt_no, channel, customer_name, customer_phone, customer_address,
          subtotal_usd, discount_usd, tax_usd, total_usd, total_khr, exchange_rate,
          payment_method, amount_tendered_usd, change_usd, status, cashier_name, notes
        ) VALUES (?, 'POS', ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'COMPLETED', ?, ?)`
      )
      .run(
        receiptNo,
        customer_name.trim() || 'Walk-in Customer',
        customer_phone.trim(),
        subtotal,
        discountAmount,
        taxUsd,
        totalUsd,
        totalKhr,
        exchangeRate,
        payment_method,
        tendered,
        changeUsd,
        req.user.full_name || req.user.username,
        notes.trim()
      );

    const saleId = saleRes.lastInsertRowid;
    const insertItem = db.prepare(
      `INSERT INTO sale_items (sale_id, product_id, sku, product_name, variant, unit_price_usd, qty, line_total_usd)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const deductStock = db.prepare(
      `UPDATE products SET stock_qty = stock_qty - ?, updated_at = datetime('now') WHERE id = ?`
    );
    const logStock = db.prepare(
      `INSERT INTO stock_movements (product_id, change_qty, reason, reference_no) VALUES (?, ?, 'POS_SALE', ?)`
    );

    for (const line of resolvedItems) {
      insertItem.run(
        saleId,
        line.product_id,
        line.sku,
        line.product_name,
        line.variant,
        line.unit_price_usd,
        line.qty,
        line.line_total_usd
      );
      deductStock.run(line.qty, line.product_id);
      logStock.run(line.product_id, -line.qty, receiptNo);
    }

    db.exec('COMMIT');

    const sale = db.prepare('SELECT * FROM sales WHERE id = ?').get(saleId);
    res.status(201).json({ sale, items: resolvedItems });
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {}
    res.status(400).json({ error: err.message || 'POS checkout failed' });
  }
});

app.get('/api/sales', requireAuth(['ADMIN', 'CASHIER']), (req, res) => {
  const { channel, status, search, limit = 100 } = req.query;
  let sql = 'SELECT * FROM sales WHERE 1=1';
  const params = [];

  if (channel && channel !== 'ALL') {
    sql += ' AND channel = ?';
    params.push(channel);
  }
  if (status && status !== 'ALL') {
    sql += ' AND status = ?';
    params.push(status);
  }
  if (search && String(search).trim()) {
    const q = `%${String(search).trim()}%`;
    sql += ' AND (receipt_no LIKE ? OR customer_name LIKE ? OR customer_phone LIKE ?)';
    params.push(q, q, q);
  }

  sql += ' ORDER BY id DESC LIMIT ?';
  params.push(Math.min(500, Math.max(1, Number(limit) || 100)));

  const sales = db.prepare(sql).all(...params);
  const getItems = db.prepare('SELECT * FROM sale_items WHERE sale_id = ?');
  const enriched = sales.map((s) => ({ ...s, items: getItems.all(s.id) }));
  res.json({ sales: enriched });
});

app.patch('/api/sales/:id/status', requireAuth(['ADMIN', 'CASHIER']), (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body || {};
  const allowed = ['PENDING', 'CONFIRMED', 'SHIPPED', 'COMPLETED', 'CANCELLED'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  const existing = db.prepare('SELECT * FROM sales WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Sale not found' });

  try {
    db.exec('BEGIN');
    // If transitioning to CANCELLED from a non-cancelled state, restore inventory
    if (status === 'CANCELLED' && existing.status !== 'CANCELLED') {
      const items = db.prepare('SELECT * FROM sale_items WHERE sale_id = ?').all(id);
      const restore = db.prepare(
        `UPDATE products SET stock_qty = stock_qty + ?, updated_at = datetime('now') WHERE id = ?`
      );
      const log = db.prepare(
        `INSERT INTO stock_movements (product_id, change_qty, reason, reference_no) VALUES (?, ?, 'SALE_CANCELLED', ?)`
      );
      for (const item of items) {
        if (item.product_id) {
          restore.run(item.qty, item.product_id);
          log.run(item.product_id, item.qty, existing.receipt_no);
        }
      }
    }
    db.prepare('UPDATE sales SET status = ? WHERE id = ?').run(status, id);
    db.exec('COMMIT');

    const updated = db.prepare('SELECT * FROM sales WHERE id = ?').get(id);
    const items = db.prepare('SELECT * FROM sale_items WHERE sale_id = ?').all(id);
    res.json({ sale: { ...updated, items } });
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {}
    res.status(400).json({ error: err.message });
  }
});

// ---------- ANALYTICS ----------
app.get('/api/analytics/summary', requireAuth(['ADMIN', 'CASHIER']), (_req, res) => {
  const todayStats = db
    .prepare(
      `SELECT COUNT(*) as orders, COALESCE(SUM(total_usd), 0) as revenue_usd
       FROM sales
       WHERE status != 'CANCELLED' AND date(created_at) = date('now')`
    )
    .get();

  const totalStats = db
    .prepare(
      `SELECT COUNT(*) as orders, COALESCE(SUM(total_usd), 0) as revenue_usd
       FROM sales
       WHERE status != 'CANCELLED'`
    )
    .get();

  const pendingOnline = db
    .prepare(`SELECT COUNT(*) as c FROM sales WHERE channel = 'ONLINE' AND status IN ('PENDING', 'CONFIRMED')`)
    .get().c;

  const inventoryStats = db
    .prepare(
      `SELECT
        COUNT(*) as total_products,
        COALESCE(SUM(stock_qty), 0) as total_units,
        COALESCE(SUM(stock_qty * cost_usd), 0) as inventory_cost_usd,
        COALESCE(SUM(stock_qty * price_usd), 0) as inventory_retail_usd
       FROM products WHERE is_active = 1`
    )
    .get();

  const lowStockProducts = db
    .prepare(
      `SELECT id, sku, name_en, name_km, stock_qty, low_stock_threshold, price_usd, image_url
       FROM products
       WHERE is_active = 1 AND stock_qty <= low_stock_threshold
       ORDER BY stock_qty ASC LIMIT 12`
    )
    .all();

  const channelBreakdown = db
    .prepare(
      `SELECT channel, COUNT(*) as orders, COALESCE(SUM(total_usd), 0) as revenue_usd
       FROM sales WHERE status != 'CANCELLED'
       GROUP BY channel`
    )
    .all();

  const paymentBreakdown = db
    .prepare(
      `SELECT payment_method, COUNT(*) as orders, COALESCE(SUM(total_usd), 0) as revenue_usd
       FROM sales WHERE status != 'CANCELLED'
       GROUP BY payment_method`
    )
    .all();

  const dailySales = db
    .prepare(
      `SELECT date(created_at) as day, COUNT(*) as orders, COALESCE(SUM(total_usd), 0) as revenue_usd
       FROM sales
       WHERE status != 'CANCELLED' AND created_at >= datetime('now', '-6 days')
       GROUP BY date(created_at)
       ORDER BY day ASC`
    )
    .all();

  const topProducts = db
    .prepare(
      `SELECT si.sku, si.product_name, SUM(si.qty) as units_sold, SUM(si.line_total_usd) as revenue_usd
       FROM sale_items si
       JOIN sales s ON s.id = si.sale_id
       WHERE s.status != 'CANCELLED'
       GROUP BY si.sku, si.product_name
       ORDER BY revenue_usd DESC
       LIMIT 8`
    )
    .all();

  const recentMovements = db
    .prepare(
      `SELECT sm.*, p.sku, p.name_en
       FROM stock_movements sm
       JOIN products p ON p.id = sm.product_id
       ORDER BY sm.id DESC LIMIT 15`
    )
    .all();

  res.json({
    today: todayStats,
    overall: totalStats,
    pendingOnline,
    inventory: inventoryStats,
    lowStockProducts,
    channelBreakdown,
    paymentBreakdown,
    dailySales,
    topProducts,
    recentMovements,
  });
});

// ---------- SETTINGS ----------
app.get('/api/settings', (_req, res) => {
  res.json({ settings: getSettingsMap() });
});

app.put('/api/settings', requireAuth(['ADMIN']), (req, res) => {
  const updates = req.body || {};
  for (const [k, v] of Object.entries(updates)) {
    if (typeof k === 'string' && v !== undefined && v !== null) {
      setSetting(k, String(v));
    }
  }
  res.json({ settings: getSettingsMap() });
});

// ---------- FRONTEND SPA FALLBACK ----------
if (fs.existsSync(PUBLIC_DIR)) {
  app.use(express.static(PUBLIC_DIR));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    const indexPath = path.join(PUBLIC_DIR, 'index.html');
    if (fs.existsSync(indexPath)) {
      return res.sendFile(indexPath);
    }
    next();
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`3168 House Website + POS + Backend running at http://localhost:${PORT}`);
});
