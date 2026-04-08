import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'darsai_super_secret_key_change_me_2026';

export function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Avtorizatsiya talab qilinadi' });
  }

  try {
    const user = jwt.verify(token, JWT_SECRET);
    req.user = user;
    next();
  } catch (err) {
    return res.status(403).json({ error: 'Token yaroqsiz yoki muddati tugagan' });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Avtorizatsiya talab qilinadi' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Ruxsat berilmagan' });
    }
    next();
  };
}

export function generateToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username, role: user.role, fullName: user.full_name, teacherId: user.teacher_id || null },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
}
