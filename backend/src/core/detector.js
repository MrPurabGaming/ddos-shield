const { spawn } = require('child_process');

let detecting = false;
let intervalHandle = null;
let lastStats = {};
let currentConnections = new Map();
let connectionHistory = [];
const MAX_HISTORY = 300;

function parseSSOutput(output) {
  const connections = [];
  const lines = output.split('\n');
  for (const line of lines) {
    const parts = line.trim().split(/\s+/);
    if (parts.length >= 5) {
      const state = parts[0];
      const local = parts[4];
      const remote = parts[5];
      if (remote && remote !== 'local') {
        const ipMatch = remote.match(/^(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})/);
        if (ipMatch) {
          connections.push({
            state,
            local,
            remote,
            ip: ipMatch[1],
            port: remote.split(':')[1] || '0',
          });
        }
      }
    }
  }
  return connections;
}

function aggregateByIP(connections) {
  const ipMap = new Map();
  for (const conn of connections) {
    if (!ipMap.has(conn.ip)) {
      ipMap.set(conn.ip, {
        ip: conn.ip,
        connections: 0,
        synCount: 0,
        udpCount: 0,
        states: {},
        ports: new Set(),
        timestamps: [],
      });
    }
    const entry = ipMap.get(conn.ip);
    entry.connections++;
    entry.states[conn.state] = (entry.states[conn.state] || 0) + 1;
    entry.ports.add(conn.port);
    entry.timestamps.push(Date.now());

    if (conn.state === 'SYN-SENT' || conn.state === 'SYN-RECV') {
      entry.synCount++;
    }
    if (conn.state === 'ESTAB') {
      entry.udpCount += 0;
    }
  }
  return ipMap;
}

function detectSYNFlood(ipEntry, threshold = 50) {
  return ipEntry.synCount > threshold;
}

function detectUDPFlood(ipEntry, threshold = 200) {
  return ipEntry.connections > threshold && ipEntry.states['UNCONN'] > threshold * 0.5;
}

function detectPortScan(ipEntry, threshold = 20) {
  return ipEntry.ports.size > threshold;
}

function detectHighConnections(ipEntry, threshold = 100) {
  return ipEntry.connections > threshold;
}

function detectTimeWaitAbuse(ipEntry) {
  const twCount = ipEntry.states['TIME-WAIT'] || 0;
  return twCount > ipEntry.connections * 0.8 && twCount > 50;
}

function analyzeIPs(ipMap, config = {}) {
  const results = [];
  const synThreshold = config.synFloodThreshold || 50;
  const udpThreshold = config.udpFloodThreshold || 200;
  const scanThreshold = config.scanThreshold || 20;
  const connThreshold = config.maxConnectionsPerIP || 100;

  for (const [ip, entry] of ipMap) {
    const attacks = [];
    let threatScore = 0;

    if (detectSYNFlood(entry, synThreshold)) {
      attacks.push('syn_flood');
      threatScore += 40;
    }
    if (detectUDPFlood(entry, udpThreshold)) {
      attacks.push('udp_flood');
      threatScore += 35;
    }
    if (detectPortScan(entry, scanThreshold)) {
      attacks.push('port_scan');
      threatScore += 25;
    }
    if (detectHighConnections(entry, connThreshold)) {
      attacks.push('high_connections');
      threatScore += 20;
    }
    if (detectTimeWaitAbuse(entry)) {
      attacks.push('timewait_abuse');
      threatScore += 15;
    }

    results.push({
      ip,
      connections: entry.connections,
      synCount: entry.synCount,
      uniquePorts: entry.ports.size,
      states: entry.states,
      attacks,
      threatScore: Math.min(threatScore, 100),
    });
  }

  return results.sort((a, b) => b.threatScore - a.threatScore);
}

async function collectConnections() {
  return new Promise((resolve) => {
    const proc = spawn('ss', ['-tunap'], { stdio: ['pipe', 'pipe', 'pipe'] });
    let output = '';
    proc.stdout.on('data', (data) => { output += data.toString(); });
    proc.stderr.on('data', () => {});
    proc.on('close', () => {
      const connections = parseSSOutput(output);
      resolve(connections);
    });
    proc.on('error', () => {
      resolve([]);
    });
  });
}

async function runDetectionCycle(config = {}) {
  const connections = await collectConnections();
  const ipMap = aggregateByIP(connections);
  const analysis = analyzeIPs(ipMap, config);

  const stats = {
    totalConnections: connections.length,
    uniqueIPs: ipMap.size,
    timestamp: Date.now(),
    synFloods: analysis.filter((a) => a.attacks.includes('syn_flood')).length,
    udpFloods: analysis.filter((a) => a.attacks.includes('udp_flood')).length,
    portScans: analysis.filter((a) => a.attacks.includes('port_scan')).length,
    highConnIPs: analysis.filter((a) => a.attacks.includes('high_connections')).length,
  };

  connectionHistory.push(stats);
  if (connectionHistory.length > MAX_HISTORY) {
    connectionHistory = connectionHistory.slice(-MAX_HISTORY);
  }

  lastStats = stats;
  currentConnections = ipMap;

  return { analysis, stats, connections: connections.length };
}

function getHistory() {
  return connectionHistory;
}

function getLastStats() {
  return lastStats;
}

function getCurrentConnections() {
  return currentConnections;
}

module.exports = {
  runDetectionCycle,
  getHistory,
  getLastStats,
  getCurrentConnections,
  parseSSOutput,
  aggregateByIP,
  analyzeIPs,
  detectSYNFlood,
  detectUDPFlood,
  detectPortScan,
  detectHighConnections,
  detectTimeWaitAbuse,
};
