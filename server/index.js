import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

// Import routes
import authRoutes from './routes/auth.js';
import teacherRoutes from './routes/teachers.js';
import studentRoutes from './routes/students.js';
import cameraRoutes from './routes/cameras.js';
import lessonRoutes from './routes/lessons.js';
import curriculumRoutes from './routes/curriculum.js';
import userRoutes from './routes/users.js';
import textbookRoutes from './routes/textbooks.js';
import settingsRoutes from './routes/settings.js';
import teacherAuthRoutes from './routes/teacher-auth.js';
import teacherProfileRoutes from './routes/teacher-profile.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

// Ensure directories exist
const dirs = ['data', 'recordings', 'frames', 'public/uploads', 'public/textbooks', 'public/plans'];
dirs.forEach(dir => {
  const fullPath = path.join(__dirname, '..', dir);
  if (!fs.existsSync(fullPath)) {
    fs.mkdirSync(fullPath, { recursive: true });
  }
});

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Static files
app.use('/uploads', express.static(path.join(__dirname, '..', 'public', 'uploads')));
app.use('/textbooks', express.static(path.join(__dirname, '..', 'public', 'textbooks')));
app.use('/plans', express.static(path.join(__dirname, '..', 'public', 'plans')));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/teachers', teacherRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/cameras', cameraRoutes);
app.use('/api/lessons', lessonRoutes);
app.use('/api/curriculum', curriculumRoutes);
app.use('/api/users', userRoutes);
app.use('/api/textbooks', textbookRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/teachers', teacherAuthRoutes);  // invite/register endpoints under /api/teachers/:id/invite
app.use('/api/auth', teacherAuthRoutes);       // verify-invite and register-teacher
app.use('/api/teacher', teacherProfileRoutes); // teacher personal profile

// AI test endpoint (public for quick check)
app.get('/api/ai/test', async (req, res) => {
  try {
    const { testAIConnection } = await import('./services/ai-analyzer.js');
    const result = await testAIConnection();
    res.json(result);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// System info endpoint (for developer dashboard)
app.get('/api/system/info', async (req, res) => {
  try {
    const os = await import('os');
    const totalMem = os.default.totalmem();
    const freeMem = os.default.freemem();
    const cpus = os.default.cpus();
    
    // Calculate recordings folder size
    const recordingsDir = path.join(__dirname, '..', 'recordings');
    let recordingsSize = 0;
    if (fs.existsSync(recordingsDir)) {
      const files = fs.readdirSync(recordingsDir);
      files.forEach(f => {
        const stat = fs.statSync(path.join(recordingsDir, f));
        recordingsSize += stat.size;
      });
    }

    res.json({
      platform: os.default.platform(),
      hostname: os.default.hostname(),
      totalMemory: totalMem,
      freeMemory: freeMem,
      usedMemory: totalMem - freeMem,
      cpuCount: cpus.length,
      cpuModel: cpus[0]?.model || 'Unknown',
      uptime: os.default.uptime(),
      recordingsSize,
      nodeVersion: process.version,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Serve production frontend (dist/)
const distPath = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  // SPA fallback — serve index.html for non-API routes
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api/')) {
      const requested = path.join(distPath, req.path);
      if (fs.existsSync(requested)) {
        res.sendFile(requested);
      } else {
        res.sendFile(path.join(distPath, 'index.html'));
      }
    }
  });
}

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`
  ╔══════════════════════════════════════════╗
  ║          📚 Bilim.uz Server              ║
  ║                                         ║
  ║   API:  http://0.0.0.0:${PORT}           ║
  ║   Mode: ${process.env.NODE_ENV || 'development'}              ║
  ╚══════════════════════════════════════════╝
  `);
});

export default app;
