import { Router } from 'express';
import db from '../db.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(authenticateToken);
router.use(requireRole('admin', 'developer'));

// GET /api/teachers — all teachers
router.get('/', (req, res) => {
  try {
    const teachers = db.prepare('SELECT * FROM teachers ORDER BY full_name').all();
    res.json(teachers);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/teachers/:id
router.get('/:id', (req, res) => {
  try {
    const teacher = db.prepare('SELECT * FROM teachers WHERE id = ?').get(req.params.id);
    if (!teacher) return res.status(404).json({ error: "Oqıtıwshı tabılmadı" });
    res.json(teacher);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/teachers — create
router.post('/', requireRole('developer'), (req, res) => {
  try {
    const { full_name, subject, phone, email, qualification, experience_years, classes_taught, birth_date, hire_date, notes } = req.body;
    if (!full_name) return res.status(400).json({ error: "Tolıq atın kirgiziń" });

    const result = db.prepare(`
      INSERT INTO teachers (full_name, subject, phone, email, qualification, experience_years, classes_taught, birth_date, hire_date, notes) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(full_name, subject || 'Informatika', phone, email, qualification, experience_years, classes_taught, birth_date, hire_date, notes);

    const teacher = db.prepare('SELECT * FROM teachers WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(teacher);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/teachers/:id — update
router.put('/:id', requireRole('developer'), (req, res) => {
  try {
    const { full_name, subject, phone, email, qualification, experience_years, classes_taught, birth_date, hire_date, notes } = req.body;
    db.prepare(`
      UPDATE teachers SET full_name=?, subject=?, phone=?, email=?, qualification=?, experience_years=?, classes_taught=?, birth_date=?, hire_date=?, notes=? WHERE id=?
    `).run(full_name, subject, phone, email, qualification, experience_years, classes_taught, birth_date, hire_date, notes, req.params.id);

    const teacher = db.prepare('SELECT * FROM teachers WHERE id = ?').get(req.params.id);
    res.json(teacher);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/teachers/:id
router.delete('/:id', requireRole('developer'), (req, res) => {
  try {
    const tid = req.params.id;
    // Bog'liq ma'lumotlarni tozalash
    db.prepare('DELETE FROM teacher_invites WHERE teacher_id = ?').run(tid);
    db.prepare('DELETE FROM teacher_plans WHERE teacher_id = ?').run(tid);
    db.prepare('DELETE FROM users WHERE teacher_id = ?').run(tid);
    // Sabaq tahlillarini tozalash
    const lessons = db.prepare('SELECT id FROM lessons WHERE teacher_id = ?').all(tid);
    for (const l of lessons) {
      db.prepare('DELETE FROM student_analysis WHERE lesson_id = ?').run(l.id);
      db.prepare('DELETE FROM lesson_analysis WHERE lesson_id = ?').run(l.id);
    }
    db.prepare('DELETE FROM lessons WHERE teacher_id = ?').run(tid);
    db.prepare('DELETE FROM teachers WHERE id = ?').run(tid);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
