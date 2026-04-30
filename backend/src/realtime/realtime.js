const socketAuth = require('./socket');
const detector = require('../core/detector');
const analyzer = require('../core/analyzer');
const aiEngine = require('../core/aiEngine');
const geoService = require('../services/geo.service');
const firewall = require('../core/firewall');
const ipService = require('../services/ip.service');
const vpsService = require('../services/vps.service');

let io = null;
let detectionInterval = null;
const settings = {
  autoBlockEnabled: process.env.AUTO_BLOCK_ENABLED === 'true',
  aiDetectionEnabled: process.env.AI_DETECTION_ENABLED === 'true',
  anomalyThreshold: parseInt(process.env.ANOMALY_THRESHOLD) || 60,
  criticalThreshold: parseInt(process.env.CRITICAL_THRESHOLD) || 85,
  detectionInterval: parseInt(process.env.DETECTION_INTERVAL) || 2500,
  maxConnectionsPerIP: parseInt(process.env.MAX_CONNECTIONS_PER_IP) || 100,
  synFloodThreshold: parseInt(process.env.SYN_FLOOD_THRESHOLD) || 50,
  udpFloodThreshold: parseInt(process.env.UDP_FLOOD_THRESHOLD) || 200,
  scanThreshold: parseInt(process.env.SCAN_THRESHOLD) || 20,
  mode: 'active',
};

function initRealtime(server) {
  io = require('socket.io')(server, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:3000',
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  io.use(socketAuth);

  io.on('connection', (socket) => {
    console.log('[Socket] Client connected:', socket.id, socket.user?.username || 'anonymous');

    socket.emit('settings', settings);
    socket.emit('initial_data', getCurrentState());

    socket.on('update_settings', (newSettings) => {
      if (!socket.user) return;
      Object.assign(settings, newSettings);
      io.emit('settings', settings);
    });

    socket.on('block_ip', async (data) => {
      if (!socket.user) return;
      const { ip, reason, timeout } = data;
      await firewall.blockIP(ip, timeout);
      ipService.addToBlacklist({ ip, reason, createdBy: socket.user.id });
      io.emit('ip_blocked', { ip, reason, by: socket.user.username });
    });

    socket.on('unblock_ip', async (data) => {
      if (!socket.user) return;
      const { ip } = data;
      await firewall.unblockIP(ip);
      ipService.removeFromBlacklist(ip);
      io.emit('ip_unblocked', { ip, by: socket.user.username });
    });

    socket.on('disconnect', () => {
      console.log('[Socket] Client disconnected:', socket.id);
    });
  });

  startDetectionLoop();
  console.log('[Realtime] Socket.IO initialized with detection loop');
}

function getCurrentState() {
  const history = detector.getHistory();
  const lastStats = detector.getLastStats();
  return {
    history: history.slice(-60),
    lastStats,
    settings,
    timestamp: Date.now(),
  };
}

async function startDetectionLoop() {
  if (detectionInterval) return;

  detectionInterval = setInterval(async () => {
    try {
      const { analysis, stats } = await detector.runDetectionCycle(settings);
      const threatResults = analyzer.analyzeThreats(analysis, settings);
      const globalStats = analyzer.getGlobalStats(threatResults);

      const blockedIPs = await firewall.getBlockedIPs();
      const blockedCount = blockedIPs.length;

      const ipData = [];
      for (const t of threatResults.slice(0, 50)) {
        const geo = geoService.lookupIP(t.ip);
        ipData.push({
          ip: t.ip,
          country: geo.country,
          countryCode: geo.countryCode,
          coordinates: geoService.getCoordinates(geo.countryCode),
          connections: t.connections,
          threatScore: t.threatScore,
          threatLevel: t.threatLevel,
          anomalyScore: t.anomalyScore,
          isAnomalous: t.isAnomalous,
          attacks: t.attacks,
          status: t.threatLevel === 'critical' ? 'critical' : t.shouldAutoBlock ? 'blocked' : 'active',
          blocked: blockedIPs.includes(t.ip) || t.shouldAutoBlock,
          whitelisted: ipService.isWhitelisted(t.ip),
          timestamp: Date.now(),
        });

        if (settings.autoBlockEnabled && t.shouldAutoBlock && !ipService.isWhitelisted(t.ip)) {
          const existing = ipService.isBlacklisted(t.ip);
          if (!existing && !blockedIPs.includes(t.ip)) {
            await firewall.blockIP(t.ip, 3600);
            ipService.addToBlacklist({
              ip: t.ip,
              reason: `Auto-block: ${t.attacks.join(', ')}`,
              threatScore: t.threatScore,
              threatLevel: t.threatLevel,
              country: geo.country,
              createdBy: 'system',
              expiresAt: Date.now() + 3600 * 1000,
            });
            io?.emit('auto_blocked', {
              ip: t.ip,
              threatLevel: t.threatLevel,
              attacks: t.attacks,
              country: geo.country,
            });
          }
        }
      }

      const geoData = geoService.aggregateByCountry(ipData);
      const aiGlobal = aiEngine.analyzeGlobal(settings);

      const vpsStats = await vpsService.getVPSStats().catch(() => null);

      const payload = {
        stats: globalStats,
        connections: stats,
        ips: ipData,
        geo: geoData,
        ai: aiGlobal,
        blockedCount,
        vps: vpsStats,
        timestamp: Date.now(),
      };

      io?.emit('detection_update', payload);

      if (threatResults.some((t) => t.threatLevel === 'critical')) {
        io?.emit('critical_alert', {
          message: 'Critical threat detected!',
          targets: threatResults.filter((t) => t.threatLevel === 'critical').map((t) => t.ip),
          timestamp: Date.now(),
        });
      }
    } catch (e) {
      console.error('[Realtime] Detection error:', e.message);
    }
  }, settings.detectionInterval);
}

function stopDetectionLoop() {
  if (detectionInterval) {
    clearInterval(detectionInterval);
    detectionInterval = null;
  }
}

function getIO() {
  return io;
}

function getSettings() {
  return { ...settings };
}

function updateSettings(newSettings) {
  Object.assign(settings, newSettings);
  io?.emit('settings', settings);
}

module.exports = {
  initRealtime,
  getCurrentState,
  startDetectionLoop,
  stopDetectionLoop,
  getIO,
  getSettings,
  updateSettings,
};
