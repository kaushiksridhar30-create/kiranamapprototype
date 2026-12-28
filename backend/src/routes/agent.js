import { Router } from 'express';
import { getDb } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { canTransition } from '../orderStateMachine.js';
import { broadcastEvent } from '../ws.js';

const router = Router();
router.use(requireAuth, requireRole('agent'));

function getAgent(db, userId) {
  return db.prepare('SELECT * FROM agents WHERE user_id = ?').get(userId);
}

router.get('/profile', (req, res) => {
  const db = getDb();
  const agent = getAgent(db, req.user.id);
  if (!agent) return res.status(404).json({ error: 'Agent profile not found' });
  return res.json({ agent });
});

router.patch('/toggle', (req, res) => {
  const db = getDb();
  const agent = getAgent(db, req.user.id);
  if (!agent) return res.status(404).json({ error: 'Agent profile not found' });

  const isOnline = req.body.is_online ? 1 : 0;
  db.prepare('UPDATE agents SET is_online = ? WHERE id = ?').run(isOnline, agent.id);
  const updated = getAgent(db, req.user.id);
  return res.json({ agent: updated });
});

router.post('/location', (req, res) => {
  const db = getDb();
  const agent = getAgent(db, req.user.id);
  if (!agent) return res.status(404).json({ error: 'Agent profile not found' });

  const { lat, lng } = req.body;
  if (typeof lat !== 'number' || typeof lng !== 'number') {
    return res.status(400).json({ error: 'Numeric lat and lng are required' });
  }
  db.prepare('UPDATE agents SET lat = ?, lng = ? WHERE id = ?').run(lat, lng, agent.id);
  broadcastEvent('AGENT_LOCATION', { agentId: agent.id, lat, lng });
  return res.json({ ok: true, lat, lng });
});

router.get('/jobs/available', (req, res) => {
  const db = getDb();
  const jobs = db
    .prepare(
      `SELECT o.*, s.name AS store_name, s.address AS store_address, s.neighborhood AS store_neighborhood
       FROM orders o JOIN stores s ON o.store_id = s.id
       WHERE o.status = 'PACKED' AND o.agent_id IS NULL
       ORDER BY o.id ASC`
    )
    .all();
  return res.json({ jobs });
});

router.get('/jobs/active', (req, res) => {
  const db = getDb();
  const agent = getAgent(db, req.user.id);
  if (!agent) return res.status(404).json({ error: 'Agent not found' });

  const jobs = db
    .prepare(
      `SELECT o.*, s.name AS store_name, s.address AS store_address, u.name AS customer_name, u.phone AS customer_phone
       FROM orders o
       JOIN stores s ON o.store_id = s.id
       JOIN users u ON o.customer_id = u.id
       WHERE o.agent_id = ? AND o.status IN ('PACKED', 'OUT_FOR_DELIVERY')
       ORDER BY o.id DESC`
    )
    .all(agent.id);
  return res.json({ jobs });
});

router.post('/jobs/:orderId/accept', (req, res) => {
  const db = getDb();
  const agent = getAgent(db, req.user.id);
  if (!agent) return res.status(404).json({ error: 'Agent not found' });

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(req.params.orderId));
  if (!order || order.status !== 'PACKED' || order.agent_id !== null) {
    return res.status(409).json({ error: 'Job is no longer available' });
  }
  db.prepare('UPDATE orders SET agent_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(agent.id, order.id);
  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id);
  broadcastEvent('ORDER_UPDATED', { order: updated });
  return res.json({ order: updated });
});

router.post('/jobs/:orderId/pickup', (req, res) => {
  const db = getDb();
  const agent = getAgent(db, req.user.id);
  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND agent_id = ?').get(Number(req.params.orderId), agent?.id);
  if (!order) return res.status(404).json({ error: 'Assigned order not found' });

  if (req.body.otp !== order.pickup_otp) {
    return res.status(400).json({ error: 'Invalid pickup OTP' });
  }
  const check = canTransition(order.status, 'OUT_FOR_DELIVERY', 'agent');
  if (!check.ok) return res.status(400).json({ error: check.reason });

  db.prepare("UPDATE orders SET status = 'OUT_FOR_DELIVERY', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(order.id);
  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id);
  broadcastEvent('ORDER_UPDATED', { order: updated });
  return res.json({ order: updated });
});

router.post('/jobs/:orderId/deliver', (req, res) => {
  const db = getDb();
  const agent = getAgent(db, req.user.id);
  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND agent_id = ?').get(Number(req.params.orderId), agent?.id);
  if (!order) return res.status(404).json({ error: 'Assigned order not found' });

  if (req.body.otp !== order.delivery_otp) {
    return res.status(400).json({ error: 'Invalid delivery OTP' });
  }
  const check = canTransition(order.status, 'DELIVERED', 'agent');
  if (!check.ok) return res.status(400).json({ error: check.reason });

  db.prepare("UPDATE orders SET status = 'DELIVERED', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(order.id);
  db.prepare(
    'UPDATE agents SET total_earnings = total_earnings + ?, completed_trips = completed_trips + 1, incentives = incentives + 10 WHERE id = ?'
  ).run(order.agent_payout, agent.id);

  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id);
  broadcastEvent('ORDER_UPDATED', { order: updated });
  return res.json({ order: updated });
});

router.get('/earnings', (req, res) => {
  const db = getDb();
  const agent = getAgent(db, req.user.id);
  if (!agent) return res.status(404).json({ error: 'Agent not found' });

  const trips = db
    .prepare("SELECT id, delivery_address, agent_payout, updated_at FROM orders WHERE agent_id = ? AND status = 'DELIVERED' ORDER BY id DESC")
    .all(agent.id);

  return res.json({
    earnings: {
      total_earnings: agent.total_earnings,
      incentives: agent.incentives,
      completed_trips: agent.completed_trips,
      trips,
    },
  });
});

export default router;
