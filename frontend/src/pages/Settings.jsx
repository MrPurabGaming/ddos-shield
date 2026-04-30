import { useState } from 'react';
import { motion } from 'framer-motion';
import { Shield, Bell, Globe, Lock, Save, Check } from 'lucide-react';
import api from '../services/api.js';

function Settings() {
  const [activeTab, setActiveTab] = useState('general');
  const [saved, setSaved] = useState(false);
  const [settings, setSettings] = useState({
    general: {
      siteName: 'DDoS Shield',
      maxRequestsPerMinute: 1000,
      blockDuration: 3600,
      enableLogging: true,
    },
    security: {
      enableFirewall: true,
      enableGeoBlocking: false,
      blockedCountries: '',
      maxFailedAttempts: 5,
    },
    notifications: {
      enableEmailAlerts: true,
      alertEmail: '',
      alertThreshold: 100,
      enableSlack: false,
    },
  });

  function handleChange(section, field, value) {
    setSettings((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value,
      },
    }));
  }

  async function handleSave() {
    try {
      await api.post('/admin/settings', settings);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      console.error('Failed to save settings:', err);
    }
  }

  const tabs = [
    { id: 'general', label: 'General', icon: <Globe className="w-4 h-4" /> },
    { id: 'security', label: 'Security', icon: <Lock className="w-4 h-4" /> },
    { id: 'notifications', label: 'Notifications', icon: <Bell className="w-4 h-4" /> },
  ];

  return (
    <div className="p-6 max-w-[1920px] mx-auto">
      <h2 className="text-2xl font-bold mb-6">Settings</h2>

      <div className="flex gap-6">
        <div className="w-64 flex-shrink-0">
          <nav className="space-y-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm transition-colors ${
                  activeTab === tab.id
                    ? 'bg-cyber-500/20 text-cyber-400'
                    : 'text-neutral-400 hover:text-white hover:bg-white/5'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="flex-1 glass-panel rounded-xl p-6">
          {activeTab === 'general' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-6"
            >
              <div>
                <label className="block text-sm font-medium text-neutral-300 mb-2">
                  Site Name
                </label>
                <input
                  type="text"
                  value={settings.general.siteName}
                  onChange={(e) => handleChange('general', 'siteName', e.target.value)}
                  className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:border-cyber-400/50"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-300 mb-2">
                  Max Requests per Minute
                </label>
                <input
                  type="number"
                  value={settings.general.maxRequestsPerMinute}
                  onChange={(e) =>
                    handleChange('general', 'maxRequestsPerMinute', parseInt(e.target.value))
                  }
                  className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:border-cyber-400/50"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-300 mb-2">
                  Block Duration (seconds)
                </label>
                <input
                  type="number"
                  value={settings.general.blockDuration}
                  onChange={(e) =>
                    handleChange('general', 'blockDuration', parseInt(e.target.value))
                  }
                  className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:border-cyber-400/50"
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm text-neutral-300">Enable Logging</span>
                <button
                  onClick={() =>
                    handleChange('general', 'enableLogging', !settings.general.enableLogging)
                  }
                  className={`w-11 h-6 rounded-full transition-colors ${
                    settings.general.enableLogging ? 'bg-cyber-500' : 'bg-neutral-700'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-white transition-transform ${
                      settings.general.enableLogging ? 'translate-x-6' : 'translate-x-1'
                    } mt-1`}
                  />
                </button>
              </div>
            </motion.div>
          )}

          {activeTab === 'security' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-neutral-300">Enable Firewall</p>
                  <p className="text-xs text-neutral-500">Automatically block suspicious traffic</p>
                </div>
                <button
                  onClick={() =>
                    handleChange('security', 'enableFirewall', !settings.security.enableFirewall)
                  }
                  className={`w-11 h-6 rounded-full transition-colors ${
                    settings.security.enableFirewall ? 'bg-cyber-500' : 'bg-neutral-700'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-white transition-transform ${
                      settings.security.enableFirewall ? 'translate-x-6' : 'translate-x-1'
                    } mt-1`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-neutral-300">Geo Blocking</p>
                  <p className="text-xs text-neutral-500">Block traffic from specific countries</p>
                </div>
                <button
                  onClick={() =>
                    handleChange('security', 'enableGeoBlocking', !settings.security.enableGeoBlocking)
                  }
                  className={`w-11 h-6 rounded-full transition-colors ${
                    settings.security.enableGeoBlocking ? 'bg-cyber-500' : 'bg-neutral-700'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-white transition-transform ${
                      settings.security.enableGeoBlocking ? 'translate-x-6' : 'translate-x-1'
                    } mt-1`}
                  />
                </button>
              </div>

              {settings.security.enableGeoBlocking && (
                <div>
                  <label className="block text-sm font-medium text-neutral-300 mb-2">
                    Blocked Countries (comma-separated codes)
                  </label>
                  <input
                    type="text"
                    value={settings.security.blockedCountries}
                    onChange={(e) =>
                      handleChange('security', 'blockedCountries', e.target.value)
                    }
                    placeholder="CN, RU, KP"
                    className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-neutral-500 focus:outline-none focus:border-cyber-400/50"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-neutral-300 mb-2">
                  Max Failed Attempts
                </label>
                <input
                  type="number"
                  value={settings.security.maxFailedAttempts}
                  onChange={(e) =>
                    handleChange('security', 'maxFailedAttempts', parseInt(e.target.value))
                  }
                  className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:border-cyber-400/50"
                />
              </div>
            </motion.div>
          )}

          {activeTab === 'notifications' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-neutral-300">Email Alerts</p>
                  <p className="text-xs text-neutral-500">Receive email notifications for attacks</p>
                </div>
                <button
                  onClick={() =>
                    handleChange(
                      'notifications',
                      'enableEmailAlerts',
                      !settings.notifications.enableEmailAlerts
                    )
                  }
                  className={`w-11 h-6 rounded-full transition-colors ${
                    settings.notifications.enableEmailAlerts ? 'bg-cyber-500' : 'bg-neutral-700'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-white transition-transform ${
                      settings.notifications.enableEmailAlerts ? 'translate-x-6' : 'translate-x-1'
                    } mt-1`}
                  />
                </button>
              </div>

              {settings.notifications.enableEmailAlerts && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-neutral-300 mb-2">
                      Alert Email
                    </label>
                    <input
                      type="email"
                      value={settings.notifications.alertEmail}
                      onChange={(e) =>
                        handleChange('notifications', 'alertEmail', e.target.value)
                      }
                      placeholder="admin@example.com"
                      className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-neutral-500 focus:outline-none focus:border-cyber-400/50"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-neutral-300 mb-2">
                      Alert Threshold (attacks per minute)
                    </label>
                    <input
                      type="number"
                      value={settings.notifications.alertThreshold}
                      onChange={(e) =>
                        handleChange('notifications', 'alertThreshold', parseInt(e.target.value))
                      }
                      className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:border-cyber-400/50"
                    />
                  </div>
                </>
              )}

              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-neutral-300">Slack Notifications</p>
                  <p className="text-xs text-neutral-500">Send alerts to Slack channel</p>
                </div>
                <button
                  onClick={() =>
                    handleChange('notifications', 'enableSlack', !settings.notifications.enableSlack)
                  }
                  className={`w-11 h-6 rounded-full transition-colors ${
                    settings.notifications.enableSlack ? 'bg-cyber-500' : 'bg-neutral-700'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-white transition-transform ${
                      settings.notifications.enableSlack ? 'translate-x-6' : 'translate-x-1'
                    } mt-1`}
                  />
                </button>
              </div>
            </motion.div>
          )}

          <div className="mt-8 pt-6 border-t border-white/10 flex items-center justify-between">
            <button
              onClick={handleSave}
              className="flex items-center gap-2 px-5 py-2.5 bg-cyber-500 hover:bg-cyber-400 text-neutral-950 font-semibold rounded-lg transition-colors"
            >
              {saved ? (
                <>
                  <Check className="w-4 h-4" />
                  Saved!
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Save Changes
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Settings;
