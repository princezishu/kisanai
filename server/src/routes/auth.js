import express from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

router.post('/register', async (req, res) => {
  const { name, phone, email, password, role } = req.body;
  if (!name || !password || (!phone && !email)) return res.status(400).json({ error: 'name, password and phone/email required' });
  if (role && role !== 'farmer') return res.status(400).json({ error: 'Only farmer self-registration allowed' });
  const password_hash = await bcrypt.hash(password, 10);
  try {
    const { rows } = await query('INSERT INTO users(name, phone, email, password_hash, role) VALUES ($1,$2,$3,$4,$5) RETURNING id,name,email,phone,role', [name, phone || null, email || null, password_hash, 'farmer']);
    res.json(rows[0]);
  } catch (e) {
    res.status(400).json({ error: 'User already exists or invalid payload' });
  }
});

router.post('/login', async (req, res) => {
  const { identity, password } = req.body;
  const { rows } = await query('SELECT * FROM users WHERE email=$1 OR phone=$1', [identity]);
  const user = rows[0];
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  const ok = await bcrypt.compare(password || '', user.password_hash);
  if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
  const token = jwt.sign({ id: user.id, role: user.role, name: user.name }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: { id: user.id, role: user.role, name: user.name, email: user.email } });
});

router.get('/me', requireAuth, async (req, res) => {
  const { rows } = await query('SELECT id,name,email,phone,role FROM users WHERE id=$1', [req.user.id]);
  res.json(rows[0]);
});

export default router;
