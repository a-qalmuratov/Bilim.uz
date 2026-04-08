import { Router } from 'express';
import db from '../db.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(authenticateToken);
router.use(requireRole('teacher'));

// GET /api/teacher/profile — O'qituvchining shaxsiy ma'lumotlari
router.get('/profile', (req, res) => {
  try {
    const teacher = db.prepare('SELECT * FROM teachers WHERE id = ?').get(req.user.teacherId);
    if (!teacher) return res.status(404).json({ error: "Profil tabılmadı" });
    res.json(teacher);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/teacher/profile — TAHRIRLASH MUMKIN EMES (faqat bir marta kiritiladi)
router.put('/profile', (req, res) => {
  res.status(403).json({ error: "Profildi ózgertiw múmkin emes. Maǵlıwmatlar royxattan ótiwde bir mártebe kiritiledi." });
});

// GET /api/teacher/stats — Umumiy statistika
router.get('/stats', (req, res) => {
  try {
    const tid = req.user.teacherId;

    const totalLessons = db.prepare('SELECT COUNT(*) as count FROM lessons WHERE teacher_id = ?').get(tid).count;
    const analyzedLessons = db.prepare("SELECT COUNT(*) as count FROM lessons WHERE teacher_id = ? AND status = 'analyzed'").get(tid).count;

    const avgScore = db.prepare(`
      SELECT AVG(la.overall_teacher_score) as avg_score 
      FROM lesson_analysis la 
      JOIN lessons l ON la.lesson_id = l.id 
      WHERE l.teacher_id = ?
    `).get(tid);

    const bestLesson = db.prepare(`
      SELECT l.id, l.topic, l.class_name, l.lesson_date, la.overall_teacher_score 
      FROM lesson_analysis la JOIN lessons l ON la.lesson_id = l.id
      WHERE l.teacher_id = ? ORDER BY la.overall_teacher_score DESC LIMIT 1
    `).get(tid);

    const worstLesson = db.prepare(`
      SELECT l.id, l.topic, l.class_name, l.lesson_date, la.overall_teacher_score 
      FROM lesson_analysis la JOIN lessons l ON la.lesson_id = l.id
      WHERE l.teacher_id = ? ORDER BY la.overall_teacher_score ASC LIMIT 1
    `).get(tid);

    const recentLessons = db.prepare(`
      SELECT l.id, l.topic, l.class_name, l.lesson_date, l.status, la.overall_teacher_score
      FROM lessons l LEFT JOIN lesson_analysis la ON la.lesson_id = l.id
      WHERE l.teacher_id = ? ORDER BY l.created_at DESC LIMIT 5
    `).all(tid);

    const scoreTrend = db.prepare(`
      SELECT l.lesson_date, la.overall_teacher_score, l.class_name
      FROM lesson_analysis la JOIN lessons l ON la.lesson_id = l.id
      WHERE l.teacher_id = ? ORDER BY l.lesson_date ASC LIMIT 30
    `).all(tid);

    res.json({
      totalLessons,
      analyzedLessons,
      avgScore: avgScore.avg_score ? Math.round(avgScore.avg_score) : null,
      bestLesson,
      worstLesson,
      recentLessons,
      scoreTrend
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/teacher/lessons — Barcha sabaqlar
router.get('/lessons', (req, res) => {
  try {
    const lessons = db.prepare(`
      SELECT l.*, la.overall_teacher_score, la.recommendations,
        la.teacher_preparation_score, la.topic_coverage_score, 
        la.teaching_methodology_score, la.student_engagement_score,
        la.communication_score, la.time_management_score,
        la.teacher_analysis_text
      FROM lessons l 
      LEFT JOIN lesson_analysis la ON la.lesson_id = l.id
      WHERE l.teacher_id = ?
      ORDER BY l.created_at DESC
    `).all(req.user.teacherId);
    res.json(lessons);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/teacher/schedule — Sabaq jadvali (curriculum asosida)
router.get('/schedule', (req, res) => {
  try {
    const schedule = db.prepare(`
      SELECT * FROM curriculum 
      WHERE teacher_id = ? 
      ORDER BY planned_date ASC
    `).all(req.user.teacherId);
    res.json(schedule);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/teacher/recommendations — AI tavsiyalari
router.get('/recommendations', (req, res) => {
  try {
    const recs = db.prepare(`
      SELECT l.id as lesson_id, l.topic, l.class_name, l.lesson_date,
        la.overall_teacher_score, la.recommendations, la.teacher_analysis_text
      FROM lesson_analysis la
      JOIN lessons l ON la.lesson_id = l.id
      WHERE l.teacher_id = ? AND la.recommendations IS NOT NULL
      ORDER BY la.analyzed_at DESC
    `).all(req.user.teacherId);
    res.json(recs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ─── TEXTBOOKS (teacher uploads) ───
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Textbook upload storage
const tbDir = path.join(__dirname, '..', '..', 'public', 'textbooks');
if (!fs.existsSync(tbDir)) fs.mkdirSync(tbDir, { recursive: true });
const tbStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, tbDir),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + Math.round(Math.random() * 1E6) + path.extname(file.originalname))
});
const tbUpload = multer({
  storage: tbStorage,
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx'];
    if (allowed.includes(path.extname(file.originalname).toLowerCase())) cb(null, true);
    else cb(new Error('PDF, DOC, PPT, XLS formatları ruxsat etilgen'));
  }
});

// GET /api/teacher/textbooks — O'z darsliklar
router.get('/textbooks', (req, res) => {
  try {
    const data = db.prepare('SELECT * FROM textbooks WHERE uploaded_by = (SELECT id FROM users WHERE teacher_id = ?) ORDER BY created_at DESC').all(req.user.teacherId);
    res.json(data);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/teacher/textbooks — Darslik yuklash
router.post('/textbooks', tbUpload.single('file'), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Fayl tanlań' });
    const { title, subject, class_name } = req.body;
    if (!title) return res.status(400).json({ error: "Dárslik atın kirgiziń" });

    const userId = db.prepare('SELECT id FROM users WHERE teacher_id = ?').get(req.user.teacherId)?.id;
    const result = db.prepare(
      'INSERT INTO textbooks (title, subject, class_name, file_path, file_name, file_size, uploaded_by) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(title, subject || null, class_name || null, '/textbooks/' + req.file.filename, req.file.originalname, req.file.size, userId);
    res.status(201).json(db.prepare('SELECT * FROM textbooks WHERE id = ?').get(result.lastInsertRowid));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── LESSON PLANS (dars rejesi) ───

// Plan files upload dir
const planDir = path.join(__dirname, '..', '..', 'public', 'plans');
if (!fs.existsSync(planDir)) fs.mkdirSync(planDir, { recursive: true });
const planStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, planDir),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + Math.round(Math.random() * 1E6) + path.extname(file.originalname))
});
const planUpload = multer({ storage: planStorage, limits: { fileSize: 50 * 1024 * 1024 } });

// GET /api/teacher/plans — O'z dars rejelari
router.get('/plans', (req, res) => {
  try {
    const plans = db.prepare(
      'SELECT * FROM teacher_plans WHERE teacher_id = ? ORDER BY plan_date DESC, start_time ASC'
    ).all(req.user.teacherId);
    res.json(plans);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/teacher/plans — Yangi dars rejasi (qo'lda kiritish)
router.post('/plans', (req, res) => {
  try {
    const { class_name, plan_date, start_time, end_time, topic, days_of_week, notes } = req.body;
    if (!class_name || !plan_date || !topic) return res.status(400).json({ error: "Sinf, sáne hám tema kerek" });

    const result = db.prepare(`
      INSERT INTO teacher_plans (teacher_id, class_name, plan_date, start_time, end_time, topic, days_of_week, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(req.user.teacherId, class_name, plan_date, start_time || null, end_time || null, topic, days_of_week || null, notes || null);

    res.status(201).json(db.prepare('SELECT * FROM teacher_plans WHERE id = ?').get(result.lastInsertRowid));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE /api/teacher/plans/:id
router.delete('/plans/:id', (req, res) => {
  try {
    const plan = db.prepare('SELECT * FROM teacher_plans WHERE id = ? AND teacher_id = ?').get(req.params.id, req.user.teacherId);
    if (!plan) return res.status(404).json({ error: "Reja tabılmadı" });
    db.prepare('DELETE FROM teacher_plans WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/teacher/plans/upload — Dars rejasi faylini yuklash
router.post('/plans/upload', planUpload.single('file'), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "Fayl tanlań" });
    const { title, class_name } = req.body;

    const result = db.prepare(`
      INSERT INTO teacher_plans (teacher_id, class_name, plan_date, topic, file_path, file_name, is_file)
      VALUES (?, ?, date('now'), ?, ?, ?, 1)
    `).run(req.user.teacherId, class_name || 'Ümumiy', title || req.file.originalname, '/plans/' + req.file.filename, req.file.originalname);

    res.status(201).json(db.prepare('SELECT * FROM teacher_plans WHERE id = ?').get(result.lastInsertRowid));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

export default router;
