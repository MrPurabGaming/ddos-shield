import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Search, Filter, Download, Trash2 } from 'lucide-react';
import api from '../services/api.js';

function Logs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ action: '', ip: '', limit: 100 });
  const [search, setSearch] = useState('');

  useEffect(() => {
    loadLogs();
  }, [filter]);

  async function loadLogs() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filter.action) params.append('action', filter.action);
      if (filter.ip) params.append('ip', filter.ip);
      params.append('limit', filter.limit);

      const res = await api.get(`/admin/logs?${params.toString()}`);
      if (res.data.success) {
        setLogs(res.data.data);
      }
    } catch (err) {
      console.error('Failed to load logs:', err);
    } finally {
      setLoading(false);
    }
  }

  function handleExport() {
    const csv = [
      ['Timestamp', 'Action', 'IP', 'Details', 'User'],
      ...logs.map((l) => [
        new Date(l.timestamp).toISOString(),
        l.action,
        l.ip || '',
        l.details || '',
        l.user || '',
      ]),
    ]
      .map((row) => row.join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `logs-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const actionColors = {
    block: 'bg-red-500/20 text-red-400',
    unblock: 'bg-emerald-500/20 text-emerald-400',
    whitelist: 'bg-blue-500/20 text-blue-400',
    unwhitelist: 'bg-blue-500/20 text-blue-400',
    login: 'bg-cyber-500/20 text-cyber-400',
    logout: 'bg-neutral-500/20 text-neutral-400',
  };

  return (
    <div className="p-6 max-w-[1920px] mx-auto">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 gap-4">
        <h2 className="text-2xl font-bold">System Logs</h2>
        <button
          onClick={handleExport}
          className="flex items-center gap-2 px-3 py-2 glass-card hover:bg-white/10 rounded-lg text-sm transition-colors"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
          <input
            type="text"
            placeholder="Search logs..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-neutral-500 focus:outline-none focus:border-cyber-400/50"
          />
        </div>

        <select
          value={filter.action}
          onChange={(e) => setFilter({ ...filter, action: e.target.value })}
          className="px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:border-cyber-400/50"
        >
          <option value="">All Actions</option>
          <option value="block">Block</option>
          <option value="unblock">Unblock</option>
          <option value="whitelist">Whitelist</option>
          <option value="unwhitelist">Unwhitelist</option>
          <option value="login">Login</option>
          <option value="logout">Logout</option>
        </select>

        <select
          value={filter.limit}
          onChange={(e) => setFilter({ ...filter, limit: parseInt(e.target.value) })}
          className="px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:border-cyber-400/50"
        >
          <option value={50}>50 entries</option>
          <option value={100}>100 entries</option>
          <option value={500}>500 entries</option>
          <option value={1000}>1000 entries</option>
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
          >
            <Trash2 className="w-8 h-8 text-cyber-400" />
          </motion.div>
        </div>
      ) : (
        <div className="glass-panel rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-neutral-400 border-b border-white/10">
                  <th className="p-4">Timestamp</th>
                  <th className="p-4">Action</th>
                  <th className="p-4">IP Address</th>
                  <th className="p-4">Details</th>
                  <th className="p-4">User</th>
                </tr>
              </thead>
              <tbody>
                {logs
                  .filter(
                    (log) =>
                      !search ||
                      log.ip?.includes(search) ||
                      log.action?.toLowerCase().includes(search.toLowerCase()) ||
                      log.details?.toLowerCase().includes(search.toLowerCase())
                  )
                  .map((log, i) => (
                    <motion.tr
                      key={i}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="border-b border-white/5 hover:bg-white/[0.02]"
                    >
                      <td className="p-4 text-neutral-400 font-mono text-xs">
                        {new Date(log.timestamp).toLocaleString()}
                      </td>
                      <td className="p-4">
                        <span
                          className={`px-2 py-1 rounded text-xs ${
                            actionColors[log.action] || 'bg-neutral-500/20 text-neutral-400'
                          }`}
                        >
                          {log.action}
                        </span>
                      </td>
                      <td className="p-4 font-mono text-cyber-400">{log.ip || '-'}</td>
                      <td className="p-4 text-neutral-300">{log.details || '-'}</td>
                      <td className="p-4 text-neutral-400">{log.user || 'system'}</td>
                    </motion.tr>
                  ))}
              </tbody>
            </table>
          </div>
          {logs.length === 0 && (
            <div className="text-center py-8 text-neutral-500">No logs found</div>
          )}
        </div>
      )}
    </div>
  );
}

export default Logs;
