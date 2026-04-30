import { useState } from 'react';
import { LineChart, Line, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { motion, AnimatePresence } from 'framer-motion';
import { Activity, BarChart3, TrendingUp } from 'lucide-react';

function Chart({ data, type = 'line', color = '#00ffaa' }) {
  const [chartType, setChartType] = useState(type);

  const renderChart = () => {
    switch (chartType) {
      case 'area':
        return (
          <AreaChart data={data}>
            <defs>
              <linearGradient id="colorGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={color} stopOpacity={0.3} />
                <stop offset="95%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <Area type="monotone" dataKey="value" stroke={color} fill="url(#colorGradient)" strokeWidth={2} />
            <XAxis dataKey="time" hide />
            <YAxis hide />
            <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #333' }} />
          </AreaChart>
        );
      case 'bar':
        return (
          <BarChart data={data}>
            <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]} />
            <XAxis dataKey="time" hide />
            <YAxis hide />
            <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #333' }} />
          </BarChart>
        );
      default:
        return (
          <LineChart data={data}>
            <Line type="monotone" dataKey="value" stroke={color} strokeWidth={2} dot={false} />
            <XAxis dataKey="time" hide />
            <YAxis hide />
            <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #333' }} />
          </LineChart>
        );
    }
  };

  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <button
          onClick={() => setChartType('line')}
          className={`p-1.5 rounded ${chartType === 'line' ? 'bg-cyber-500/20 text-cyber-400' : 'text-neutral-500 hover:text-white'}`}
        >
          <Activity className="w-4 h-4" />
        </button>
        <button
          onClick={() => setChartType('area')}
          className={`p-1.5 rounded ${chartType === 'area' ? 'bg-cyber-500/20 text-cyber-400' : 'text-neutral-500 hover:text-white'}`}
        >
          <TrendingUp className="w-4 h-4" />
        </button>
        <button
          onClick={() => setChartType('bar')}
          className={`p-1.5 rounded ${chartType === 'bar' ? 'bg-cyber-500/20 text-cyber-400' : 'text-neutral-500 hover:text-white'}`}
        >
          <BarChart3 className="w-4 h-4" />
        </button>
      </div>
      <ResponsiveContainer width="100%" height={300}>
        {renderChart()}
      </ResponsiveContainer>
    </div>
  );
}

export default Chart;
