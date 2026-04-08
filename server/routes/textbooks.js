import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import db from '../db.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadDir = path.join(__dirname, '..', '..', 'public', 'textbooks');

// Ensure upload dir exists
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1E6) + path.extname(file.originalname);
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB max
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.epub'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Tek PDF, DOC, DOCX, PPT, PPTX, EPUB formatları ruxsat etilgen'));
    }
  }
});

const router = Router();
router.use(authenticateToken);

// GET /api/textbooks
router.get('/', (req, res) => {
  try {
    const { class_name, subject } = req.query;
    let query = `SELECT t.*, u.full_name as uploaded_by_name FROM textbooks t LEFT JOIN users u ON t.uploaded_by = u.id`;
    const conditions = [];
    const params = [];

    if (class_name) { conditions.push('t.class_name = ?'); params.push(class_name); }
    if (subject) { conditions.push('t.subject = ?'); params.push(subject); }

    if (conditions.length > 0) query += ' WHERE ' + conditions.join(' AND ');
    query += ' ORDER BY t.created_at DESC';

    res.json(db.prepare(query).all(...params));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/textbooks — upload
router.post('/', requireRole('developer'), upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Fayl tanlań' });
    }

    const { title, subject, class_name } = req.body;
    if (!title) {
      return res.status(400).json({ error: 'Dárslik atın kirgiziń' });
    }

    const result = db.prepare(`
      INSERT INTO textbooks (title, subject, class_name, file_path, file_name, file_size, uploaded_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      title,
      subject || null,
      class_name || null,
      '/textbooks/' + req.file.filename,
      req.file.originalname,
      req.file.size,
      req.user.id
    );

    const textbook = db.prepare('SELECT * FROM textbooks WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(textbook);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/textbooks/:id
router.delete('/:id', requireRole('developer'), (req, res) => {
  try {
    const textbook = db.prepare('SELECT * FROM textbooks WHERE id = ?').get(req.params.id);
    if (!textbook) return res.status(404).json({ error: 'Dárslik tabılmadı' });

    // Delete file
    const filePath = path.join(__dirname, '..', '..', 'public', textbook.file_path);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    db.prepare('DELETE FROM textbooks WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
