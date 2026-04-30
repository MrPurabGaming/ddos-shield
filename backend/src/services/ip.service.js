const Database = require('better-sqlite3');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const dbPath = process.env.DB_PATH || path.join(__dirname, '../../data/shield.db');
const db = new Database(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS ip_logs (
    id TEXT PRIMARY KEY,
    ip TEXT NOT NULL,
    action TEXT NOT NULL,
    reason TEXT,
    threat_score INTEGER,
    threat_level TEXT,
    anomaly_score INTEGER,
    country TEXT,
    city TEXT,
    timestamp INTEGER NOT NULL,
    expires_at INTEGER,
    created_by TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_ip_logs_ip ON ip_logs(ip);
  CREATE INDEX IF NOT EXISTS idx_ip_logs_timestamp ON ip_logs(timestamp);
  CREATE INDEX IF NOT EXISTS idx_ip_logs_action ON ip_logs(action);

  CREATE TABLE IF NOT EXISTS whitelist (
    id TEXT PRIMARY KEY,
    ip TEXT NOT NULL UNIQUE,
    note TEXT,
    created_at INTEGER NOT NULL,
    created_by TEXT
  );

  CREATE TABLE IF NOT EXISTS blacklist (
    id TEXT PRIMARY KEY,
    ip TEXT NOT NULL UNIQUE,
    reason TEXT,
    threat_score INTEGER,
    threat_level TEXT,
    country TEXT,
    blocked_at INTEGER NOT NULL,
    expires_at INTEGER,
    created_by TEXT
  );
`);

function logAction({ ip, action, reason, threatScore, threatLevel, anomalyScore, country, city, createdBy, expiresAt = null }) {
  const stmt = db.prepare(`
    INSERT INTO ip_logs (id, ip, action, reason, threat_score, threat_level, anomaly_score, country, city, timestamp, expires_at, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  return stmt.run(
    uuidv4(),
    ip,
    action,
    reason || null,
    threatScore || null,
    threatLevel || null,
    anomalyScore || null,
    country || null,
    city || null,
    Date.now(),
    expiresAt || null,
    createdBy || null
  );
}

function addToBlacklist({ ip, reason, threatScore, threatLevel, country, createdBy, expiresAt = null }) {
  const existing = db.prepare('SELECT * FROM blacklist WHERE ip = ?').get(ip);
  if (existing) {
    db.prepare(`
      UPDATE blacklist SET
        reason = ?, threat_score = ?, threat_level = ?, country = ?, blocked_at = ?, expires_at = ?, created_by = ?
      WHERE ip = ?
    `).run(reason, threatScore, threatLevel, country, Date.now(), expiresAt, createdBy, ip);
  } else {
    db.prepare(`
      INSERT INTO blacklist (id, ip, reason, threat_score, threat_level, country, blocked_at, expires_at, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(uuidv4(), ip, reason, threatScore, threatLevel, country, Date.now(), expiresAt, createdBy);
  }
  logAction({ ip, action: 'block', reason, threatScore, threatLevel, country, createdBy, expiresAt });
}

function removeFromBlacklist(ip) {
  const entry = db.prepare('SELECT * FROM blacklist WHERE ip = ?').get(ip);
  if (entry) {
    db.prepare('DELETE FROM blacklist WHERE ip = ?').run(ip);
    logAction({ ip, action: 'unblock', reason: 'Manual unblock', country: entry.country, createdBy: entry.created_by });
  }
  return entry;
}

function getBlacklist() {
  return db.prepare('SELECT * FROM blacklist ORDER BY blocked_at DESC').all();
}

function isBlacklisted(ip) {
  const entry = db.prepare('SELECT * FROM blacklist WHERE ip = ?').get(ip);
  if (!entry) return false;
  if (entry.expires_at && entry.expires_at < Date.now()) {
    db.prepare('DELETE FROM blacklist WHERE ip = ?').run(ip);
    return false;
  }
  return true;
}

function addToWhitelist({ ip, note, createdBy }) {
  try {
    db.prepare('INSERT INTO whitelist (id, ip, note, created_at, created_by) VALUES (?, ?, ?, ?, ?)')
      .run(uuidv4(), ip, note || null, Date.now(), createdBy || null);
    logAction({ ip, action: 'whitelist_add', reason: note, createdBy });
    return true;
  } catch (e) {
    if (e.message.includes('UNIQUE constraint failed')) {
      return false;
    }
    throw e;
  }
}

function removeFromWhitelist(ip) {
  const entry = db.prepare('SELECT * FROM whitelist WHERE ip = ?').get(ip);
  if (entry) {
    db.prepare('DELETE FROM whitelist WHERE ip = ?').run(ip);
    logAction({ ip, action: 'whitelist_remove', createdBy: entry.created_by });
  }
  return entry;
}

function getWhitelist() {
  return db.prepare('SELECT * FROM whitelist ORDER BY created_at DESC').all();
}

function isWhitelisted(ip) {
  return !!db.prepare('SELECT 1 FROM whitelist WHERE ip = ?').get(ip);
}

function getLogs({ limit = 100, offset = 0, action = null, ip = null } = {}) {
  let query = 'SELECT * FROM ip_logs WHERE 1=1';
  const params = [];
  if (action) {
    query += ' AND action = ?';
    params.push(action);
  }
  if (ip) {
    query += ' AND ip = ?';
    params.push(ip);
  }
  query += ' ORDER BY timestamp DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);
  return db.prepare(query).all(...params);
}

function getStats() {
  const totalBlocked = db.prepare('SELECT COUNT(*) as count FROM blacklist').get().count;
  const totalWhitelisted = db.prepare('SELECT COUNT(*) as count FROM whitelist').get().count;
  const totalLogs = db.prepare('SELECT COUNT(*) as count FROM ip_logs').get().count;
  const last24h = db.prepare(`SELECT COUNT(*) as count FROM ip_logs WHERE timestamp > ?`).get(Date.now() - 86400000).count;

  return {
    totalBlocked,
    totalWhitelisted,
    totalLogs,
    last24h,
  };
}

function cleanupExpired() {
  const now = Date.now();
  const result = db.prepare('DELETE FROM blacklist WHERE expires_at IS NOT NULL AND expires_at < ?').run(now);
  return result.changes;
}

module.exports = {
  logAction,
  addToBlacklist,
  removeFromBlacklist,
  getBlacklist,
  isBlacklisted,
  addToWhitelist,
  removeFromWhitelist,
  getWhitelist,
  isWhitelisted,
  getLogs,
  getStats,
  cleanupExpired,
};
