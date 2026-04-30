import { io } from 'socket.io-client';

let socket = null;
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || '';

export function initSocket(token) {
  if (socket) return socket;

  socket = io(SOCKET_URL || undefined, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    reconnectionAttempts: 10,
  });

  socket.on('connect_error', (err) => {
    console.warn('[Socket] Connection error:', err.message);
  });

  return socket;
}

export function getSocket() {
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export function onEvent(event, callback) {
  if (socket) {
    socket.on(event, callback);
  }
}

export function offEvent(event, callback) {
  if (socket) {
    socket.off(event, callback);
  }
}

export function emitEvent(event, data) {
  if (socket) {
    socket.emit(event, data);
  }
}
