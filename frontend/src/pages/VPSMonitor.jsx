import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Server, Cpu, MemoryStick, HardDrive, Network, Activity } from 'lucide-react';
import api from '../services/api.js';
import { getSocket, onEvent, offEvent } from '../services/socket.js';

function VPSMonitor() {
  const [vpsStats, setVpsStats] = useState(null);
  const [connections, setConnections] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();

    const socket = getSocket();
    if (socket) {
      onEvent('detection_update', (data) => {
        if (data.vps) {
          setVpsStats(data.vps);
        }
      });
    }

    const interval = setInterval(loadStats, 5000);
    return () => {
      clearInterval(interval);
      offEvent('detection_update');
    };
  }, []);

  async function loadStats() {
    try {
      const [vpsRes, connRes] = await Promise.all([
        api.get('/admin/vps-stats'),
        api.get('/admin/connections'),
      ]);
      if (vpsRes.data.success) {
        setVpsStats(vpsRes.data.data);
      }
      if (connRes.data.success) {
        setConnections(connRes.data.data);
      }
    } catch (err) {
      console.error('Failed to load VPS stats:', err);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}>
          <Server className="w-12 h-12 text-cyber-400" />
        </motion.div>
      </div>
    );
  }

  const vps = vpsStats?.vps || {};
  const memPercent = parseFloat(vps.memory?.percent) || 0;
  const diskPercent = parseFloat(vps.disk?.percent) || 0;
  const cpuUsage = vps.loadAvg?.[0] || 0;

  return (
    <div className="p-6 max-w-[1920px] mx-auto">
      <h2 className="text-2xl font-bold mb-6">VPS Monitor</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="glass-panel rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400">
              <Server className="w-5 h-5" />
            </div>
          </div>
          <p className="text-sm text-neutral-400 mb-1">Hostname</p>
          <p className="text-lg font-bold font-mono">{vps.hostname || 'N/A'}</p>
        </div>

        <div className="glass-panel rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className={`p-2 rounded-lg ${memPercent > 80 ? 'bg-red-500/10 text-red-400' : 'bg-emerald-500/10 text-emerald-400'}`}>
              <MemoryStick className="w-5 h-5" />
            </div>
          </div>
          <p className="text-sm text-neutral-400 mb-1">Memory Usage</p>
          <p className="text-2xl font-bold font-mono">{memPercent}%</p>
          <div className="w-full h-1.5 bg-white/5 rounded-full mt-2">
            <div className={`h-full rounded-full ${memPercent > 80 ? 'bg-red-400' : 'bg-emerald-400'}`} style={{ width: `${memPercent}%` }} />
          </div>
        </div>

        <div className="glass-panel rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className={`p-2 rounded-lg ${diskPercent > 80 ? 'bg-red-500/10 text-red-400' : 'bg-amber-500/10 text-amber-400'}`}>
              <HardDrive className="w-5 h-5" />
            </div>
          </div>
          <p className="text-sm text-neutral-400 mb-1">Disk Usage</p>
          <p className="text-2xl font-bold font-mono">{diskPercent}%</p>
          <div className="w-full h-1.5 bg-white/5 rounded-full mt-2">
            <div className={`h-full rounded-full ${diskPercent > 80 ? 'bg-red-400' : 'bg-amber-400'}`} style={{ width: `${diskPercent}%` }} />
          </div>
        </div>

        <div className="glass-panel rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className={`p-2 rounded-lg ${cpuUsage > (vps.cpus || 1) ? 'bg-red-500/10 text-red-400' : 'bg-cyber-500/10 text-cyber-400'}`}>
              <Cpu className="w-5 h-5" />
            </div>
          </div>
          <p className="text-sm text-neutral-400 mb-1">Load Average</p>
          <p className="text-2xl font-bold font-mono">{cpuUsage.toFixed(2)}</p>
          <p className="text-xs text-neutral-500 mt-1">{vps.cpus || 0} CPU(s)</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="glass-panel rounded-xl p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Network className="w-5 h-5 text-cyber-400" />
            Network Traffic
          </h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-neutral-400 mb-1">RX (Received)</p>
              <p className="text-xl font-bold font-mono">
                {formatBytes(vps.network?.rxBytes || 0)}
              </p>
            </div>
            <div>
              <p className="text-xs text-neutral-400 mb-1">TX (Transmitted)</p>
              <p className="text-xl font-bold font-mono">
                {formatBytes(vps.network?.txBytes || 0)}
              </p>
            </div>
          </div>
        </div>

        <div className="glass-panel rounded-xl p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Activity className="w-5 h-5 text-cyber-400" />
            System Info
          </h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-neutral-400">Platform</span>
              <span className="font-mono">{vps.platform || 'N/A'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-400">Architecture</span>
              <span className="font-mono">{vps.arch || 'N/A'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-400">Uptime</span>
              <span className="font-mono">{formatUptime(vps.uptime || 0)}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="glass-panel rounded-xl p-6">
        <h3 className="text-lg font-semibold mb-4">Top Connections</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-neutral-400 border-b border-white/10">
                <th className="p-3">IP Address</th>
                <th className="p-3">Connections</th>
              </tr>
            </thead>
            <tbody>
              {connections.length === 0 ? (
                <tr>
                  <td colSpan="2" className="text-center py-4 text-neutral-500">
                    No active connections
                  </td>
                </tr>
              ) : (
                connections.slice(0, 20).map((conn, i) => (
                  <motion.tr
                    key={i}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="border-b border-white/5"
                  >
                    <td className="p-3 font-mono text-cyber-400">{conn.ip}</td>
                    <td className="p-3 font-mono">{conn.count}</td>
                  </motion.tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatUptime(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${days}d ${hours}h ${minutes}m`;
}

export default VPSMonitor;
