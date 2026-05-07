const { Server } = require('socket.io');

const createSocketService = (httpServer, sessionMiddleware) => {
  const io = new Server(httpServer, {
    cors: {
      origin: [
        'http://localhost:3001',
        'http://localhost:4444',
        'http://localhost:7501',
      ],
      credentials: true,
    },
  });

  // Share Express session with Socket.io
  io.engine.use((req, res, next) => {
    sessionMiddleware(req, res, next);
  });

  io.on('connection', (socket) => {
    const user = socket.request.user;
    if (!user || !user.id) {
      console.log('Unauthenticated socket rejected:', socket.id);
      socket.disconnect(true);
      return;
    }

    const roomId = `user:${user.id}`;
    console.log(`Socket connected: ${socket.id} → room ${roomId}`);

    socket.on('device:join', (device) => {
      socket.join(roomId);
      socket.to(roomId).emit('device:connected', {
        device_id: socket.id,
        isMobile: device.isMobile || false,
        deviceType: device.deviceType || 'desktop',
      });
    });

    socket.on('device:request-existing', () => {
      socket.to(roomId).emit('device:send-info', { device_id: socket.id });
    });

    socket.on('device:info-response', (data) => {
      socket.to(roomId).emit('device:existing', {
        device_id: socket.id,
        isMobile: data.isMobile || false,
        deviceType: data.deviceType || 'desktop',
      });
    });

    socket.on('clipboard:send', (data) => {
      socket.to(roomId).emit('clipboard:receive', {
        message: data.message,
      });
    });

    socket.on('device:disconnect', () => {
      socket.to(roomId).emit('device:disconnected', {
        device_id: socket.id,
      });
    });

    socket.on('disconnect', () => {
      socket.to(roomId).emit('device:disconnected', {
        device_id: socket.id,
      });
      console.log(`Socket disconnected: ${socket.id}`);
    });
  });

  return io;
};

module.exports = { createSocketService };
