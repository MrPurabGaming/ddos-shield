require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const compression = require('compression');
const path = require('path');

const { standardLimiter } = require('../middleware/rateLimit');
const authRoutes = require('../routes/auth.routes');
const adminRoutes = require('../routes/admin.routes');
const { initRealtime } = require('../realtime/realtime');
const firewall = require('../core/firewall');
const geoService = require('../services/geo.service');
const { initAdmin } = require('../services/auth.service');

const PORT = process.env.PORT || 3000;
const app = express();
const server = http.createServer(app);

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      connectSrc: ["'self'", 'ws:', 'wss:'],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'blob:'],
    },
  },
}));

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));

app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser(process.env.COOKIE_SECRET || 'cookie-secret'));
app.use(standardLimiter);

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: Date.now(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
  });
});

app.use((err, req, res, next) => {
  console.error('[Server] Error:', err);
  res.status(err.status || 500).json({
    success: false,
    error: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
  });
});

async function start() {
  try {
    await firewall.init();
    await firewall.ensureIptablesRule();
    geoService.initGeoIP();
    initAdmin();
    initRealtime(server);

    server.listen(PORT, () => {
      console.log(`[Server] DDoS Shield running on port ${PORT}`);
      console.log(`[Server] Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`[Server] Firewall: ${firewall.isInitialized() ? 'Initialized' : 'Not available (needs root)'}`);
    });
  } catch (e) {
    console.error('[Server] Startup failed:', e);
    process.exit(1);
  }
}

start();
