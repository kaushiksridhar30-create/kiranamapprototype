import { Router } from 'express';
import { getDb } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { broadcastEvent } from '../ws.js';

const router = Router();
router.use(requireAuth, requireRole('customer'));

router.get('/stores', (req, res) => {
  const db = getDb();
  const { neighborhood } = req.query;
  const stores = neighborhood
    ? db.prepare('SELECT * FROM stores WHERE is_active = 1 AND neighborhood = ? ORDER BY eta_min ASC').all(neighborhood)
    : db.prepare('SELECT * FROM stores WHERE is_active = 1 ORDER BY eta_min ASC').all();
  return res.json({ stores });
});

router.get('/stores/:storeId/products', (req, res) => {
  const db = getDb();
  const { category, q } = req.query;
  let sql = 'SELECT * FROM products WHERE store_id = ?';
  const params = [Number(req.params.storeId)];

  if (category && category !== 'All') {
    sql += ' AND category = ?';
    params.push(category);
  }
  if (q) {
    sql += ' AND LOWER(name) LIKE ?';
    params.push(`%${String(q).toLowerCase()}%`);
  }
  sql += ' ORDER BY in_stock DESC, id ASC';
  const products = db.prepare(sql).all(...params);
  return res.json({ products });
});

router.post('/orders', (req, res) => {
  const { storeId, items, deliveryAddress, deliverySlot, couponCode } = req.body;
  if (!storeId || !Array.isArray(items) || items.length === 0 || !deliveryAddress) {
    return res.status(400).json({ error: 'storeId, items, and deliveryAddress are required' });
  }

  const db = getDb();
  const store = db.prepare('SELECT * FROM stores WHERE id = ? AND is_active = 1').get(storeId);
  if (!store) {
    return res.status(404).json({ error: 'Store not found or offline' });
  }

  let subtotal = 0;
  const resolvedItems = [];
  for (const item of items) {
    const product = db
      .prepare('SELECT * FROM products WHERE id = ? AND store_id = ?')
      .get(item.productId, storeId);
    if (!product || !product.in_stock || product.stock < item.quantity) {
      return res.status(400).json({ error: `Product ${item.productId} unavailable or insufficient stock` });
    }
    subtotal += product.price * item.quantity;
    resolvedItems.push({ product, quantity: item.quantity });
  }

  const discount = couponCode === 'KIRANA20' ? Math.min(40, Math.round(subtotal * 0.2)) : 0;
  const deliveryFee = subtotal >= 299 ? 0 : 15;
  const total = Math.max(0, subtotal - discount + deliveryFee);
  const pickupOtp = String(Math.floor(1000 + Math.random() * 9000));
  const deliveryOtp = String(Math.floor(1000 + Math.random() * 9000));

  const orderRes = db
    .prepare(
      `INSERT INTO orders (customer_id, store_id, status, delivery_slot, delivery_address, subtotal, discount, delivery_fee, total, coupon_code, pickup_otp, delivery_otp)
       VALUES (?, ?, 'PLACED', ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user.id,
      storeId,
      deliverySlot || `${store.eta_min}-${store.eta_max} mins`,
      deliveryAddress,
      subtotal,
      discount,
      deliveryFee,
      total,
      couponCode || null,
      pickupOtp,
      deliveryOtp
    );

  const orderId = Number(orderRes.lastInsertRowid);
  const insertItem = db.prepare(
    'INSERT INTO order_items (order_id, product_id, product_name, pack_size, quantity, unit_price) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const decrementStock = db.prepare(
    'UPDATE products SET stock = stock - ?, in_stock = CASE WHEN stock - ? > 0 THEN 1 ELSE 0 END WHERE id = ?'
  );

  for (const { product, quantity } of resolvedItems) {
    insertItem.run(orderId, product.id, product.name, product.pack_size, quantity, product.price);
    decrementStock.run(quantity, quantity, product.id);
  }

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  const orderItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
  broadcastEvent('ORDER_CREATED', { order, items: orderItems });

  return res.status(201).json({ order: { ...order, items: orderItems } });
});

router.get('/orders', (req, res) => {
  const db = getDb();
  const orders = db
    .prepare(
      `SELECT o.*, s.name AS store_name, s.neighborhood AS store_neighborhood
       FROM orders o JOIN stores s ON o.store_id = s.id
       WHERE o.customer_id = ? ORDER BY o.id DESC`
    )
    .all(req.user.id);

  const enriched = orders.map((o) => ({
    ...o,
    items: db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(o.id),
  }));
  return res.json({ orders: enriched });
});

export default router;
