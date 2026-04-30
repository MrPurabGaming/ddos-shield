const os = require('os');
const { exec } = require('./utils/exec');

async function getVPSStats() {
  const stats = {
    hostname: os.hostname(),
    platform: os.platform(),
    arch: os.arch(),
    uptime: os.uptime(),
    loadAvg: os.loadavg(),
    cpus: os.cpus().length,
    memory: {
      total: os.totalmem(),
      free: os.freemem(),
      used: os.totalmem() - os.freemem(),
      percent: ((os.totalmem() - os.freemem()) / os.totalmem() * 100).toFixed(1),
    },
    network: {},
    disk: {},
    interfaces: os.networkInterfaces(),
  };

  try {
    const [rx, tx] = await Promise.all([
      exec("cat /proc/net/dev | grep -v lo | awk '{sum+=$2} END {print sum}'").catch(() => '0'),
      exec("cat /proc/net/dev | grep -v lo | awk '{sum+=$10} END {print sum}'").catch(() => '0'),
    ]);
    stats.network = {
      rxBytes: parseInt(rx.trim()) || 0,
      txBytes: parseInt(tx.trim()) || 0,
    };
  } catch (e) {
    stats.network = { rxBytes: 0, txBytes: 0 };
  }

  try {
    const disk = await exec("df -B1 / | tail -1 | awk '{print $2,$3,$4}'").catch(() => '0 0 0');
    const [total, used, free] = disk.trim().split(' ').map(Number);
    stats.disk = {
      total,
      used,
      free,
      percent: total ? ((used / total) * 100).toFixed(1) : 0,
    };
  } catch (e) {
    stats.disk = { total: 0, used: 0, free: 0, percent: 0 };
  }

  return stats;
}

async function getActiveConnections() {
  try {
    const out = await exec("ss -tan | grep -v LISTEN | awk '{print $5}' | cut -d: -f1 | sort | uniq -c | sort -rn").catch(() => '');
    return out.trim().split('\n').filter(Boolean).map((line) => {
      const [count, ip] = line.trim().split(/\s+/);
      return { ip, count: parseInt(count) || 0 };
    }).slice(0, 50);
  } catch (e) {
    return [];
  }
}

async function getNetworkStats() {
  try {
    const out = await exec("cat /proc/net/snmp | grep '^Tcp:' | tail -1").catch(() => '');
    const parts = out.trim().split(/\s+/);
    return {
      currEstab: parseInt(parts[9]) || 0,
      attempts: parseInt(parts[6]) || 0,
      inSegs: parseInt(parts[10]) || 0,
      outSegs: parseInt(parts[11]) || 0,
    };
  } catch (e) {
    return { currEstab: 0, attempts: 0, inSegs: 0, outSegs: 0 };
  }
}

module.exports = { getVPSStats, getActiveConnections, getNetworkStats };
