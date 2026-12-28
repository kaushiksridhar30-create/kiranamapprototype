import { Router } from 'express';
import { getDb } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { canTransition } from '../orderStateMachine.js';
import { broadcastEvent } from '../ws.js';

const router = Router();
router.use(requireAuth, requireRole('store'));

function getMerchantStore(db, userId) {
  return db.prepare('SELECT * FROM stores WHERE owner_user_id = ?').get(userId);
}

router.get('/profile', (req, res) => {
  const db = getDb();
  const store = getMerchantStore(db, req.user.id);
  if (!store) return res.status(404).json({ error: 'Store profile not found' });
  return res.json({ store });
});

router.patch('/profile', (req, res) => {
  const db = getDb();
  const store = getMerchantStore(db, req.user.id);
  if (!store) return res.status(404).json({ error: 'Store profile not found' });

  const { name, open_time, close_time, service_radius_km, is_active } = req.body;
  db.prepare(
    `UPDATE stores SET
      name = COALESCE(?, name),
      open_time = COALESCE(?, open_time),
      close_time = COALESCE(?, close_time),
      service_radius_km = COALESCE(?, service_radius_km),
      is_active = COALESCE(?, is_active)
     WHERE id = ?`
  ).run(
    name ?? null,
    open_time ?? null,
    close_time ?? null,
    service_radius_km ?? null,
    typeof is_active === 'boolean' ? (is_active ? 1 : 0) : is_active ?? null,
    store.id
  );
  const updated = db.prepare('SELECT * FROM stores WHERE id = ?').get(store.id);
  return res.json({ store: updated });
});

router.get('/products', (req, res) => {
  const db = getDb();
  const store = getMerchantStore(db, req.user.id);
  if (!store) return res.status(404).json({ error: 'Store not found' });
  const products = db.prepare('SELECT * FROM products WHERE store_id = ? ORDER BY id DESC').all(store.id);
  return res.json({ products });
});

router.post('/products', (req, res) => {
  const db = getDb();
  const store = getMerchantStore(db, req.user.id);
  if (!store) return res.status(404).json({ error: 'Store not found' });

  const { name, category, pack_size, mrp, price, stock, image_emoji } = req.body;
  if (!name || !category || !pack_size || mrp == null || price == null) {
    return res.status(400).json({ error: 'name, category, pack_size, mrp, and price are required' });
  }
  const stockVal = Number(stock ?? 20);
  const result = db
    .prepare(
      `INSERT INTO products (store_id, name, category, pack_size, mrp, price, stock, in_stock, image_emoji)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(store.id, name, category, pack_size, Number(mrp), Number(price), stockVal, stockVal > 0 ? 1 : 0, image_emoji || '🛒');

  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(result.lastInsertRowid));
  return res.status(201).json({ product });
});

router.patch('/products/:id', (req, res) => {
  const db = getDb();
  const store = getMerchantStore(db, req.user.id);
  if (!store) return res.status(404).json({ error: 'Store not found' });

  const product = db
    .prepare('SELECT * FROM products WHERE id = ? AND store_id = ?')
    .get(Number(req.params.id), store.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });

  const { price, mrp, stock, in_stock } = req.body;
  const nextStock = stock !== undefined ? Number(stock) : product.stock;
  const nextInStock =
    in_stock !== undefined ? (in_stock ? 1 : 0) : stock !== undefined ? (nextStock > 0 ? 1 : 0) : product.in_stock;

  db.prepare('UPDATE products SET price = ?, mrp = ?, stock = ?, in_stock = ? WHERE id = ?').run(
    price !== undefined ? Number(price) : product.price,
    mrp !== undefined ? Number(mrp) : product.mrp,
    nextStock,
    nextInStock,
    product.id
  );
  const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(product.id);
  return res.json({ product: updated });
});

router.get('/orders', (req, res) => {
  const db = getDb();
  const store = getMerchantStore(db, req.user.id);
  if (!store) return res.status(404).json({ error: 'Store not found' });

  const orders = db
    .prepare(
      `SELECT o.*, u.name AS customer_name, u.phone AS customer_phone
       FROM orders o JOIN users u ON o.customer_id = u.id
       WHERE o.store_id = ? ORDER BY o.id DESC`
    )
    .all(store.id);

  const enriched = orders.map((o) => ({
    ...o,
    items: db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(o.id),
  }));
  return res.json({ orders: enriched });
});

router.patch('/orders/:id/items/:itemId/pack', (req, res) => {
  const db = getDb();
  const store = getMerchantStore(db, req.user.id);
  if (!store) return res.status(404).json({ error: 'Store not found' });

  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND store_id = ?').get(Number(req.params.id), store.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });

  const packed = req.body.packed ? 1 : 0;
  db.prepare('UPDATE order_items SET packed = ? WHERE id = ? AND order_id = ?').run(
    packed,
    Number(req.params.itemId),
    order.id
  );
  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
  return res.json({ items });
});

router.patch('/orders/:id/status', (req, res) => {
  const db = getDb();
  const store = getMerchantStore(db, req.user.id);
  if (!store) return res.status(404).json({ error: 'Store not found' });

  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND store_id = ?').get(Number(req.params.id), store.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });

  const { status } = req.body;
  const check = canTransition(order.status, status, 'store');
  if (!check.ok) {
    return res.status(400).json({ error: check.reason });
  }

  db.prepare('UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(status, order.id);
  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id);
  broadcastEvent('ORDER_UPDATED', { order: updated });
  if (status === 'PACKED') {
    broadcastEvent('DELIVERY_JOB_AVAILABLE', { order: updated, store });
  }
  return res.json({ order: updated });
});

router.get('/summary', (req, res) => {
  const db = getDb();
  const store = getMerchantStore(db, req.user.id);
  if (!store) return res.status(404).json({ error: 'Store not found' });

  const stats = db
    .prepare(
      `SELECT
         COUNT(*) AS total_orders,
         COALESCE(SUM(CASE WHEN status != 'CANCELLED' THEN total ELSE 0 END), 0) AS gross_sales,
         COALESCE(SUM(CASE WHEN status = 'DELIVERED' THEN total - delivery_fee ELSE 0 END), 0) AS settled_amount
       FROM orders WHERE store_id = ?`
    )
    .get(store.id);
  return res.json({ summary: stats });
});

export default router;
