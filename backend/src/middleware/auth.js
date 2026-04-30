const jwt = require('jsonwebtoken');
const authService = require('../services/auth.service');
const JWT_SECRET = process.env.JWT_SECRET || 'ddos-shield-default-secret';

function authenticate(req, res, next) {
  const token = req.cookies?.token || req.headers['authorization']?.replace('Bearer ', '');
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const decoded = authService.verifyToken(token);
  if (!decoded) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  const user = authService.getUserById(decoded.userId);
  if (!user || !user.active) {
    return res.status(401).json({ error: 'User not found or inactive' });
  }

  req.user = { id: user.id, username: user.username, role: user.role };
  req.token = token;
  next();
}

function requireRole(role) {
  return (req, res, next) => {
    if (!req.user || req.user.role !== role) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}

module.exports = { authenticate, requireRole };
