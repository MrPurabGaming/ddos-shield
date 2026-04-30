import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, Globe, Shield, Activity, BarChart3, PieChart } from 'lucide-react';
import Chart from '../components/Chart.jsx';
import api from '../services/api.js';

function Analytics() {
  const [timeRange, setTimeRange] = useState('24h');
  const [stats, setStats] = useState(null);
  const [topIPs, setTopIPs] = useState([]);
  const [attackTypes, setAttackTypes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAnalytics();
  }, [timeRange]);

  async function loadAnalytics() {
    setLoading(true);
    try {
      const [statsRes, ipsRes, typesRes] = await Promise.all([
        api.get(`/admin/stats?range=${timeRange}`),
        api.get('/admin/top-ips'),
        api.get('/admin/attack-types'),
      ]);

      if (statsRes.data.success) setStats(statsRes.data.data);
      if (ipsRes.data.success) setTopIPs(ipsRes.data.data);
      if (typesRes.data.success) setAttackTypes(typesRes.data.data);
    } catch (err) {
      console.error('Failed to load analytics:', err);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
        >
          <Activity className="w-12 h-12 text-cyber-400" />
        </motion.div>
      </div>
    );
  }

  const trafficData = stats?.trafficChart?.map((value, i) => ({
    time: `${i * 5}s`,
    value,
  })) || [];

  return (
    <div className="p-6 max-w-[1920px] mx-auto">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 gap-4">
        <h2 className="text-2xl font-bold">Analytics</h2>
        <div className="flex items-center gap-2">
          {['1h', '24h', '7d', '30d'].map((range) => (
            <button
              key={range}
              onClick={() => setTimeRange(range)}
              className={`px-3 py-1.5 text-xs rounded-lg transition-colors ${
                timeRange === range
                  ? 'bg-cyber-500/20 text-cyber-400'
                  : 'bg-white/5 text-neutral-400 hover:bg-white/10'
              }`}
            >
              {range}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="glass-panel rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400">
              <Globe className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-bold font-mono">{stats?.totalRequests?.toLocaleString() || 0}</p>
          <p className="text-sm text-neutral-400 mt-1">Total Requests</p>
        </div>

        <div className="glass-panel rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 rounded-lg bg-red-500/10 text-red-400">
              <Shield className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-bold font-mono">{stats?.attacksBlocked?.toLocaleString() || 0}</p>
          <p className="text-sm text-neutral-400 mt-1">Attacks Blocked</p>
        </div>

        <div className="glass-panel rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-bold font-mono">{stats?.avgRate || 0}/s</p>
          <p className="text-sm text-neutral-400 mt-1">Avg Rate</p>
        </div>

        <div className="glass-panel rounded-xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400">
              <Activity className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-bold font-mono">{stats?.uniqueIPs?.toLocaleString() || 0}</p>
          <p className="text-sm text-neutral-400 mt-1">Unique IPs</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="glass-panel rounded-xl p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-cyber-400" />
            Traffic Overview
          </h3>
          <Chart data={trafficData} type="area" color="#00ffaa" />
        </div>

        <div className="glass-panel rounded-xl p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <PieChart className="w-5 h-5 text-cyber-400" />
            Attack Types
          </h3>
          <div className="space-y-3">
            {attackTypes.map((type, i) => (
              <div key={i} className="flex items-center justify-between">
                <span className="text-sm text-neutral-300">{type.name}</span>
                <div className="flex items-center gap-3">
                  <div className="w-32 h-2 bg-white/5 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-cyber-400 rounded-full"
                      style={{ width: `${type.percentage}%` }}
                    />
                  </div>
                  <span className="text-xs text-neutral-400 w-12 text-right">{type.count}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="glass-panel rounded-xl p-6">
        <h3 className="text-lg font-semibold mb-4">Top Offending IPs</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-neutral-400 border-b border-white/10">
                <th className="pb-3 font-medium">IP Address</th>
                <th className="pb-3 font-medium">Requests</th>
                <th className="pb-3 font-medium">Attacks</th>
                <th className="pb-3 font-medium">Location</th>
                <th className="pb-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {topIPs.map((ip, i) => (
                <motion.tr
                  key={i}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.05 }}
                  className="border-b border-white/5"
                >
                  <td className="py-3 font-mono text-cyber-400">{ip.ip}</td>
                  <td className="py-3 font-mono">{ip.requests?.toLocaleString()}</td>
                  <td className="py-3 font-mono text-red-400">{ip.attacks}</td>
                  <td className="py-3 text-neutral-400">{ip.location || 'Unknown'}</td>
                  <td className="py-3">
                    {ip.blocked ? (
                      <span className="text-xs px-2 py-1 bg-red-500/20 text-red-400 rounded">
                        Blocked
                      </span>
                    ) : (
                      <span className="text-xs px-2 py-1 bg-emerald-500/20 text-emerald-400 rounded">
                        Active
                      </span>
                    )}
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default Analytics;
