import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { getDb } from '../db.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = Router();

router.post('/login', (req, res) => {
  const { phone, password } = req.body;
  if (!phone || !password) {
    return res.status(400).json({ error: 'Phone and password are required' });
  }
  const db = getDb();
  const user = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const token = signToken(user);
  const { password_hash, ...safeUser } = user;
  return res.json({ token, user: safeUser });
});

router.post('/register', (req, res) => {
  const { name, phone, password, role, neighborhood, address } = req.body;
  if (!name || !phone || !password || !['customer', 'store', 'agent'].includes(role)) {
    return res.status(400).json({ error: 'Valid name, phone, password, and role are required' });
  }
  const db = getDb();
  const existing = db.prepare('SELECT id FROM users WHERE phone = ?').get(phone);
  if (existing) {
    return res.status(409).json({ error: 'Phone already registered' });
  }
  const hash = bcrypt.hashSync(password, 8);
  const result = db
    .prepare(
      'INSERT INTO users (name, phone, password_hash, role, neighborhood, address, onboarded) VALUES (?, ?, ?, ?, ?, ?, 0)'
    )
    .run(name, phone, hash, role, neighborhood || 'Indiranagar', address || '');

  const userId = Number(result.lastInsertRowid);
  if (role === 'store') {
    db.prepare(
      'INSERT INTO stores (owner_user_id, name, neighborhood, address, lat, lng) VALUES (?, ?, ?, ?, 12.9784, 77.6408)'
    ).run(userId, `${name}'s Kirana`, neighborhood || 'Indiranagar', address || 'Bengaluru');
  } else if (role === 'agent') {
    db.prepare('INSERT INTO agents (user_id, is_online) VALUES (?, 1)').run(userId);
  }

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  const { password_hash, ...safeUser } = user;
  return res.status(201).json({ token: signToken(user), user: safeUser });
});

// Dev-only rapid role switcher for local testing
router.post('/dev-switch', (req, res) => {
  const { role } = req.body;
  if (!['customer', 'store', 'agent'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role' });
  }
  const db = getDb();
  const user = db.prepare('SELECT * FROM users WHERE role = ? ORDER BY id ASC LIMIT 1').get(role);
  if (!user) {
    return res.status(404).json({ error: `No seeded user found for role ${role}` });
  }
  const { password_hash, ...safeUser } = user;
  return res.json({ token: signToken(user), user: safeUser });
});

router.get('/me', requireAuth, (req, res) => {
  const db = getDb();
  const user = db
    .prepare('SELECT id, name, phone, role, neighborhood, address, lat, lng, onboarded FROM users WHERE id = ?')
    .get(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  return res.json({ user });
});

router.post('/onboard', requireAuth, (req, res) => {
  const { neighborhood, address } = req.body;
  const db = getDb();
  db.prepare('UPDATE users SET neighborhood = COALESCE(?, neighborhood), address = COALESCE(?, address), onboarded = 1 WHERE id = ?')
    .run(neighborhood ?? null, address ?? null, req.user.id);
  const user = db
    .prepare('SELECT id, name, phone, role, neighborhood, address, lat, lng, onboarded FROM users WHERE id = ?')
    .get(req.user.id);
  return res.json({ user });
});

export default router;
