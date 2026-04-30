const express = require('express');
const router = express.Router();
const { authLimiter } = require('../middleware/rateLimit');
const authService = require('../services/auth.service');

router.post('/login', authLimiter, async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, error: 'Username and password required' });
    }

    const result = authService.login(username, password, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    if (!result) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    res.cookie('token', result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 24 * 60 * 60 * 1000,
    });

    res.json({
      success: true,
      data: {
        token: result.token,
        user: result.user,
        expiresAt: result.expiresAt,
      },
    });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

router.post('/logout', async (req, res) => {
  try {
    const token = req.cookies?.token || req.headers['authorization']?.replace('Bearer ', '');
    if (token) {
      authService.revokeSession(token);
    }
    res.clearCookie('token');
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

router.get('/me', async (req, res) => {
  try {
    const token = req.cookies?.token || req.headers['authorization']?.replace('Bearer ', '');
    if (!token) {
      return res.status(401).json({ success: false, error: 'Not authenticated' });
    }

    const decoded = authService.verifyToken(token);
    if (!decoded) {
      return res.status(401).json({ success: false, error: 'Invalid token' });
    }

    const user = authService.getUserById(decoded.userId);
    if (!user) {
      return res.status(401).json({ success: false, error: 'User not found' });
    }

    res.json({
      success: true,
      data: {
        id: user.id,
        username: user.username,
        role: user.role,
        lastLogin: user.last_login,
      },
    });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

router.post('/change-password', authLimiter, async (req, res) => {
  try {
    const token = req.cookies?.token || req.headers['authorization']?.replace('Bearer ', '');
    if (!token) {
      return res.status(401).json({ success: false, error: 'Not authenticated' });
    }

    const decoded = authService.verifyToken(token);
    if (!decoded) {
      return res.status(401).json({ success: false, error: 'Invalid token' });
    }

    const { oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword) {
      return res.status(400).json({ success: false, error: 'Both passwords required' });
    }

    const result = authService.changePassword(decoded.userId, oldPassword, newPassword);
    res.json(result);
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

module.exports = router;
