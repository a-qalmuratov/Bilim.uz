import { Router } from 'express';
import db from '../db.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(authenticateToken);
router.use(requireRole('admin', 'developer'));

// GET /api/students — all students, optionally filter by class
router.get('/', (req, res) => {
  try {
    const { class_name } = req.query;
    let students;
    if (class_name) {
      students = db.prepare('SELECT * FROM students WHERE class_name = ? ORDER BY full_name').all(class_name);
    } else {
      students = db.prepare('SELECT * FROM students ORDER BY class_name, full_name').all();
    }
    res.json(students);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/students/classes — unique class names
router.get('/classes', (req, res) => {
  try {
    const classes = db.prepare('SELECT DISTINCT class_name FROM students ORDER BY class_name').all();
    res.json(classes.map(c => c.class_name));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/students/:id
router.get('/:id', (req, res) => {
  try {
    const student = db.prepare('SELECT * FROM students WHERE id = ?').get(req.params.id);
    if (!student) return res.status(404).json({ error: 'O\'qıwshı tabılmadı' });
    res.json(student);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/students — create
router.post('/', requireRole('developer'), (req, res) => {
  try {
    const { full_name, class_name, seat_number } = req.body;
    if (!full_name || !class_name) {
      return res.status(400).json({ error: 'Atı ha\'m klasın kirgizin\'' });
    }

    const result = db.prepare(
      'INSERT INTO students (full_name, class_name, seat_number) VALUES (?, ?, ?)'
    ).run(full_name, class_name, seat_number || null);

    const student = db.prepare('SELECT * FROM students WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(student);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/students/:id
router.put('/:id', requireRole('developer'), (req, res) => {
  try {
    const { full_name, class_name, seat_number } = req.body;
    db.prepare(
      'UPDATE students SET full_name = ?, class_name = ?, seat_number = ? WHERE id = ?'
    ).run(full_name, class_name, seat_number, req.params.id);

    const student = db.prepare('SELECT * FROM students WHERE id = ?').get(req.params.id);
    res.json(student);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/students/:id
router.delete('/:id', requireRole('developer'), (req, res) => {
  try {
    db.prepare('DELETE FROM student_analysis WHERE student_id = ?').run(req.params.id);
    db.prepare('DELETE FROM students WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
