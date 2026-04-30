const detector = require('./detector');

const ipHistory = new Map();
const MAX_HISTORY_PER_IP = 60;
const GLOBAL_HISTORY_WINDOW = 300;
let globalHistory = [];

function entropy(values) {
  const total = values.reduce((sum, v) => sum + v, 0);
  if (total === 0) return 0;
  let ent = 0;
  for (const v of values) {
    if (v > 0) {
      const p = v / total;
      ent -= p * Math.log2(p);
    }
  }
  return ent;
}

function computeConnectionSpike(ip, currentConnections, history) {
  if (history.length < 2) return 0;
  const prevAvg = history.reduce((sum, h) => sum + h.connections, 0) / history.length;
  if (prevAvg === 0) return currentConnections > 10 ? 10 : currentConnections;
  const spikeRatio = (currentConnections - prevAvg) / prevAvg;
  return Math.min(Math.max(spikeRatio * 10, 0), 20);
}

function computeSYNRate(ip, synCount, connections) {
  if (connections === 0) return 0;
  const synRate = synCount / connections;
  return Math.min(synRate * 15, 25);
}

function computePortRandomness(uniquePorts, connections) {
  if (connections === 0) return 0;
  const portRatio = uniquePorts / connections;
  const randomness = portRatio * 10;
  return Math.min(randomness, 15);
}

function computeStateEntropy(states) {
  const values = Object.values(states);
  if (values.length < 2) return 0;
  const ent = entropy(values);
  return Math.min(ent * 3, 15);
}

function computeTimePattern(history) {
  if (history.length < 3) return 0;
  const intervals = [];
  for (let i = 1; i < history.length; i++) {
    intervals.push(history[i].timestamp - history[i - 1].timestamp);
  }
  if (intervals.length < 2) return 0;
  const avg = intervals.reduce((sum, v) => sum + v, 0) / intervals.length;
  const variance = intervals.reduce((sum, v) => sum + Math.pow(v - avg, 2), 0) / intervals.length;
  const regularity = Math.sqrt(variance);
  if (regularity < 100) {
    return Math.min((100 - regularity) / 5, 10);
  }
  return 0;
}

function analyzeIP(data, config = {}) {
  const { ip, connections, synCount, uniquePorts, states } = data;
  const threshold = config.anomalyThreshold || 60;

  let history = ipHistory.get(ip);
  if (!history) {
    history = [];
    ipHistory.set(ip, history);
  }

  const record = {
    timestamp: Date.now(),
    connections: connections || 0,
    synCount: synCount || 0,
    uniquePorts: uniquePorts || 0,
  };
  history.push(record);
  if (history.length > MAX_HISTORY_PER_IP) {
    history.shift();
  }

  const connectionSpike = computeConnectionSpike(ip, connections || 0, history);
  const synRate = computeSYNRate(ip, synCount || 0, connections || 1);
  const randomness = computePortRandomness(uniquePorts || 0, connections || 1);
  const stateEnt = computeStateEntropy(states || {});
  const timePattern = computeTimePattern(history);

  const anomalyScore = Math.min(
    Math.round(
      connectionSpike * 0.5 +
      synRate * 1.2 +
      randomness * 0.8 +
      stateEnt * 0.6 +
      timePattern * 0.4
    ),
    100
  );

  const isAnomalous = anomalyScore >= threshold;

  return {
    ip,
    anomalyScore,
    isAnomalous,
    factors: {
      connectionSpike: Math.round(connectionSpike * 100) / 100,
      synRate: Math.round(synRate * 100) / 100,
      portRandomness: Math.round(randomness * 100) / 100,
      stateEntropy: Math.round(stateEnt * 100) / 100,
      timePattern: Math.round(timePattern * 100) / 100,
    },
    historyLength: history.length,
    timestamp: Date.now(),
  };
}

function analyzeGlobal(config = {}) {
  const threshold = config.anomalyThreshold || 60;
  const criticalThreshold = config.criticalThreshold || 85;

  const activeIPs = ipHistory.size;
  const recentRecords = [];
  const now = Date.now();

  for (const [ip, history] of ipHistory) {
    const recent = history.filter((h) => now - h.timestamp < 60000);
    if (recent.length > 0) {
      recentRecords.push({ ip, records: recent });
    }
  }

  const totalConnections = recentRecords.reduce((sum, r) => sum + r.records[r.records.length - 1].connections, 0);
  const avgConnections = recentRecords.length > 0 ? totalConnections / recentRecords.length : 0;

  const anomalyCounts = {
    low: 0,
    medium: 0,
    high: 0,
    critical: 0,
  };

  for (const r of recentRecords) {
    const lastConn = r.records[r.records.length - 1].connections;
    const lastSyn = r.records[r.records.length - 1].synCount;
    const result = analyzeIP(
      { ip: r.ip, connections: lastConn, synCount: lastSyn, uniquePorts: 0, states: {} },
      config
    );
    if (result.anomalyScore < 35) anomalyCounts.low++;
    else if (result.anomalyScore < threshold) anomalyCounts.medium++;
    else if (result.anomalyScore < criticalThreshold) anomalyCounts.high++;
    else anomalyCounts.critical++;
  }

  return {
    activeIPs,
    totalConnections,
    avgConnections: Math.round(avgConnections * 100) / 100,
    anomalyDistribution: anomalyCounts,
    totalAnomalies: anomalyCounts.medium + anomalyCounts.high + anomalyCounts.critical,
    timestamp: now,
  };
}

function cleanup(maxAge = 300000) {
  const now = Date.now();
  for (const [ip, history] of ipHistory) {
    const fresh = history.filter((h) => now - h.timestamp < maxAge);
    if (fresh.length === 0) {
      ipHistory.delete(ip);
    } else {
      ipHistory.set(ip, fresh);
    }
  }
}

function getIPHistory(ip) {
  return ipHistory.get(ip) || [];
}

function getAllHistory() {
  const result = {};
  for (const [ip, history] of ipHistory) {
    result[ip] = history;
  }
  return result;
}

module.exports = {
  analyzeIP,
  analyzeGlobal,
  cleanup,
  getIPHistory,
  getAllHistory,
  computeConnectionSpike,
  computeSYNRate,
  computePortRandomness,
  computeStateEntropy,
  computeTimePattern,
};
