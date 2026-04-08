import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import bcrypt from 'bcryptjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbDir = path.join(__dirname, '..', 'data');
const dbPath = process.env.DB_PATH || path.join(dbDir, 'darsai.db');

// Ensure data directory exists
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new Database(dbPath);

// Enable WAL mode for better performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Initialize tables
function initializeDatabase() {
  db.exec(`
    -- Paydalanıwshılar (login/parol)
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'developer', 'teacher')),
      full_name TEXT NOT NULL,
      teacher_id INTEGER REFERENCES teachers(id),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Oqıtıwshılar
    CREATE TABLE IF NOT EXISTS teachers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      subject TEXT DEFAULT 'Informatika',
      phone TEXT,
      email TEXT,
      photo_url TEXT,
      qualification TEXT,
      experience_years INTEGER,
      classes_taught TEXT,
      birth_date DATE,
      hire_date DATE,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Oqıwshılar
    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      class_name TEXT NOT NULL,
      seat_number INTEGER,
      photo_url TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Kamera sazlawları
    CREATE TABLE IF NOT EXISTS cameras (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      rtsp_url TEXT NOT NULL,
      location TEXT,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Oqıtıwshınıń 1 jıllıq sabaq rejesi (Curriculum)
    CREATE TABLE IF NOT EXISTS curriculum (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      teacher_id INTEGER REFERENCES teachers(id) ON DELETE CASCADE,
      class_name TEXT NOT NULL,
      academic_year TEXT NOT NULL,
      lesson_number INTEGER NOT NULL,
      planned_date DATE,
      topic TEXT NOT NULL,
      subtopics TEXT,
      learning_objectives TEXT,
      homework TEXT,
      hours INTEGER DEFAULT 1,
      quarter INTEGER CHECK(quarter IN (1,2,3,4)),
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(teacher_id, class_name, academic_year, lesson_number)
    );

    -- Sabaqlar (jazıp alınǵan)
    CREATE TABLE IF NOT EXISTS lessons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      teacher_id INTEGER REFERENCES teachers(id),
      curriculum_id INTEGER REFERENCES curriculum(id),
      class_name TEXT NOT NULL,
      topic TEXT,
      lesson_date DATE NOT NULL,
      start_time TEXT,
      end_time TEXT,
      camera_id INTEGER REFERENCES cameras(id),
      video_path TEXT,
      audio_path TEXT,
      status TEXT DEFAULT 'recording' CHECK(status IN ('recording', 'processing', 'analyzed', 'error')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- AI tahlil nátiyjelerí (hár bir sabaq ushın)
    CREATE TABLE IF NOT EXISTS lesson_analysis (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lesson_id INTEGER UNIQUE REFERENCES lessons(id),
      
      teacher_preparation_score INTEGER,
      topic_coverage_score INTEGER,
      plan_adherence_score INTEGER,
      teaching_methodology_score INTEGER,
      student_engagement_score INTEGER,
      board_usage_score INTEGER,
      communication_score INTEGER,
      time_management_score INTEGER,
      overall_teacher_score INTEGER,
      
      total_students INTEGER,
      active_students INTEGER,
      passive_students INTEGER,
      avg_understanding_percent REAL,
      
      teacher_analysis_text TEXT,
      class_analysis_text TEXT,
      recommendations TEXT,
      board_content_summary TEXT,
      plan_comparison_text TEXT,
      
      speech_transcript TEXT,
      speech_analysis TEXT,
      
      analyzed_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Hár bir oqıwshı ushın individual tahlil
    CREATE TABLE IF NOT EXISTS student_analysis (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lesson_id INTEGER REFERENCES lessons(id),
      student_id INTEGER REFERENCES students(id),
      
      attention_score INTEGER,
      understanding_score INTEGER,
      participation_score INTEGER,
      monitor_activity_score INTEGER,
      overall_score INTEGER,
      
      behavior_notes TEXT,
      ai_comment TEXT,
      
      UNIQUE(lesson_id, student_id)
    );

    -- Elektron dárslikler
    CREATE TABLE IF NOT EXISTS textbooks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      subject TEXT,
      class_name TEXT,
      file_path TEXT NOT NULL,
      file_name TEXT NOT NULL,
      file_size INTEGER,
      uploaded_by INTEGER REFERENCES users(id),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Sistema sazlawları
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    -- Jazıp alıw jurnalı
    CREATE TABLE IF NOT EXISTS recording_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lesson_id INTEGER REFERENCES lessons(id),
      action TEXT NOT NULL,
      details TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Oqıtıwshı taklifnama (email orqalı)
    CREATE TABLE IF NOT EXISTS teacher_invites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      teacher_id INTEGER REFERENCES teachers(id),
      email TEXT NOT NULL,
      invite_token TEXT UNIQUE NOT NULL,
      status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'accepted', 'expired')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      expires_at DATETIME
    );

    -- Oqıtıwshınıń dárs rejesi (qolda yamasa fayl)
    CREATE TABLE IF NOT EXISTS teacher_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      teacher_id INTEGER REFERENCES teachers(id) ON DELETE CASCADE,
      class_name TEXT,
      plan_date DATE,
      start_time TEXT,
      end_time TEXT,
      topic TEXT,
      days_of_week TEXT,
      notes TEXT,
      file_path TEXT,
      file_name TEXT,
      is_file INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Migrate: add new columns to teachers if they don't exist
  const teacherCols = db.prepare("PRAGMA table_info(teachers)").all().map(c => c.name);
  const newCols = {
    qualification: 'TEXT',
    experience_years: 'INTEGER',
    classes_taught: 'TEXT',
    birth_date: 'DATE',
    hire_date: 'DATE'
  };
  for (const [col, type] of Object.entries(newCols)) {
    if (!teacherCols.includes(col)) {
      db.exec(`ALTER TABLE teachers ADD COLUMN ${col} ${type}`);
      console.log(`  ➕ teachers.${col} qosıldı`);
    }
  }

  // Migrate: add teacher_id to users if missing
  const userCols = db.prepare("PRAGMA table_info(users)").all().map(c => c.name);
  if (!userCols.includes('teacher_id')) {
    db.exec('ALTER TABLE users ADD COLUMN teacher_id INTEGER REFERENCES teachers(id)');
    console.log('  ➕ users.teacher_id qosıldı');
  }

  // Migrate: fix role CHECK for old databases — SQLite can't alter CHECK, so we just note it
  // New databases will have the correct CHECK from CREATE TABLE above

  // Insert default settings
  const defaultSettings = {
    'school_name': 'Bilim.uz Mektep',
    'school_address': '',
    'ai_model': 'gemini-2.5-pro',
    'ai_language': 'qq',
    'record_quality': 'medium',
    'snapshot_interval': '3',
    'telegram_bot_token': '',
    'telegram_channel_id': '',
    'gemini_api_key': '',
    'openai_api_key': ''
  };
  const upsertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  for (const [k, v] of Object.entries(defaultSettings)) {
    upsertSetting.run(k, v);
  }

  // Create default developer account if not exists
  const existingDev = db.prepare('SELECT id FROM users WHERE username = ?').get('developer');
  if (!existingDev) {
    const hash = bcrypt.hashSync('dev123', 10);
    db.prepare(
      'INSERT INTO users (username, password_hash, role, full_name) VALUES (?, ?, ?, ?)'
    ).run('developer', hash, 'developer', 'Bas Dasturshı');
  }

  // Create default admin account if not exists
  const existingAdmin = db.prepare('SELECT id FROM users WHERE username = ?').get('admin');
  if (!existingAdmin) {
    const hash = bcrypt.hashSync('admin123', 10);
    db.prepare(
      'INSERT INTO users (username, password_hash, role, full_name) VALUES (?, ?, ?, ?)'
    ).run('admin', hash, 'admin', 'Administrator');
  }

  console.log('✅ Mag\'lıwmatlar bazası tayarlap bolındı');
}

initializeDatabase();

export default db;
