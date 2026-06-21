import io from 'socket.io-client';

const SERVER_URL = process.env.REACT_APP_SERVER_URL;

// Lazy init — socket created on first connect(), not on import
let socket = null;

const warnSocketFailure = (operation, error) => {
  console.warn(`desktop_socket_${operation}_failed`, error);
};

const disconnectSocketSafely = (targetSocket) => {
  try {
    targetSocket.disconnect();
    return true;
  } catch (error) {
    warnSocketFailure('disconnect', error);
    return false;
  }
};

const socketClient = {
  connect() {
    if (socket && socket.connected) {
      return socket;
    }
    if (socket) {
      disconnectSocketSafely(socket);
    }
    try {
      socket = io(SERVER_URL, {
        // withCredentials needed to send session cookie for socket auth
        withCredentials: true,
        // Prefer websocket but fall back to polling for restrictive networks
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1000,
      });
      return socket;
    } catch (error) {
      warnSocketFailure('connect', error);
      socket = null;
      return null;
    }
  },

  disconnect() {
    if (socket) {
      disconnectSocketSafely(socket);
      // Null out so next connect() creates a fresh instance instead of reusing stale socket
      socket = null;
    }
  },

  getSocket() {
    return socket;
  },

  isConnected() {
    return socket !== null && socket.connected;
  },
};

export default socketClient;
