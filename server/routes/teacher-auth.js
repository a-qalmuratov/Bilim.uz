import { Router } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import db from '../db.js';
import { authenticateToken, requireRole, generateToken } from '../middleware/auth.js';
import { sendInviteEmail } from '../services/email-service.js';

const router = Router();

// POST /api/teachers/:id/invite — Developer o'qituvchiga taklif jo'natadi
router.post('/:id/invite', authenticateToken, requireRole('developer'), async (req, res) => {
  try {
    const teacher = db.prepare('SELECT * FROM teachers WHERE id = ?').get(req.params.id);
    if (!teacher) return res.status(404).json({ error: "Oqıtıwshı tabılmadı" });

    const email = req.body.email || teacher.email;
    if (!email) return res.status(400).json({ error: "Email mánzilin kirgiziń" });

    // Check if already has account
    const existing = db.prepare('SELECT id FROM users WHERE teacher_id = ?').get(teacher.id);
    if (existing) return res.status(400).json({ error: "Bu oqıtıwshınıń akkaunti allaqashan bar" });

    // Expire old pending invites
    db.prepare("UPDATE teacher_invites SET status = 'expired' WHERE teacher_id = ? AND status = 'pending'").run(teacher.id);

    // Generate invite token
    const inviteToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(); // 48 hours

    db.prepare(
      'INSERT INTO teacher_invites (teacher_id, email, invite_token, expires_at) VALUES (?, ?, ?, ?)'
    ).run(teacher.id, email, inviteToken, expiresAt);

    // Update teacher email if not set
    if (!teacher.email) {
      db.prepare('UPDATE teachers SET email = ? WHERE id = ?').run(email, teacher.id);
    }

    // Send email
    const result = await sendInviteEmail(email, teacher.full_name, inviteToken);

    if (result.success) {
      res.json({ success: true, message: `Taklif xatı ${email} ga jiberildi!` });
    } else {
      // Email ishlamadi — linkni qaytaramiz
      res.json({
        success: true,
        message: `Email jiberiw islanbedi. Sıltemani oqıtıwshıǵa ózińiz jiberiń.`,
        inviteLink: result.fallbackLink,
        emailError: result.error
      });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/auth/verify-invite/:token — Token tekshirish (public)
router.get('/verify-invite/:token', (req, res) => {
  try {
    const invite = db.prepare(
      "SELECT ti.*, t.full_name, t.subject FROM teacher_invites ti JOIN teachers t ON ti.teacher_id = t.id WHERE ti.invite_token = ? AND ti.status = 'pending'"
    ).get(req.params.token);

    if (!invite) {
      return res.status(404).json({ error: "Bu taklif sılteması jaraqsız yamasa múddeti ótken" });
    }

    if (new Date(invite.expires_at) < new Date()) {
      db.prepare("UPDATE teacher_invites SET status = 'expired' WHERE id = ?").run(invite.id);
      return res.status(400).json({ error: "Bu taklif sıltemasınıń múddeti ótken (48 soat)" });
    }

    res.json({
      valid: true,
      teacherName: invite.full_name,
      subject: invite.subject,
      email: invite.email
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/auth/register-teacher — O'qituvchi ro'yxatdan o'tadi
router.post('/register-teacher', (req, res) => {
  try {
    const { token, password } = req.body;
    if (!token || !password) return res.status(400).json({ error: "Token hám parol kerek" });
    if (password.length < 4) return res.status(400).json({ error: "Parol keminde 4 belgi bolsın" });

    const invite = db.prepare(
      "SELECT ti.*, t.full_name FROM teacher_invites ti JOIN teachers t ON ti.teacher_id = t.id WHERE ti.invite_token = ? AND ti.status = 'pending'"
    ).get(token);

    if (!invite) {
      return res.status(404).json({ error: "Jaraqsız yamasa músdetí ótken taklifnama" });
    }

    if (new Date(invite.expires_at) < new Date()) {
      db.prepare("UPDATE teacher_invites SET status = 'expired' WHERE id = ?").run(invite.id);
      return res.status(400).json({ error: "Múddeti ótken" });
    }

    // Check if teacher already has account
    const existingUser = db.prepare('SELECT id FROM users WHERE teacher_id = ?').get(invite.teacher_id);
    if (existingUser) {
      return res.status(400).json({ error: "Bu oqıtıwshı allaqashan royxattan ótken" });
    }

    // Create user — username = email prefix
    const username = invite.email.split('@')[0];
    const hash = bcrypt.hashSync(password, 10);

    // Check username unique
    let finalUsername = username;
    const existingUsername = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (existingUsername) {
      finalUsername = `${username}_${invite.teacher_id}`;
    }

    const result = db.prepare(
      'INSERT INTO users (username, password_hash, role, full_name, teacher_id) VALUES (?, ?, ?, ?, ?)'
    ).run(finalUsername, hash, 'teacher', invite.full_name, invite.teacher_id);

    // Mark invite as accepted
    db.prepare("UPDATE teacher_invites SET status = 'accepted' WHERE id = ?").run(invite.id);

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
    const jwtToken = generateToken(user);

    res.json({
      success: true,
      message: 'Royxattan ótiw tamamlandı! Endi kiriwińiz múmkin.',
      token: jwtToken,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        fullName: user.full_name,
        teacherId: user.teacher_id
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/auth/register-teacher-public — O'qituvchi O'ZI ro'yxatdan o'tadi (public)
router.post('/register-teacher-public', (req, res) => {
  try {
    const {
      full_name, subject, qualification, experience_years,
      classes_taught, phone, email, birth_date, hire_date, password
    } = req.body;

    // Validate
    if (!full_name || !subject || !qualification || !email || !password) {
      return res.status(400).json({ error: "Barlıq maydalandı toltırıń" });
    }
    if (password.length < 4) {
      return res.status(400).json({ error: "Parol keminde 4 belgi bolsın" });
    }

    // Check email uniqueness
    const existingTeacher = db.prepare('SELECT id FROM teachers WHERE email = ?').get(email);
    if (existingTeacher) {
      return res.status(400).json({ error: "Bu email mánzili allaqashan tizimde bar" });
    }

    // Create teacher record
    const teacherResult = db.prepare(`
      INSERT INTO teachers (full_name, subject, qualification, experience_years, classes_taught, phone, email, birth_date, hire_date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(full_name, subject, qualification, experience_years || 0, classes_taught, phone, email, birth_date, hire_date);

    const teacherId = teacherResult.lastInsertRowid;

    // Create user account — username = email prefix
    let username = email.split('@')[0];
    const existingUsername = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (existingUsername) {
      username = `${username}_${teacherId}`;
    }

    const hash = bcrypt.hashSync(password, 10);
    db.prepare(
      'INSERT INTO users (username, password_hash, role, full_name, teacher_id) VALUES (?, ?, ?, ?, ?)'
    ).run(username, hash, 'teacher', full_name, teacherId);

    res.json({
      success: true,
      message: 'Royxattan ótiw tamamlandı!',
      username: username
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
