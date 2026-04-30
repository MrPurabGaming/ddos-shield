import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Activity, Globe, Shield, AlertTriangle, TrendingUp, Radio, Bell } from 'lucide-react';
import { LineChart, Line, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts';
import api from '../services/api.js';
import { getSocket, onEvent, offEvent } from '../services/socket.js';

function Home({ onLogout }) {
  const [stats, setStats] = useState(null);
  const [attacks, setAttacks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);

  useEffect(() => {
    loadData();

    const socket = getSocket();
    if (socket) {
      onEvent('detection_update', (data) => {
        setStats(data.stats);
        if (data.ips) {
          const attackList = data.ips
            .filter((ip) => ip.blocked || ip.threatLevel === 'critical')
            .slice(0, 10)
            .map((ip) => ({
              _id: `${ip.ip}-${Date.now()}`,
              ip: ip.ip,
              type: ip.attacks?.join(', ') || 'Suspicious Activity',
              severity: ip.threatLevel || 'medium',
              timestamp: Date.now(),
              blocked: ip.blocked,
              location: { country: ip.country || 'Unknown' },
            }));
          setAttacks(attackList);
        }
      });

      onEvent('critical_alert', (data) => {
        setNotification({
          type: 'critical',
          message: data.message,
          targets: data.targets,
        });
        setTimeout(() => setNotification(null), 5000);
      });

      onEvent('auto_blocked', (data) => {
        setNotification({
          type: 'block',
          message: `Auto-blocked ${data.ip}`,
          severity: data.threatLevel,
        });
        setTimeout(() => setNotification(null), 3000);
      });
    }

    return () => {
      offEvent('detection_update');
      offEvent('critical_alert');
      offEvent('auto_blocked');
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
        >
          <Shield className="w-12 h-12 text-cyber-400" />
        </motion.div>
      </div>
    );
  }

  const chartData = stats?.trafficChart?.map((value, i) => ({
    time: `${i * 5}s ago`,
    requests: value,
  })).reverse() || [];

  return (
    <div className="p-6 max-w-[1920px] mx-auto">
      {notification && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className={`fixed top-20 right-6 z-50 p-4 rounded-lg shadow-lg max-w-sm ${
            notification.type === 'critical'
              ? 'bg-red-500/90 text-white'
              : 'bg-cyber-500/90 text-neutral-950'
          }`}
        >
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4" />
            <p className="text-sm font-semibold">{notification.message}</p>
          </div>
          {notification.targets && (
            <p className="text-xs mt-1 opacity-90">
              Targets: {notification.targets.join(', ')}
            </p>
          )}
        </motion.div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          icon={<Globe className="w-5 h-5" />}
          label="Total Requests"
          value={stats?.totalRequests?.toLocaleString() || '0'}
          color="blue"
        />
        <StatCard
          icon={<AlertTriangle className="w-5 h-5" />}
          label="Attacks Blocked"
          value={stats?.attacksBlocked?.toLocaleString() || '0'}
          color="red"
        />
        <StatCard
          icon={<TrendingUp className="w-5 h-5" />}
          label="Current Rate"
          value={`${stats?.currentRate || 0}/s`}
          color="amber"
        />
        <StatCard
          icon={<Radio className="w-5 h-5" />}
          label="Active IPs"
          value={stats?.activeIPs?.toLocaleString() || '0'}
          color="emerald"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-panel rounded-xl p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Activity className="w-5 h-5 text-cyber-400" />
            Traffic Analysis
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <Line
                  type="monotone"
                  dataKey="requests"
                  stroke="#00ffaa"
                  strokeWidth={2}
                  dot={false}
                />
                <RechartsTooltip
                  contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #333' }}
                  labelStyle={{ color: '#aaa' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel rounded-xl p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Shield className="w-5 h-5 text-cyber-400" />
            Recent Attacks
          </h3>
          <div className="space-y-3 max-h-64 overflow-y-auto">
            {attacks.length === 0 ? (
              <p className="text-neutral-500 text-sm text-center py-4">No recent attacks</p>
            ) : (
              attacks.map((attack, i) => (
                <motion.div
                  key={attack._id || i}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="p-3 bg-red-500/5 border border-red-500/20 rounded-lg"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-mono text-red-400">{attack.ip}</span>
                    <span className="text-xs text-neutral-500">
                      {new Date(attack.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-400">{attack.type} attack</p>
                </motion.div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, color }) {
  const colors = {
    blue: 'text-blue-400 bg-blue-500/10',
    red: 'text-red-400 bg-red-500/10',
    amber: 'text-amber-400 bg-amber-500/10',
    emerald: 'text-emerald-400 bg-emerald-500/10',
  };

  return (
    <motion.div
      whileHover={{ scale: 1.02 }}
      className="glass-panel rounded-xl p-5"
    >
      <div className="flex items-center gap-3 mb-3">
        <div className={`p-2 rounded-lg ${colors[color]}`}>{icon}</div>
      </div>
      <p className="text-2xl font-bold font-mono">{value}</p>
      <p className="text-sm text-neutral-400 mt-1">{label}</p>
    </motion.div>
  );
}

export default Home;
