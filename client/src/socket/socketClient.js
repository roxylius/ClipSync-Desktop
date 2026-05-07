import io from 'socket.io-client';

const SERVER_URL = process.env.REACT_APP_SERVER_URL;

let socket = null;

const socketClient = {
  connect() {
    if (socket && socket.connected) {
      return socket;
    }
    socket = io(SERVER_URL, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });
    return socket;
  },

  disconnect() {
    if (socket) {
      socket.disconnect();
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
