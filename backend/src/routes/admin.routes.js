const express = require('express');
const router = express.Router();
const { authenticate, requireRole } = require('../middleware/auth');
const { apiLimiter } = require('../middleware/rateLimit');
const ipService = require('../services/ip.service');
const geoService = require('../services/geo.service');
const firewall = require('../core/firewall');
const detector = require('../core/detector');
const analyzer = require('../core/analyzer');
const aiEngine = require('../core/aiEngine');
const vpsService = require('../services/vps.service');

router.use(authenticate);
router.use(requireRole('admin'));

router.get('/stats', async (req, res) => {
  try {
    const dbStats = ipService.getStats();
    const blockedIPs = await firewall.getBlockedIPs();
    const history = detector.getHistory();
    const lastStats = detector.getLastStats();
    const globalStats = analyzer.getGlobalStats([], blockedIPs.length);

    res.json({
      success: true,
      data: {
        ...globalStats,
        dbStats,
        blockedIPCount: blockedIPs.length,
        detectionHistory: history.slice(-30),
        lastDetection: lastStats,
      },
    });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

router.get('/ips', async (req, res) => {
  try {
    const blacklisted = ipService.getBlacklist();
    const whitelisted = ipService.getWhitelist();
    const currentConns = detector.getCurrentConnections();
    const blockedIPs = await firewall.getBlockedIPs();

    const ipData = [];

    for (const [ip, conn] of currentConns) {
      const geo = geoService.lookupIP(ip);
      const isBlacklisted = blacklisted.some((b) => b.ip === ip);
      const isWhitelisted = whitelisted.some((w) => w.ip === ip);
      const blockedByFirewall = blockedIPs.includes(ip);

      ipData.push({
        ip,
        country: geo.country,
        countryCode: geo.countryCode,
        connections: conn.connections,
        synCount: conn.synCount,
        uniquePorts: conn.ports.size,
        status: isWhitelisted ? 'whitelisted' : isBlacklisted || blockedByFirewall ? 'blocked' : 'active',
        blocked: isBlacklisted || blockedByFirewall,
        whitelisted: isWhitelisted,
      });
    }

    blacklisted.forEach((b) => {
      if (!ipData.some((i) => i.ip === b.ip)) {
        const geo = geoService.lookupIP(b.ip);
        ipData.push({
          ip: b.ip,
          country: geo.country,
          countryCode: geo.countryCode,
          connections: b.threat_score || 0,
          synCount: 0,
          uniquePorts: 0,
          status: 'blocked',
          blocked: true,
          whitelisted: false,
          threatScore: b.threat_score,
          threatLevel: b.threat_level,
          blockedAt: b.blocked_at,
        });
      }
    });

    res.json({ success: true, data: ipData });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

router.post('/block', apiLimiter, async (req, res) => {
  try {
    const { ip, reason, timeout, threatScore, threatLevel, country } = req.body;
    if (!ip) return res.status(400).json({ success: false, error: 'IP address required' });

    const geo = country ? { country, countryCode: '' } : geoService.lookupIP(ip);
    const firewalled = await firewall.blockIP(ip, timeout || null);
    ipService.addToBlacklist({
      ip,
      reason,
      threatScore,
      threatLevel,
      country: geo.country,
      createdBy: req.user.id,
      expiresAt: timeout ? Date.now() + timeout * 1000 : null,
    });

    res.json({ success: true, data: { ip, blocked: true, firewall: firewalled } });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

router.post('/unblock', apiLimiter, async (req, res) => {
  try {
    const { ip } = req.body;
    if (!ip) return res.status(400).json({ success: false, error: 'IP address required' });

    await firewall.unblockIP(ip);
    ipService.removeFromBlacklist(ip);

    res.json({ success: true, data: { ip, unblocked: true } });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

router.post('/bulk-block', apiLimiter, async (req, res) => {
  try {
    const { ips, timeout, reason } = req.body;
    if (!Array.isArray(ips) || ips.length === 0) {
      return res.status(400).json({ success: false, error: 'IP array required' });
    }

    const results = await firewall.bulkBlock(ips, timeout || null);
    for (const ip of ips) {
      const geo = geoService.lookupIP(ip);
      ipService.addToBlacklist({
        ip,
        reason: reason || 'Bulk block',
        country: geo.country,
        createdBy: req.user.id,
        expiresAt: timeout ? Date.now() + timeout * 1000 : null,
      });
    }

    res.json({ success: true, data: { blocked: ips.length, results } });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

router.post('/whitelist', apiLimiter, async (req, res) => {
  try {
    const { ip, note } = req.body;
    if (!ip) return res.status(400).json({ success: false, error: 'IP address required' });

    const result = ipService.addToWhitelist({ ip, note, createdBy: req.user.id });
    if (!result) {
      return res.status(409).json({ success: false, error: 'IP already whitelisted' });
    }

    res.json({ success: true, data: { ip, whitelisted: true } });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

router.post('/unwhitelist', apiLimiter, async (req, res) => {
  try {
    const { ip } = req.body;
    if (!ip) return res.status(400).json({ success: false, error: 'IP address required' });

    ipService.removeFromWhitelist(ip);
    res.json({ success: true, data: { ip, whitelisted: false } });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

router.get('/logs', async (req, res) => {
  try {
    const { limit = 100, offset = 0, action, ip } = req.query;
    const logs = ipService.getLogs({
      limit: parseInt(limit),
      offset: parseInt(offset),
      action,
      ip,
    });
    res.json({ success: true, data: logs });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

router.get('/attacks', async (req, res) => {
  try {
    const { limit = 50 } = req.query;
    const logs = ipService.getLogs({
      limit: parseInt(limit),
      action: 'block',
    });
    const attacks = logs.map((log) => ({
      _id: log._id || `${log.ip}-${log.timestamp}`,
      ip: log.ip,
      type: log.reason || 'Unknown',
      severity: log.threatLevel || 'medium',
      timestamp: log.timestamp,
      blocked: true,
      location: { country: log.country || 'Unknown' },
    }));
    res.json({ success: true, data: attacks });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

router.get('/top-ips', async (req, res) => {
  try {
    const blacklisted = ipService.getBlacklist();
    const currentConns = detector.getCurrentConnections();

    const ipMap = new Map();

    for (const [ip, conn] of currentConns) {
      ipMap.set(ip, {
        ip,
        requests: conn.connections || 0,
        attacks: 0,
        location: geoService.lookupIP(ip).country || 'Unknown',
        blocked: false,
      });
    }

    blacklisted.forEach((b) => {
      const existing = ipMap.get(b.ip) || {
        ip: b.ip,
        requests: 0,
        attacks: 0,
        location: b.country || 'Unknown',
        blocked: false,
      };
      existing.attacks = (existing.attacks || 0) + 1;
      existing.blocked = true;
      existing.threatScore = b.threat_score;
      ipMap.set(b.ip, existing);
    });

    const topIPs = Array.from(ipMap.values())
      .sort((a, b) => b.attacks - a.attacks || b.requests - a.requests)
      .slice(0, 20);

    res.json({ success: true, data: topIPs });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

router.get('/attack-types', async (req, res) => {
  try {
    const logs = ipService.getLogs({ action: 'block', limit: 1000 });
    const typeMap = {};

    logs.forEach((log) => {
      const type = log.reason || 'Unknown';
      typeMap[type] = (typeMap[type] || 0) + 1;
    });

    const total = Object.values(typeMap).reduce((a, b) => a + b, 0);
    const attackTypes = Object.entries(typeMap).map(([name, count]) => ({
      name,
      count,
      percentage: total > 0 ? ((count / total) * 100).toFixed(1) : 0,
    }));

    res.json({ success: true, data: attackTypes });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

router.get('/settings', async (req, res) => {
  try {
    const settings = require('../../config/settings.json');
    res.json({ success: true, data: settings });
  } catch (e) {
    res.json({
      success: true,
      data: {
        general: { siteName: 'DDoS Shield', maxRequestsPerMinute: 1000, blockDuration: 3600, enableLogging: true },
        security: { enableFirewall: true, enableGeoBlocking: false, blockedCountries: '', maxFailedAttempts: 5 },
        notifications: { enableEmailAlerts: true, alertEmail: '', alertThreshold: 100, enableSlack: false },
      },
    });
  }
});

router.get('/vps-stats', async (req, res) => {
  try {
    const [vpsStats, connections, networkStats] = await Promise.all([
      vpsService.getVPSStats(),
      vpsService.getActiveConnections(),
      vpsService.getNetworkStats(),
    ]);
    res.json({
      success: true,
      data: { vps: vpsStats, connections, network: networkStats },
    });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

router.get('/connections', async (req, res) => {
  try {
    const connections = await vpsService.getActiveConnections();
    res.json({ success: true, data: connections });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

router.post('/settings', async (req, res) => {
  try {
    const fs = require('fs');
    const path = require('path');
    const settingsPath = path.join(__dirname, '../../config/settings.json');
    fs.writeFileSync(settingsPath, JSON.stringify(req.body, null, 2));
    res.json({ success: true, data: req.body });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

module.exports = router;
