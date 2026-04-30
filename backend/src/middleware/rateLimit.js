const rateLimit = require('express-rate-limit');
const Redis = require('ioredis');

const redisClient = process.env.REDIS_HOST ? new Redis({
  host: process.env.REDIS_HOST,
  port: parseInt(process.env.REDIS_PORT || 6379),
  password: process.env.REDIS_PASSWORD || undefined,
  retryStrategy: (times) => {
    if (times > 3) return null;
    return Math.min(times * 100, 2000);
  },
}).on('error', () => {}) : null;

const standardLimiter = rateLimit({
  windowMs: (parseInt(process.env.RATE_LIMIT_WINDOW) || 15) * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX) || 100,
  message: { error: 'Too many requests, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many login attempts. Please try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: false,
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  message: { error: 'API rate limit exceeded.' },
  standardHeaders: true,
  legacyHeaders: false,
});

async function redisRateCheck(ip, key, windowMs = 60000, maxRequests = 60) {
  if (!redisClient) return { allowed: true };
  const redisKey = `ratelimit:${key}:${ip}`;
  const current = await redisClient.incr(redisKey);
  if (current === 1) {
    await redisClient.pexpire(redisKey, windowMs);
  }
  if (current > maxRequests) {
    const ttl = await redisClient.pttl(redisKey);
    return { allowed: false, retryAfter: Math.ceil(ttl / 1000) };
  }
  return { allowed: true };
}

module.exports = {
  standardLimiter,
  authLimiter,
  apiLimiter,
  redisRateCheck,
  redisClient,
};
