import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, Filter, Search, Download, RefreshCw } from 'lucide-react';
import AttackCard from '../components/AttackCard.jsx';
import api from '../services/api.js';

function Attacks() {
  const [attacks, setAttacks] = useState([]);
  const [filteredAttacks, setFilteredAttacks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    loadAttacks();
    const interval = setInterval(loadAttacks, 10000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    filterAttacks();
  }, [attacks, filter, search]);

  async function loadAttacks() {
    try {
      const res = await api.get('/admin/attacks?limit=100');
      if (res.data.success) {
        setAttacks(res.data.data);
      }
    } catch (err) {
      console.error('Failed to load attacks:', err);
    } finally {
      setLoading(false);
    }
  }

  function filterAttacks() {
    let filtered = [...attacks];

    if (filter !== 'all') {
      filtered = filtered.filter((a) => a.severity === filter);
    }

    if (search) {
      filtered = filtered.filter(
        (a) =>
          a.ip.includes(search) ||
          a.type.toLowerCase().includes(search.toLowerCase())
      );
    }

    setFilteredAttacks(filtered);
  }

  function handleExport() {
    const csv = [
      ['IP', 'Type', 'Severity', 'Timestamp', 'Blocked'],
      ...filteredAttacks.map((a) => [
        a.ip,
        a.type,
        a.severity || 'medium',
        new Date(a.timestamp).toISOString(),
        a.blocked ? 'Yes' : 'No',
      ]),
    ]
      .map((row) => row.join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attacks-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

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

  return (
    <div className="p-6 max-w-[1920px] mx-auto">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 gap-4">
        <h2 className="text-2xl font-bold">Attack Logs</h2>

        <div className="flex items-center gap-3">
          <button
            onClick={loadAttacks}
            className="p-2 glass-card hover:bg-white/10 rounded-lg transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-3 py-2 glass-card hover:bg-white/10 rounded-lg text-sm transition-colors"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
          <input
            type="text"
            placeholder="Search by IP or type..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-neutral-500 focus:outline-none focus:border-cyber-400/50"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-neutral-500" />
          {['all', 'low', 'medium', 'high', 'critical'].map((level) => (
            <button
              key={level}
              onClick={() => setFilter(level)}
              className={`px-3 py-1.5 text-xs rounded-lg capitalize transition-colors ${
                filter === level
                  ? 'bg-cyber-500/20 text-cyber-400'
                  : 'bg-white/5 text-neutral-400 hover:bg-white/10'
              }`}
            >
              {level}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <AnimatePresence>
          {filteredAttacks.length === 0 ? (
            <div className="col-span-full text-center py-12 text-neutral-500">
              No attacks found
            </div>
          ) : (
            filteredAttacks.map((attack, i) => (
              <AttackCard key={attack._id || i} attack={attack} index={i} />
            ))
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default Attacks;
