import { useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import api from './services/api.js';
import { initSocket, disconnectSocket } from './services/socket.js';
import Navbar from './components/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Login from './pages/Login.jsx';
import Home from './pages/Home.jsx';
import Attacks from './pages/Attacks.jsx';
import Analytics from './pages/Analytics.jsx';
import Settings from './pages/Settings.jsx';
import IPManager from './pages/IPManager.jsx';
import Logs from './pages/Logs.jsx';
import VPSMonitor from './pages/VPSMonitor.jsx';
import NotFound from './pages/NotFound.jsx';

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [socketConnected, setSocketConnected] = useState(false);

  useEffect(() => {
    checkAuth();
  }, []);

  useEffect(() => {
    if (user) {
      const socket = initSocket(localStorage.getItem('token'));
      socket.on('connect', () => setSocketConnected(true));
      socket.on('disconnect', () => setSocketConnected(false));
      return () => {
        disconnectSocket();
      };
    }
  }, [user]);

  async function checkAuth() {
    try {
      const res = await api.get('/auth/me');
      if (res.data.success) {
        setUser(res.data.data);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  function handleLogin(userData, token) {
    localStorage.setItem('token', token);
    setUser(userData);
  }

  function handleLogout() {
    api.post('/auth/logout').catch(() => {});
    localStorage.removeItem('token');
    setUser(null);
    disconnectSocket();
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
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
    <div className="min-h-screen bg-neutral-950 text-white">
      <Navbar socketConnected={socketConnected} user={user} onLogout={handleLogout} />
      <main className={user ? 'pt-14' : ''}>
        <AnimatePresence mode="wait">
          <Routes>
            <Route
              path="/login"
              element={!user ? <Login onLogin={handleLogin} /> : <Navigate to="/" />}
            />
            <Route
              path="/"
              element={
                <ProtectedRoute user={user}>
                  <Home onLogout={handleLogout} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/attacks"
              element={
                <ProtectedRoute user={user}>
                  <Attacks />
                </ProtectedRoute>
              }
            />
            <Route
              path="/analytics"
              element={
                <ProtectedRoute user={user}>
                  <Analytics />
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute user={user}>
                  <Settings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/ip-manager"
              element={
                <ProtectedRoute user={user}>
                  <IPManager />
                </ProtectedRoute>
              }
            />
            <Route
              path="/logs"
              element={
                <ProtectedRoute user={user}>
                  <Logs />
                </ProtectedRoute>
              }
            />
            <Route
              path="/vps-monitor"
              element={
                <ProtectedRoute user={user}>
                  <VPSMonitor />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AnimatePresence>
      </main>
    </div>
  );
}

export default App;
