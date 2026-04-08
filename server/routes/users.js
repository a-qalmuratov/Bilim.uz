import { Router } from 'express';
import bcrypt from 'bcryptjs';
import db from '../db.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(authenticateToken);
router.use(requireRole('developer'));

// GET /api/users — all users
router.get('/', (req, res) => {
  try {
    const users = db.prepare('SELECT id, username, role, full_name, created_at FROM users ORDER BY role, username').all();
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/users — create user
router.post('/', (req, res) => {
  try {
    const { username, password, role, full_name } = req.body;
    if (!username || !password || !role || !full_name) {
      return res.status(400).json({ error: 'Barlıq maydan\'lardı tolıq tolıq tolın\'' });
    }
    if (!['admin', 'developer'].includes(role)) {
      return res.status(400).json({ error: 'Rol admin yamasa developer bolıwı kerek' });
    }

    const hash = bcrypt.hashSync(password, 10);
    const result = db.prepare(
      'INSERT INTO users (username, password_hash, role, full_name) VALUES (?, ?, ?, ?)'
    ).run(username, hash, role, full_name);

    res.status(201).json({
      id: result.lastInsertRowid,
      username, role, full_name
    });
  } catch (error) {
    if (error.message.includes('UNIQUE')) {
      return res.status(409).json({ error: 'Bul login allaqashan bar' });
    }
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/users/:id/password — change password
router.put('/:id/password', (req, res) => {
  try {
    const { password } = req.body;
    if (!password || password.length < 4) {
      return res.status(400).json({ error: 'Parol kem degen\'de 4 simvol bolıwı kerek' });
    }
    const hash = bcrypt.hashSync(password, 10);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, req.params.id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/users/:id
router.delete('/:id', (req, res) => {
  try {
    if (Number(req.params.id) === req.user.id) {
      return res.status(400).json({ error: 'O\'zin\'izdi o\'shire almaysız' });
    }
    db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
