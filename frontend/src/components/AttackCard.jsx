import { motion } from 'framer-motion';
import { AlertTriangle, Clock, MapPin, Shield } from 'lucide-react';

function AttackCard({ attack, index }) {
  const severityColors = {
    low: 'border-blue-500/30 bg-blue-500/5',
    medium: 'border-amber-500/30 bg-amber-500/5',
    high: 'border-red-500/30 bg-red-500/5',
    critical: 'border-purple-500/30 bg-purple-500/5',
  };

  const severity = attack.severity || 'medium';

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className={`p-4 rounded-lg border ${severityColors[severity]}`}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-400" />
          <span className="text-sm font-semibold text-red-400">{attack.type}</span>
        </div>
        <span className={`text-xs px-2 py-0.5 rounded ${severity === 'critical' ? 'bg-purple-500/20 text-purple-400' : severity === 'high' ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/20 text-amber-400'}`}>
          {severity.toUpperCase()}
        </span>
      </div>

      <div className="space-y-2 text-xs text-neutral-400">
        <div className="flex items-center gap-2">
          <MapPin className="w-3 h-3" />
          <span className="font-mono">{attack.ip}</span>
        </div>
        <div className="flex items-center gap-2">
          <Clock className="w-3 h-3" />
          <span>{new Date(attack.timestamp).toLocaleString()}</span>
        </div>
        {attack.location && (
          <div className="flex items-center gap-2">
            <Shield className="w-3 h-3" />
            <span>{attack.location.country || 'Unknown'}</span>
          </div>
        )}
      </div>

      {attack.blocked && (
        <div className="mt-3 flex items-center gap-1.5 text-xs text-emerald-400">
          <Shield className="w-3 h-3" />
          <span>Blocked</span>
        </div>
      )}
    </motion.div>
  );
}

export default AttackCard;
