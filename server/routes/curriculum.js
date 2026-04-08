import { Router } from 'express';
import db from '../db.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(authenticateToken);

// GET /api/curriculum — with filters
router.get('/', (req, res) => {
  try {
    const { teacher_id, class_name, academic_year, quarter } = req.query;
    let query = `
      SELECT c.*, t.full_name as teacher_name 
      FROM curriculum c 
      LEFT JOIN teachers t ON c.teacher_id = t.id
    `;
    const conditions = [];
    const params = [];

    if (teacher_id) { conditions.push('c.teacher_id = ?'); params.push(teacher_id); }
    if (class_name) { conditions.push('c.class_name = ?'); params.push(class_name); }
    if (academic_year) { conditions.push('c.academic_year = ?'); params.push(academic_year); }
    if (quarter) { conditions.push('c.quarter = ?'); params.push(quarter); }

    if (conditions.length > 0) query += ' WHERE ' + conditions.join(' AND ');
    query += ' ORDER BY c.lesson_number ASC';

    const items = db.prepare(query).all(...params);
    res.json(items);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/curriculum/years — available academic years
router.get('/years', (req, res) => {
  try {
    const years = db.prepare('SELECT DISTINCT academic_year FROM curriculum ORDER BY academic_year DESC').all();
    res.json(years.map(y => y.academic_year));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/curriculum — add single curriculum entry
router.post('/', requireRole('developer'), (req, res) => {
  try {
    const { teacher_id, class_name, academic_year, lesson_number, planned_date, topic, subtopics, learning_objectives, homework, hours, quarter, notes } = req.body;

    if (!teacher_id || !class_name || !academic_year || !lesson_number || !topic) {
      return res.status(400).json({ error: 'Kerekli mag\'lıwmatlardı tolıq kirgizin\'' });
    }

    const result = db.prepare(`
      INSERT INTO curriculum (teacher_id, class_name, academic_year, lesson_number, planned_date, topic, subtopics, learning_objectives, homework, hours, quarter, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(teacher_id, class_name, academic_year, lesson_number, planned_date, topic, subtopics, learning_objectives, homework, hours || 1, quarter, notes);

    const item = db.prepare('SELECT * FROM curriculum WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(item);
  } catch (error) {
    if (error.message.includes('UNIQUE')) {
      return res.status(409).json({ error: 'Bul sabaq nomeri allaqashan bar' });
    }
    res.status(500).json({ error: error.message });
  }
});

// POST /api/curriculum/bulk — bulk import from JSON array
router.post('/bulk', requireRole('developer'), (req, res) => {
  try {
    const { items } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Mag\'lıwmatlar massivi kerek' });
    }

    const insert = db.prepare(`
      INSERT OR REPLACE INTO curriculum (teacher_id, class_name, academic_year, lesson_number, planned_date, topic, subtopics, learning_objectives, homework, hours, quarter, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertMany = db.transaction((items) => {
      let count = 0;
      for (const item of items) {
        insert.run(
          item.teacher_id, item.class_name, item.academic_year,
          item.lesson_number, item.planned_date, item.topic,
          item.subtopics, item.learning_objectives, item.homework,
          item.hours || 1, item.quarter, item.notes
        );
        count++;
      }
      return count;
    });

    const count = insertMany(items);
    res.status(201).json({ success: true, imported: count });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/curriculum/:id
router.put('/:id', requireRole('developer'), (req, res) => {
  try {
    const { teacher_id, class_name, academic_year, lesson_number, planned_date, topic, subtopics, learning_objectives, homework, hours, quarter, notes } = req.body;
    
    db.prepare(`
      UPDATE curriculum SET teacher_id=?, class_name=?, academic_year=?, lesson_number=?, planned_date=?, topic=?, subtopics=?, learning_objectives=?, homework=?, hours=?, quarter=?, notes=? WHERE id=?
    `).run(teacher_id, class_name, academic_year, lesson_number, planned_date, topic, subtopics, learning_objectives, homework, hours, quarter, notes, req.params.id);

    const item = db.prepare('SELECT * FROM curriculum WHERE id = ?').get(req.params.id);
    res.json(item);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/curriculum/:id
router.delete('/:id', requireRole('developer'), (req, res) => {
  try {
    db.prepare('DELETE FROM curriculum WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
