import { Router } from 'express';
import db from '../db.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { startRecording, stopRecording } from '../services/camera-service.js';

const router = Router();
router.use(authenticateToken);

// GET /api/lessons — all lessons, optional date filter
router.get('/', (req, res) => {
  try {
    const { date, teacher_id, status } = req.query;
    let query = `
      SELECT l.*, 
        t.full_name as teacher_name, 
        t.subject as teacher_subject,
        c.name as camera_name,
        cur.topic as planned_topic,
        cur.lesson_number as planned_lesson_number,
        cur.learning_objectives as planned_objectives,
        la.overall_teacher_score,
        la.avg_understanding_percent,
        la.total_students,
        la.active_students
      FROM lessons l
      LEFT JOIN teachers t ON l.teacher_id = t.id
      LEFT JOIN cameras c ON l.camera_id = c.id
      LEFT JOIN curriculum cur ON l.curriculum_id = cur.id
      LEFT JOIN lesson_analysis la ON la.lesson_id = l.id
    `;
    const conditions = [];
    const params = [];

    if (date) {
      conditions.push('l.lesson_date = ?');
      params.push(date);
    }
    if (teacher_id) {
      conditions.push('l.teacher_id = ?');
      params.push(teacher_id);
    }
    if (status) {
      conditions.push('l.status = ?');
      params.push(status);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    query += ' ORDER BY l.lesson_date DESC, l.start_time DESC';

    const lessons = db.prepare(query).all(...params);
    res.json(lessons);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/lessons/dates — dates that have lessons
router.get('/dates', (req, res) => {
  try {
    const dates = db.prepare(
      'SELECT DISTINCT lesson_date FROM lessons ORDER BY lesson_date DESC'
    ).all();
    res.json(dates.map(d => d.lesson_date));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/lessons/:id — single lesson with full analysis
router.get('/:id', (req, res) => {
  try {
    const lesson = db.prepare(`
      SELECT l.*, 
        t.full_name as teacher_name, 
        t.subject as teacher_subject,
        t.photo_url as teacher_photo,
        c.name as camera_name,
        cur.topic as planned_topic,
        cur.lesson_number as planned_lesson_number,
        cur.subtopics as planned_subtopics,
        cur.learning_objectives as planned_objectives,
        cur.homework as planned_homework
      FROM lessons l
      LEFT JOIN teachers t ON l.teacher_id = t.id
      LEFT JOIN cameras c ON l.camera_id = c.id
      LEFT JOIN curriculum cur ON l.curriculum_id = cur.id
      WHERE l.id = ?
    `).get(req.params.id);

    if (!lesson) return res.status(404).json({ error: 'Sabaq tabılmadı' });

    // Get analysis
    const analysis = db.prepare(
      'SELECT * FROM lesson_analysis WHERE lesson_id = ?'
    ).get(req.params.id);

    // Get student analyses
    const studentAnalyses = db.prepare(`
      SELECT sa.*, s.full_name as student_name, s.class_name, s.seat_number
      FROM student_analysis sa
      JOIN students s ON sa.student_id = s.id
      WHERE sa.lesson_id = ?
      ORDER BY s.full_name
    `).all(req.params.id);

    res.json({
      lesson,
      analysis,
      studentAnalyses,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/lessons — create new lesson record
router.post('/', requireRole('developer'), (req, res) => {
  try {
    const { teacher_id, curriculum_id, class_name, topic, lesson_date, start_time, camera_id } = req.body;

    const result = db.prepare(`
      INSERT INTO lessons (teacher_id, curriculum_id, class_name, topic, lesson_date, start_time, camera_id, status) 
      VALUES (?, ?, ?, ?, ?, ?, ?, 'recording')
    `).run(teacher_id, curriculum_id || null, class_name, topic, lesson_date, start_time, camera_id);

    const lessonId = result.lastInsertRowid;
    const lesson = db.prepare('SELECT * FROM lessons WHERE id = ?').get(lessonId);

    if (camera_id) {
      const camera = db.prepare('SELECT rtsp_url FROM cameras WHERE id = ?').get(camera_id);
      if (camera && camera.rtsp_url) {
        startRecording(lessonId, camera.rtsp_url).catch(console.error);
      }
    }

    res.status(201).json(lesson);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/lessons/:id/stop — stop recording and trigger AI analysis
router.post('/:id/stop', requireRole('developer'), (req, res) => {
  try {
    const lesson = db.prepare('SELECT * FROM lessons WHERE id = ?').get(req.params.id);
    if (!lesson) return res.status(404).json({ error: 'Sabaq tabılmadı' });
    if (lesson.status !== 'recording') return res.status(400).json({ error: 'Bul sabaq jazılıp atırǵan joq' });

    stopRecording(lesson.id);
    res.json({ success: true, message: 'Jazıw toqtatıldı, tahlil baslanbaqta...' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/lessons/:id
router.put('/:id', requireRole('developer'), (req, res) => {
  try {
    const { teacher_id, curriculum_id, class_name, topic, lesson_date, start_time, end_time, status } = req.body;
    db.prepare(`
      UPDATE lessons SET teacher_id=?, curriculum_id=?, class_name=?, topic=?, 
      lesson_date=?, start_time=?, end_time=?, status=? WHERE id=?
    `).run(teacher_id, curriculum_id, class_name, topic, lesson_date, start_time, end_time, status, req.params.id);

    const lesson = db.prepare('SELECT * FROM lessons WHERE id = ?').get(req.params.id);
    res.json(lesson);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/lessons/:id
router.delete('/:id', requireRole('developer'), (req, res) => {
  try {
    db.prepare('DELETE FROM student_analysis WHERE lesson_id = ?').run(req.params.id);
    db.prepare('DELETE FROM lesson_analysis WHERE lesson_id = ?').run(req.params.id);
    db.prepare('DELETE FROM recording_logs WHERE lesson_id = ?').run(req.params.id);
    db.prepare('DELETE FROM lessons WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/lessons/:id/analyze — AI tahlilni qo'lda boshlash
router.post('/:id/analyze', requireRole('developer'), async (req, res) => {
  try {
    const lesson = db.prepare('SELECT * FROM lessons WHERE id = ?').get(req.params.id);
    if (!lesson) return res.status(404).json({ error: 'Sabaq tabılmadı' });

    // Import va ishga tushirish
    const { analyzeLesson } = await import('../services/ai-analyzer.js');
    
    // Statusni yangilash
    db.prepare("UPDATE lessons SET status = 'processing' WHERE id = ?").run(req.params.id);
    
    // Asinxron tahlil boshlash
    analyzeLesson(parseInt(req.params.id))
      .then(() => console.log(`✅ Sabaq ${req.params.id} tahlili tamamlandı`))
      .catch(err => console.error(`❌ Sabaq ${req.params.id} tahlil qáteligi:`, err.message));
    
    res.json({ success: true, message: 'AI tahlil baslandı. Nátiyje 10-30 sekund ishinde tayar boladı.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/ai/test — AI ulanıwin tekshiriw
router.get('/ai-test', async (req, res) => {
  try {
    const { testAIConnection } = await import('../services/ai-analyzer.js');
    const result = await testAIConnection();
    res.json(result);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
