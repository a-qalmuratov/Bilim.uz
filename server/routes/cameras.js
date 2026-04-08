import { Router } from 'express';
import ffmpeg from 'fluent-ffmpeg';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import db from '../db.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const router = Router();
router.use(authenticateToken);

// GET /api/cameras — all cameras
router.get('/', (req, res) => {
  try {
    const cameras = db.prepare('SELECT * FROM cameras ORDER BY name').all();
    res.json(cameras);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/cameras — add camera (developer only)
router.post('/', requireRole('developer'), (req, res) => {
  try {
    const { name, rtsp_url, location } = req.body;
    if (!name || !rtsp_url) {
      return res.status(400).json({ error: "Kamera atı hám RTSP URL kirgiziń" });
    }

    const result = db.prepare(
      'INSERT INTO cameras (name, rtsp_url, location) VALUES (?, ?, ?)'
    ).run(name, rtsp_url, location);

    const camera = db.prepare('SELECT * FROM cameras WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(camera);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/cameras/:id
router.put('/:id', requireRole('developer'), (req, res) => {
  try {
    const { name, rtsp_url, location, is_active } = req.body;
    db.prepare(
      'UPDATE cameras SET name = ?, rtsp_url = ?, location = ?, is_active = ? WHERE id = ?'
    ).run(name, rtsp_url, location, is_active ? 1 : 0, req.params.id);

    const camera = db.prepare('SELECT * FROM cameras WHERE id = ?').get(req.params.id);
    res.json(camera);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/cameras/:id
router.delete('/:id', requireRole('developer'), (req, res) => {
  try {
    db.prepare('DELETE FROM cameras WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/cameras/:id/recordings — recorded lessons for a camera
router.get('/:id/recordings', (req, res) => {
  try {
    const recordings = db.prepare(`
      SELECT l.id, l.lesson_date, l.start_time, l.topic, l.video_path, t.full_name as teacher_name, l.class_name
      FROM lessons l
      LEFT JOIN teachers t ON l.teacher_id = t.id
      WHERE l.camera_id = ? AND l.video_path IS NOT NULL
      ORDER BY l.created_at DESC
    `).all(req.params.id);
    res.json(recordings);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/cameras/:id/snapshot — live snapshot from camera via FFmpeg
router.get('/:id/snapshot', (req, res) => {
  try {
    const camera = db.prepare('SELECT rtsp_url FROM cameras WHERE id = ?').get(req.params.id);
    if (!camera || !camera.rtsp_url) {
      return res.status(404).json({ error: 'Kamera yamasa RTSP URL tabılmadı' });
    }

    const tempDir = path.join(__dirname, '..', '..', 'frames');
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
    const outPath = path.join(tempDir, `cam_${req.params.id}_snap.jpg`);

    ffmpeg(camera.rtsp_url)
      .outputOptions(['-vframes 1', '-q:v 2', '-rtsp_transport tcp'])
      .output(outPath)
      .on('end', () => {
        res.sendFile(outPath);
      })
      .on('error', (err) => {
        res.status(500).json({ error: 'Kameradan kadr alıwda qátelik: ' + err.message });
      })
      .run();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
