const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Database = require('better-sqlite3');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const dbPath = process.env.DB_PATH || path.join(__dirname, '../../data/shield.db');
const db = new Database(dbPath);

const JWT_SECRET = process.env.JWT_SECRET || 'ddos-shield-default-secret';
const JWT_EXPIRY = process.env.JWT_EXPIRY || '24h';

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'admin',
    created_at INTEGER NOT NULL,
    last_login INTEGER,
    active INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    token TEXT NOT NULL,
    ip TEXT,
    user_agent TEXT,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    revoked INTEGER NOT NULL DEFAULT 0
  );
`);

function hashPassword(password) {
  return bcrypt.hashSync(password, 12);
}

function verifyPassword(password, hash) {
  return bcrypt.compareSync(password, hash);
}

function generateToken(userId) {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: JWT_EXPIRY });
}

function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

function createUser({ username, password, role = 'admin' }) {
  const existing = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (existing) return null;

  const hash = hashPassword(password);
  const id = uuidv4();
  db.prepare('INSERT INTO users (id, username, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(id, username, hash, role, Date.now());
  return { id, username, role };
}

function getUserByUsername(username) {
  return db.prepare('SELECT * FROM users WHERE username = ?').get(username);
}

function getUserById(id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
}

function login(username, password, { ip, userAgent } = {}) {
  const user = getUserByUsername(username);
  if (!user || !user.active) return null;
  if (!verifyPassword(password, user.password_hash)) return null;

  const token = generateToken(user.id);
  const now = Date.now();
  const expiresAt = now + 24 * 60 * 60 * 1000;

  db.prepare('UPDATE users SET last_login = ? WHERE id = ?').run(now, user.id);

  db.prepare(`
    INSERT INTO sessions (id, user_id, token, ip, user_agent, created_at, expires_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(uuidv4(), user.id, token, ip || null, userAgent || null, now, expiresAt);

  return {
    token,
    user: { id: user.id, username: user.username, role: user.role },
    expiresAt,
  };
}

function changePassword(userId, oldPassword, newPassword) {
  const user = getUserById(userId);
  if (!user) return { success: false, message: 'User not found' };
  if (!verifyPassword(oldPassword, user.password_hash)) {
    return { success: false, message: 'Invalid current password' };
  }

  const newHash = hashPassword(newPassword);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, userId);

  db.prepare('UPDATE sessions SET revoked = 1 WHERE user_id = ?').run(userId);

  return { success: true, message: 'Password changed successfully' };
}

function revokeSession(token) {
  db.prepare('UPDATE sessions SET revoked = 1 WHERE token = ?').run(token);
}

function getSessions(userId) {
  return db.prepare('SELECT * FROM sessions WHERE user_id = ? AND revoked = 0 AND expires_at > ?')
    .all(userId, Date.now());
}

function initAdmin() {
  const adminUser = db.prepare('SELECT * FROM users WHERE username = ?').get('admin');
  if (!adminUser) {
    const defaultPassword = process.env.ADMIN_PASSWORD || 'admin123';
    createUser({ username: 'admin', password: defaultPassword, role: 'admin' });
    console.log('[Auth] Created default admin user');
  }
}

function cleanupSessions() {
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
}

module.exports = {
  hashPassword,
  verifyPassword,
  generateToken,
  verifyToken,
  createUser,
  getUserByUsername,
  getUserById,
  login,
  changePassword,
  revokeSession,
  getSessions,
  initAdmin,
  cleanupSessions,
};
