const jwt = require('jsonwebtoken');
const authService = require('../services/auth.service');
const JWT_SECRET = process.env.JWT_SECRET || 'ddos-shield-default-secret';

function socketAuth(socket, next) {
  try {
    const token = socket.handshake.auth?.token ||
      socket.handshake.headers?.cookie?.match(/token=([^;]+)/)?.[1] ||
      socket.handshake.query?.token;

    if (!token) {
      socket.user = null;
      return next();
    }

    const decoded = authService.verifyToken(token);
    if (!decoded) {
      socket.user = null;
      return next();
    }

    const user = authService.getUserById(decoded.userId);
    if (!user || !user.active) {
      socket.user = null;
      return next();
    }

    socket.user = { id: user.id, username: user.username, role: user.role };
    next();
  } catch (e) {
    socket.user = null;
    next();
  }
}

module.exports = socketAuth;
