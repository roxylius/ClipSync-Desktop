const { Server } = require('socket.io');
const passport = require('passport');
const { logger: defaultLogger } = require('../config/logger');
const { createAllowedOrigins } = require('../config/origins');
const {
  DevicePresenceRegistry,
  normalizeDevicePayload,
} = require('./devicePresence');
const { verifySyncToken } = require('./syncToken');

const MAX_CLIPBOARD_MESSAGE_BYTES = 128 * 1024;

const validateClipboardPayload = (data) => {
  if (!data || typeof data.message !== 'string') {
    return { valid: false, reason: 'message_must_be_string' };
  }

  const contentBytes = Buffer.byteLength(data.message, 'utf8');
  if (contentBytes > MAX_CLIPBOARD_MESSAGE_BYTES) {
    return {
      valid: false,
      reason: 'message_too_large',
      contentBytes,
    };
  }

  return { valid: true, message: data.message, contentBytes };
};

const getUserId = (user) => user?.id || user?._id;

const getHandshakeSyncToken = (socket) => {
  const authToken = socket.handshake?.auth?.syncToken || socket.handshake?.auth?.token;
  if (authToken) {
    return authToken;
  }

  const queryToken = socket.handshake?.query?.syncToken || socket.handshake?.query?.token;
  if (queryToken) {
    return Array.isArray(queryToken) ? queryToken[0] : queryToken;
  }

  const authorization = socket.handshake?.headers?.authorization;
  if (typeof authorization === 'string') {
    const match = authorization.match(/^Bearer\s+(.+)$/i);
    if (match) {
      return match[1];
    }
  }

  return null;
};

const getAuthenticatedUserId = (socket, syncTokenSecret) => {
  const sessionUserId = getUserId(socket.request.user);
  if (sessionUserId) {
    return String(sessionUserId);
  }

  const syncToken = getHandshakeSyncToken(socket);
  if (!syncToken) {
    return null;
  }

  const verified = verifySyncToken(syncToken, { secret: syncTokenSecret });
  if (!verified.valid) {
    return null;
  }

  return String(verified.payload.userId);
};

/**
 * sets up socket.io with session-based auth — room IDs are server-derived, never client-supplied
 * @param {import('http').Server} httpServer
 * @param {Function} sessionMiddleware - same Express session middleware used by the HTTP app
 * @param {Object} opts
 * @param {Object} opts.logger - structured logger instance
 * @returns {import('socket.io').Server}
 */
const createSocketService = (
  httpServer,
  sessionMiddleware,
  {
    logger = defaultLogger,
    allowedOrigins = createAllowedOrigins(),
    syncTokenSecret = process.env.SESSION_SECRET,
  } = {}
) => {
  const presence = new DevicePresenceRegistry();
  const io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
  });

  // Reuse Express session so socket auth matches HTTP auth — no separate token needed
  io.engine.use((req, res, next) => {
    sessionMiddleware(req, res, next);
  });
  io.engine.use(passport.initialize());
  io.engine.use(passport.session());

  io.on('connection', (socket) => {
    // Reject unauthenticated sockets — clipboard data must never leak across users
    const userId = getAuthenticatedUserId(socket, syncTokenSecret);
    if (!userId) {
      logger.warn('socket_unauthenticated_rejected', { socketId: socket.id });
      socket.disconnect(true);
      return;
    }

    // Room derived from session user ID, not client payload — prevents room spoofing
    const roomId = `user:${userId}`;
    logger.info('socket_connected', { socketId: socket.id, roomId });

    const emitDevicesSnapshot = () => {
      io.to(roomId).emit('devices:snapshot', presence.snapshot(roomId));
    };

    socket.on('device:join', (device) => {
      socket.join(roomId);
      const joinedDevice = presence.join(roomId, socket.id, device);
      const normalizedDevice = joinedDevice.device;
      logger.info('socket_device_joined', {
        socketId: socket.id,
        roomId,
        deviceId: normalizedDevice.deviceId,
        isMobile: normalizedDevice.isMobile,
        deviceType: normalizedDevice.deviceType,
      });
      if (joinedDevice.disconnectedDevice) {
        socket.to(roomId).emit('device:disconnected', {
          device_id: joinedDevice.disconnectedDevice.deviceId,
        });
      }
      socket.to(roomId).emit('device:connected', {
        device_id: normalizedDevice.deviceId,
        isMobile: normalizedDevice.isMobile,
        deviceType: normalizedDevice.deviceType,
      });
      emitDevicesSnapshot();
    });

    socket.on('device:heartbeat', (device) => {
      socket.join(roomId);
      const normalizedDevice = presence.heartbeat(roomId, socket.id, device);
      logger.debug('socket_device_heartbeat', {
        socketId: socket.id,
        roomId,
        deviceId: normalizedDevice.deviceId,
        isMobile: normalizedDevice.isMobile,
        deviceType: normalizedDevice.deviceType,
      });
      emitDevicesSnapshot();
    });

    socket.on('device:request-existing', () => {
      logger.debug('socket_device_existing_requested', {
        socketId: socket.id,
        roomId,
      });
      socket.to(roomId).emit('device:send-info', { device_id: socket.id });
    });

    socket.on('device:info-response', (data) => {
      const normalizedDevice = normalizeDevicePayload(data, {
        socketId: socket.id,
      });
      logger.debug('socket_device_info_response', {
        socketId: socket.id,
        roomId,
        isMobile: normalizedDevice.isMobile,
        deviceType: normalizedDevice.deviceType,
      });
      socket.to(roomId).emit('device:existing', {
        device_id: normalizedDevice.deviceId,
        isMobile: normalizedDevice.isMobile,
        deviceType: normalizedDevice.deviceType,
      });
    });

    // Broadcast only to same-user room — isolates clipboard data per account
    socket.on('clipboard:send', (data) => {
      const payload = validateClipboardPayload(data);
      if (!payload.valid) {
        logger.warn('clipboard_payload_rejected', {
          socketId: socket.id,
          roomId,
          reason: payload.reason,
          contentBytes: payload.contentBytes || 0,
        });
        return;
      }

      logger.info('clipboard_received_for_broadcast', {
        socketId: socket.id,
        roomId,
        contentLength: payload.message.length,
        contentBytes: payload.contentBytes,
      });
      socket.to(roomId).emit('clipboard:receive', {
        message: payload.message,
      });
    });

    socket.on('device:disconnect', () => {
      const disconnected = presence.disconnect(socket.id);
      logger.info('socket_device_disconnect_requested', {
        socketId: socket.id,
        roomId,
        deviceId: disconnected?.device?.deviceId,
        wasFullyDisconnected: disconnected?.wasFullyDisconnected === true,
      });
      if (disconnected?.wasFullyDisconnected) {
        socket.to(roomId).emit('device:disconnected', {
          device_id: disconnected.device.deviceId,
        });
      }
      emitDevicesSnapshot();
    });

    socket.on('disconnect', () => {
      const disconnected = presence.disconnect(socket.id);
      if (disconnected?.wasFullyDisconnected) {
        socket.to(roomId).emit('device:disconnected', {
          device_id: disconnected.device.deviceId,
        });
      }
      logger.info('socket_disconnected', {
        socketId: socket.id,
        roomId,
        deviceId: disconnected?.device?.deviceId,
        wasFullyDisconnected: disconnected?.wasFullyDisconnected === true,
      });
      emitDevicesSnapshot();
    });
  });

  return io;
};

module.exports = {
  MAX_CLIPBOARD_MESSAGE_BYTES,
  createSocketService,
  getHandshakeSyncToken,
  normalizeDevicePayload,
  validateClipboardPayload,
};
