import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { body, validationResult } from 'express-validator';
import db from '../db/database.js';
import { authenticate, authorize, JWT_SECRET } from '../middleware/auth.js';

const router = express.Router();
const SALT_ROUNDS = 12;

// Register
router.post('/register', [
  body('name').trim().isLength({ min: 2, max: 50 }).withMessage('Name must be 2-50 characters'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/).withMessage('Password must contain uppercase, lowercase, and number'),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { name, email, password } = req.body;

  await db.read();
  const existing = db.data.users.find(u => u.email === email);
  if (existing) {
    return res.status(409).json({ error: 'Email already registered' });
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
  const user = {
    id: uuidv4(),
    name,
    email,
    password: hashedPassword,
    role: db.data.users.length === 0 ? 'admin' : 'user',
    isActive: true,
    createdAt: new Date().toISOString(),
    lastLogin: null,
    loginCount: 0
  };

  db.data.users.push(user);
  await db.write();

  const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });
  res.cookie('token', token, { httpOnly: true, secure: false, maxAge: 7 * 24 * 60 * 60 * 1000, sameSite: 'strict' });

  res.status(201).json({
    message: 'Account created successfully',
    user: { id: user.id, name: user.name, email: user.email, role: user.role }
  });
});

// Login
router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { email, password } = req.body;
  await db.read();

  // Track login attempts
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  db.data.loginAttempts = db.data.loginAttempts.filter(a => a.email === email && (now - a.time) < windowMs);
  const recentAttempts = db.data.loginAttempts.filter(a => a.email === email);

  if (recentAttempts.length >= 5) {
    return res.status(429).json({ error: 'Too many failed attempts. Try again in 15 minutes.' });
  }

  const user = db.data.users.find(u => u.email === email);
  if (!user || !await bcrypt.compare(password, user.password)) {
    db.data.loginAttempts.push({ email, time: now });
    await db.write();
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  if (!user.isActive) return res.status(403).json({ error: 'Account deactivated' });

  // Clear attempts on success
  db.data.loginAttempts = db.data.loginAttempts.filter(a => a.email !== email);
  user.lastLogin = new Date().toISOString();
  user.loginCount = (user.loginCount || 0) + 1;
  await db.write();

  const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });
  res.cookie('token', token, { httpOnly: true, secure: false, maxAge: 7 * 24 * 60 * 60 * 1000, sameSite: 'strict' });

  res.json({
    message: 'Login successful',
    user: { id: user.id, name: user.name, email: user.email, role: user.role }
  });
});

// Logout
router.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ message: 'Logged out successfully' });
});

// Get current user
router.get('/me', authenticate, async (req, res) => {
  await db.read();
  const user = db.data.users.find(u => u.id === req.user.id);
  res.json({
    id: user.id, name: user.name, email: user.email,
    role: user.role, createdAt: user.createdAt,
    lastLogin: user.lastLogin, loginCount: user.loginCount
  });
});

// Update profile
router.put('/profile', authenticate, [
  body('name').optional().trim().isLength({ min: 2, max: 50 }),
  body('currentPassword').optional(),
  body('newPassword').optional().isLength({ min: 8 })
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/).withMessage('Password must contain uppercase, lowercase, and number'),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  await db.read();
  const userIdx = db.data.users.findIndex(u => u.id === req.user.id);
  const user = db.data.users[userIdx];

  if (req.body.name) user.name = req.body.name;

  if (req.body.newPassword) {
    if (!req.body.currentPassword || !await bcrypt.compare(req.body.currentPassword, user.password)) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }
    user.password = await bcrypt.hash(req.body.newPassword, SALT_ROUNDS);
  }

  await db.write();
  res.json({ message: 'Profile updated', user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

// Admin: list all users
router.get('/users', authenticate, authorize('admin'), async (req, res) => {
  await db.read();
  const users = db.data.users.map(u => ({
    id: u.id, name: u.name, email: u.email,
    role: u.role, isActive: u.isActive,
    createdAt: u.createdAt, lastLogin: u.lastLogin, loginCount: u.loginCount
  }));
  res.json({ users, total: users.length });
});

// Admin: toggle user status
router.patch('/users/:id/toggle', authenticate, authorize('admin'), async (req, res) => {
  await db.read();
  const user = db.data.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  if (user.id === req.user.id) return res.status(400).json({ error: 'Cannot deactivate yourself' });

  user.isActive = !user.isActive;
  await db.write();
  res.json({ message: `User ${user.isActive ? 'activated' : 'deactivated'}`, isActive: user.isActive });
});

// Admin: change user role
router.patch('/users/:id/role', authenticate, authorize('admin'), async (req, res) => {
  const { role } = req.body;
  if (!['user', 'admin', 'moderator'].includes(role)) return res.status(400).json({ error: 'Invalid role' });

  await db.read();
  const user = db.data.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  user.role = role;
  await db.write();
  res.json({ message: 'Role updated', role });
});

// Protected dashboard data
router.get('/dashboard', authenticate, async (req, res) => {
  await db.read();
  const stats = {
    totalUsers: db.data.users.length,
    activeUsers: db.data.users.filter(u => u.isActive).length,
    adminUsers: db.data.users.filter(u => u.role === 'admin').length,
    recentLogins: db.data.users.filter(u => u.lastLogin).sort((a, b) => new Date(b.lastLogin) - new Date(a.lastLogin)).slice(0, 5)
      .map(u => ({ name: u.name, email: u.email, lastLogin: u.lastLogin }))
  };
  res.json(stats);
});

export default router;
