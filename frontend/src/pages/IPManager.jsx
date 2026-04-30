import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Search, Plus, Trash2, Shield, Check, X, Globe, AlertTriangle } from 'lucide-react';
import api from '../services/api.js';

function IPManager() {
  const [activeTab, setActiveTab] = useState('blocked');
  const [ipList, setIpList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newIP, setNewIP] = useState({ ip: '', reason: '', duration: '' });

  useEffect(() => {
    loadIPs();
    const interval = setInterval(loadIPs, 10000);
    return () => clearInterval(interval);
  }, [activeTab]);

  async function loadIPs() {
    setLoading(true);
    try {
      const res = await api.get('/admin/ips');
      if (res.data.success) {
        const filtered = res.data.data.filter((ip) =>
          activeTab === 'blocked' ? ip.blocked || ip.status === 'blocked' : ip.whitelisted
        );
        setIpList(filtered);
      }
    } catch (err) {
      console.error('Failed to load IPs:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleBlock() {
    if (!newIP.ip) return;
    try {
      const timeout = newIP.duration ? parseInt(newIP.duration) * 1000 : null;
      await api.post('/admin/block', {
        ip: newIP.ip,
        reason: newIP.reason,
        timeout,
      });
      setShowAddModal(false);
      setNewIP({ ip: '', reason: '', duration: '' });
      loadIPs();
    } catch (err) {
      console.error('Failed to block IP:', err);
    }
  }

  async function handleUnblock(ip) {
    try {
      await api.post('/admin/unblock', { ip });
      loadIPs();
    } catch (err) {
      console.error('Failed to unblock IP:', err);
    }
  }

  async function handleWhitelist(ip) {
    try {
      await api.post('/admin/whitelist', { ip, note: 'Added from dashboard' });
      loadIPs();
    } catch (err) {
      console.error('Failed to whitelist IP:', err);
    }
  }

  async function handleRemoveWhitelist(ip) {
    try {
      await api.post('/admin/unwhitelist', { ip });
      loadIPs();
    } catch (err) {
      console.error('Failed to remove from whitelist:', err);
    }
  }

  const filteredList = ipList.filter(
    (item) =>
      item.ip.includes(search) ||
      (item.country && item.country.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="p-6 max-w-[1920px] mx-auto">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 gap-4">
        <h2 className="text-2xl font-bold">IP Management</h2>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-cyber-500 hover:bg-cyber-400 text-neutral-950 font-semibold rounded-lg transition-colors"
        >
          <Plus className="w-4 h-4" />
          Block IP
        </button>
      </div>

      <div className="flex gap-4 mb-6">
        <button
          onClick={() => setActiveTab('blocked')}
          className={`px-4 py-2 rounded-lg text-sm transition-colors ${
            activeTab === 'blocked'
              ? 'bg-red-500/20 text-red-400'
              : 'bg-white/5 text-neutral-400 hover:bg-white/10'
          }`}
        >
          <Shield className="w-4 h-4 inline mr-2" />
          Blocked IPs
        </button>
        <button
          onClick={() => setActiveTab('whitelisted')}
          className={`px-4 py-2 rounded-lg text-sm transition-colors ${
            activeTab === 'whitelisted'
              ? 'bg-emerald-500/20 text-emerald-400'
              : 'bg-white/5 text-neutral-400 hover:bg-white/10'
          }`}
        >
          <Check className="w-4 h-4 inline mr-2" />
          Whitelisted IPs
        </button>
      </div>

      <div className="mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
          <input
            type="text"
            placeholder="Search by IP or country..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-neutral-500 focus:outline-none focus:border-cyber-400/50"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
          >
            <Shield className="w-8 h-8 text-cyber-400" />
          </motion.div>
        </div>
      ) : (
        <div className="glass-panel rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-neutral-400 border-b border-white/10">
                <th className="p-4">IP Address</th>
                <th className="p-4">Country</th>
                <th className="p-4">Connections</th>
                <th className="p-4">Threat Score</th>
                <th className="p-4">Status</th>
                <th className="p-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center py-8 text-neutral-500">
                    No {activeTab} IPs found
                  </td>
                </tr>
              ) : (
                filteredList.map((item, i) => (
                  <motion.tr
                    key={i}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="border-b border-white/5 hover:bg-white/[0.02]"
                  >
                    <td className="p-4 font-mono text-cyber-400">{item.ip}</td>
                    <td className="p-4 text-neutral-300">
                      <Globe className="w-3.5 h-3.5 inline mr-1.5" />
                      {item.country || 'Unknown'}
                    </td>
                    <td className="p-4 font-mono">{item.connections || 0}</td>
                    <td className="p-4">
                      {item.threatScore && (
                        <span
                          className={`px-2 py-1 rounded text-xs ${
                            item.threatScore > 80
                              ? 'bg-red-500/20 text-red-400'
                              : item.threatScore > 50
                              ? 'bg-amber-500/20 text-amber-400'
                              : 'bg-emerald-500/20 text-emerald-400'
                          }`}
                        >
                          {item.threatScore}%
                        </span>
                      )}
                    </td>
                    <td className="p-4">
                      <span
                        className={`px-2 py-1 rounded text-xs ${
                          item.blocked || item.status === 'blocked'
                            ? 'bg-red-500/20 text-red-400'
                            : 'bg-emerald-500/20 text-emerald-400'
                        }`}
                      >
                        {item.blocked || item.status === 'blocked' ? 'Blocked' : 'Active'}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        {activeTab === 'blocked' ? (
                          <>
                            <button
                              onClick={() => handleWhitelist(item.ip)}
                              className="p-1.5 text-emerald-400 hover:bg-emerald-500/20 rounded transition-colors"
                              title="Whitelist"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleUnblock(item.ip)}
                              className="p-1.5 text-red-400 hover:bg-red-500/20 rounded transition-colors"
                              title="Unblock"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => handleRemoveWhitelist(item.ip)}
                            className="p-1.5 text-red-400 hover:bg-red-500/20 rounded transition-colors"
                            title="Remove from whitelist"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </motion.tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-panel rounded-xl p-6 w-full max-w-md"
          >
            <h3 className="text-lg font-bold mb-4">Block IP Address</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-neutral-400 mb-1.5">IP Address</label>
                <input
                  type="text"
                  value={newIP.ip}
                  onChange={(e) => setNewIP({ ...newIP, ip: e.target.value })}
                  placeholder="192.168.1.1"
                  className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-neutral-500 focus:outline-none focus:border-cyber-400/50"
                />
              </div>
              <div>
                <label className="block text-sm text-neutral-400 mb-1.5">Reason</label>
                <input
                  type="text"
                  value={newIP.reason}
                  onChange={(e) => setNewIP({ ...newIP, reason: e.target.value })}
                  placeholder="Suspicious activity"
                  className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-neutral-500 focus:outline-none focus:border-cyber-400/50"
                />
              </div>
              <div>
                <label className="block text-sm text-neutral-400 mb-1.5">
                  Duration (seconds, empty for permanent)
                </label>
                <input
                  type="number"
                  value={newIP.duration}
                  onChange={(e) => setNewIP({ ...newIP, duration: e.target.value })}
                  placeholder="3600"
                  className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-neutral-500 focus:outline-none focus:border-cyber-400/50"
                />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={handleBlock}
                className="flex-1 py-2.5 bg-red-500 hover:bg-red-400 text-white font-semibold rounded-lg transition-colors"
              >
                Block IP
              </button>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setNewIP({ ip: '', reason: '', duration: '' });
                }}
                className="flex-1 py-2.5 bg-white/5 hover:bg-white/10 text-neutral-300 rounded-lg transition-colors"
              >
                Cancel
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

export default IPManager;
