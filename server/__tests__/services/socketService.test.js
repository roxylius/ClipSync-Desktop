const { createServer } = require('http');
const Client = require('socket.io-client');

const {
  createSocketService,
  normalizeDevicePayload,
} = require('../../services/socketService');
const { signSyncToken } = require('../../services/syncToken');

const waitForEvent = (socket, event) =>
  new Promise((resolve) => socket.once(event, resolve));

const createLogger = () => ({
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
});

const createSocketUrl = (server) => {
  const { port } = server.address();
  return `http://localhost:${port}`;
};

const connectClient = async (server, options = {}) => {
  const client = Client(createSocketUrl(server), {
    transports: ['websocket'],
    forceNew: true,
    ...options,
  });
  await waitForEvent(client, 'connect');
  return client;
};

const expectNoEvent = (socket, event, emit) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, 75);
    socket.once(event, (payload) => {
      clearTimeout(timer);
      reject(new Error(`Unexpected ${event}: ${JSON.stringify(payload)}`));
    });
    emit();
  });

const waitForSnapshot = (socket) => waitForEvent(socket, 'devices:snapshot');

const findDevice = (snapshot, deviceId) =>
  snapshot.devices.find((device) => device.deviceId === deviceId);

describe('socketService', () => {
  let httpServer;
  let io;
  let logger;
  const sockets = [];

  afterEach((done) => {
    sockets.splice(0).forEach((socket) => socket.close());
    if (io) {
      io.close(() => {
        io = null;
        httpServer = null;
        done();
      });
      return;
    }
    done();
  });

  const startSocketServer = async ({ userId = 'user-abc' } = {}) => {
    logger = createLogger();
    httpServer = createServer();

    const mockSessionMiddleware = (req, res, next) => {
      req.session = {};
      if (userId) {
        req.user = { id: userId };
      }
      next();
    };

    io = createSocketService(httpServer, mockSessionMiddleware, {
      logger,
      syncTokenSecret: 'socket-token-secret',
    });

    await new Promise((resolve) => httpServer.listen(0, resolve));
    return httpServer;
  };

  test('broadcasts clipboard:send to another authenticated device in the same user room', async () => {
    const server = await startSocketServer({ userId: 'user-abc' });
    const sender = await connectClient(server);
    const receiver = await connectClient(server);
    sockets.push(sender, receiver);

    sender.emit('device:join', { isMobile: false, deviceType: 'desktop' });
    const peerConnected = waitForEvent(sender, 'device:connected');
    receiver.emit('device:join', { isMobile: true, deviceType: 'android' });
    await peerConnected;

    const receivedClipboard = waitForEvent(receiver, 'clipboard:receive');
    await expect(
      expectNoEvent(sender, 'clipboard:receive', () => {
        sender.emit('clipboard:send', { message: 'hello from desktop' });
      })
    ).resolves.toBeUndefined();
    await expect(receivedClipboard).resolves.toEqual({
      message: 'hello from desktop',
    });
    expect(logger.info).toHaveBeenCalledWith(
      'clipboard_received_for_broadcast',
      expect.objectContaining({
        roomId: 'user:user-abc',
        contentLength: 18,
      })
    );
    expect(logger.info).not.toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ message: 'hello from desktop' })
    );
  });

  test('rejects malformed clipboard payloads without broadcasting', async () => {
    const server = await startSocketServer({ userId: 'user-abc' });
    const sender = await connectClient(server);
    const receiver = await connectClient(server);
    sockets.push(sender, receiver);

    sender.emit('device:join', { isMobile: false, deviceType: 'desktop' });
    const peerConnected = waitForEvent(sender, 'device:connected');
    receiver.emit('device:join', { isMobile: true, deviceType: 'android' });
    await peerConnected;

    await expect(
      expectNoEvent(receiver, 'clipboard:receive', () => {
        sender.emit('clipboard:send', { message: null });
      })
    ).resolves.toBeUndefined();
    expect(logger.warn).toHaveBeenCalledWith(
      'clipboard_payload_rejected',
      expect.objectContaining({
        reason: 'message_must_be_string',
        roomId: 'user:user-abc',
      })
    );
  });

  test('rejects oversized clipboard payloads without broadcasting', async () => {
    const server = await startSocketServer({ userId: 'user-abc' });
    const sender = await connectClient(server);
    const receiver = await connectClient(server);
    sockets.push(sender, receiver);

    sender.emit('device:join', { isMobile: false, deviceType: 'desktop' });
    const peerConnected = waitForEvent(sender, 'device:connected');
    receiver.emit('device:join', { isMobile: true, deviceType: 'android' });
    await peerConnected;

    await expect(
      expectNoEvent(receiver, 'clipboard:receive', () => {
        sender.emit('clipboard:send', { message: 'x'.repeat(128 * 1024 + 1) });
      })
    ).resolves.toBeUndefined();
    expect(logger.warn).toHaveBeenCalledWith(
      'clipboard_payload_rejected',
      expect.objectContaining({
        reason: 'message_too_large',
        roomId: 'user:user-abc',
      })
    );
  });

  test('joining two sockets with the same stable deviceId emits one snapshot device with connectionCount 2', async () => {
    const server = await startSocketServer({ userId: 'user-abc' });
    const firstSocket = await connectClient(server);
    const secondSocket = await connectClient(server);
    sockets.push(firstSocket, secondSocket);

    const firstSnapshot = waitForSnapshot(firstSocket);
    firstSocket.emit('device:join', {
      deviceId: 'android-device-1',
      isMobile: true,
      deviceType: 'android',
      platform: 'android',
      deviceName: 'Pixel',
    });
    await firstSnapshot;

    const secondSnapshot = waitForSnapshot(secondSocket);
    secondSocket.emit('device:join', {
      deviceId: 'android-device-1',
      isMobile: true,
      deviceType: 'android',
      platform: 'android',
      deviceName: 'Pixel',
    });

    await expect(secondSnapshot).resolves.toEqual({
      devices: [
        expect.objectContaining({
          deviceId: 'android-device-1',
          device_id: 'android-device-1',
          connectionCount: 2,
          isMobile: true,
          deviceType: 'android',
          platform: 'android',
          deviceName: 'Pixel',
          status: 'online',
        }),
      ],
    });
  });

  test('joining a desktop after Android is already joined gets a snapshot containing Android', async () => {
    const server = await startSocketServer({ userId: 'user-abc' });
    const android = await connectClient(server);
    const desktop = await connectClient(server);
    sockets.push(android, desktop);

    const androidSnapshot = waitForSnapshot(android);
    android.emit('device:join', {
      deviceId: 'android-device-1',
      isMobile: true,
      deviceType: 'android',
      platform: 'android',
    });
    await androidSnapshot;

    const desktopSnapshot = waitForSnapshot(desktop);
    desktop.emit('device:join', {
      deviceId: 'desktop-device-1',
      isMobile: false,
      deviceType: 'desktop',
      platform: 'darwin',
    });

    const snapshot = await desktopSnapshot;
    expect(findDevice(snapshot, 'android-device-1')).toEqual(
      expect.objectContaining({
        deviceId: 'android-device-1',
        connectionCount: 1,
        isMobile: true,
      })
    );
    expect(findDevice(snapshot, 'desktop-device-1')).toEqual(
      expect.objectContaining({
        deviceId: 'desktop-device-1',
        connectionCount: 1,
        isMobile: false,
      })
    );
  });

  test('desktop reconnect sees dual-socket Android as one device without restarting Android', async () => {
    const server = await startSocketServer({ userId: 'user-abc' });
    const androidForeground = await connectClient(server);
    const androidNativeService = await connectClient(server);
    const firstDesktop = await connectClient(server);
    const secondDesktop = await connectClient(server);
    sockets.push(
      androidForeground,
      androidNativeService,
      firstDesktop,
      secondDesktop
    );

    const foregroundJoined = waitForSnapshot(androidForeground);
    androidForeground.emit('device:join', {
      deviceId: 'android-device-1',
      isMobile: true,
      deviceType: 'android',
      platform: 'android',
      deviceName: 'Pixel',
    });
    await foregroundJoined;

    const nativeJoined = waitForSnapshot(androidNativeService);
    androidNativeService.emit('device:join', {
      deviceId: 'android-device-1',
      isMobile: true,
      deviceType: 'android',
      platform: 'android',
      deviceName: 'Pixel',
    });
    await nativeJoined;

    const firstDesktopJoined = waitForSnapshot(firstDesktop);
    firstDesktop.emit('device:join', {
      deviceId: 'desktop-device-1',
      isMobile: false,
      deviceType: 'desktop',
      platform: 'darwin',
    });
    await firstDesktopJoined;

    const desktopDisconnected = waitForSnapshot(androidNativeService);
    firstDesktop.disconnect();
    await desktopDisconnected;

    const secondDesktopJoined = waitForSnapshot(secondDesktop);
    secondDesktop.emit('device:join', {
      deviceId: 'desktop-device-1',
      isMobile: false,
      deviceType: 'desktop',
      platform: 'darwin',
    });

    const snapshot = await secondDesktopJoined;
    expect(
      snapshot.devices.filter((device) => device.deviceId === 'android-device-1')
    ).toHaveLength(1);
    expect(findDevice(snapshot, 'android-device-1')).toEqual(
      expect.objectContaining({
        deviceId: 'android-device-1',
        connectionCount: 2,
        isMobile: true,
        status: 'online',
      })
    );
    expect(findDevice(snapshot, 'desktop-device-1')).toEqual(
      expect.objectContaining({
        deviceId: 'desktop-device-1',
        connectionCount: 1,
        isMobile: false,
      })
    );
  });

  test('broadcasts clipboard only within the authenticated user room', async () => {
    const server = await startSocketServer({ userId: null });
    const userAToken = signSyncToken({
      userId: 'user-a',
      secret: 'socket-token-secret',
    });
    const userBToken = signSyncToken({
      userId: 'user-b',
      secret: 'socket-token-secret',
    });
    const userASender = await connectClient(server, {
      auth: { syncToken: userAToken },
    });
    const userAReceiver = await connectClient(server, {
      auth: { syncToken: userAToken },
    });
    const userBReceiver = await connectClient(server, {
      auth: { syncToken: userBToken },
    });
    sockets.push(userASender, userAReceiver, userBReceiver);

    const userASenderJoined = waitForSnapshot(userASender);
    userASender.emit('device:join', {
      deviceId: 'user-a-desktop',
      isMobile: false,
      deviceType: 'desktop',
    });
    await userASenderJoined;

    const userAReceiverJoined = waitForSnapshot(userAReceiver);
    userAReceiver.emit('device:join', {
      deviceId: 'user-a-android',
      isMobile: true,
      deviceType: 'android',
    });
    await userAReceiverJoined;

    const userBReceiverJoined = waitForSnapshot(userBReceiver);
    userBReceiver.emit('device:join', {
      deviceId: 'user-b-android',
      isMobile: true,
      deviceType: 'android',
    });
    await userBReceiverJoined;

    const sameUserClipboard = waitForEvent(userAReceiver, 'clipboard:receive');
    await expect(
      expectNoEvent(userBReceiver, 'clipboard:receive', () => {
        userASender.emit('clipboard:send', {
          message: 'same user only',
        });
      })
    ).resolves.toBeUndefined();
    await expect(sameUserClipboard).resolves.toEqual({
      message: 'same user only',
    });
  });

  test('device:heartbeat updates metadata and lastSeenAt without duplicating devices', async () => {
    const server = await startSocketServer({ userId: 'user-abc' });
    const client = await connectClient(server);
    sockets.push(client);

    const joinedSnapshot = waitForSnapshot(client);
    client.emit('device:join', {
      deviceId: 'desktop-device-1',
      isMobile: false,
      deviceType: 'desktop',
      platform: 'darwin',
      syncEnabled: false,
    });
    const joined = await joinedSnapshot;
    const joinedDevice = findDevice(joined, 'desktop-device-1');

    const heartbeatSnapshot = waitForSnapshot(client);
    client.emit('device:heartbeat', {
      deviceId: 'desktop-device-1',
      isMobile: false,
      deviceType: 'desktop',
      platform: 'darwin',
      deviceName: 'MacBook',
      appVersion: '2.0.0',
      syncEnabled: true,
    });

    const heartbeat = await heartbeatSnapshot;
    expect(heartbeat.devices).toHaveLength(1);
    expect(findDevice(heartbeat, 'desktop-device-1')).toEqual(
      expect.objectContaining({
        deviceId: 'desktop-device-1',
        connectionCount: 1,
        deviceName: 'MacBook',
        appVersion: '2.0.0',
        syncEnabled: true,
        lastSeenAt: expect.any(Number),
      })
    );
    expect(
      findDevice(heartbeat, 'desktop-device-1').lastSeenAt
    ).toBeGreaterThanOrEqual(joinedDevice.lastSeenAt);
  });

  test('device:heartbeat before join registers the device and logs stable metadata', async () => {
    const server = await startSocketServer({ userId: 'user-abc' });
    const client = await connectClient(server);
    sockets.push(client);

    const heartbeatSnapshot = waitForSnapshot(client);
    client.emit('device:heartbeat', {
      deviceId: 'heartbeat-first-device',
      isMobile: true,
      deviceType: 'android',
      platform: 'android',
      deviceName: 'Pixel',
      appVersion: '2.1.0',
    });

    const snapshot = await heartbeatSnapshot;
    expect(snapshot.devices).toHaveLength(1);
    expect(findDevice(snapshot, 'heartbeat-first-device')).toEqual(
      expect.objectContaining({
        deviceId: 'heartbeat-first-device',
        connectionCount: 1,
        isMobile: true,
        deviceType: 'android',
        deviceName: 'Pixel',
        appVersion: '2.1.0',
      })
    );
    expect(logger.debug).toHaveBeenCalledWith(
      'socket_device_heartbeat',
      expect.objectContaining({
        deviceId: 'heartbeat-first-device',
        isMobile: true,
        deviceType: 'android',
      })
    );
  });

  test('same socket rejoining with a new deviceId emits legacy disconnect and removes the old device from snapshots', async () => {
    const server = await startSocketServer({ userId: 'user-abc' });
    const rejoiningSocket = await connectClient(server);
    const observer = await connectClient(server);
    sockets.push(rejoiningSocket, observer);

    const observerJoined = waitForSnapshot(observer);
    observer.emit('device:join', {
      deviceId: 'observer-device',
      isMobile: false,
      deviceType: 'desktop',
    });
    await observerJoined;

    const oldDeviceSnapshot = waitForSnapshot(observer);
    rejoiningSocket.emit('device:join', {
      deviceId: 'old-device',
      isMobile: true,
      deviceType: 'android',
    });
    await oldDeviceSnapshot;

    const legacyDisconnect = waitForEvent(observer, 'device:disconnected');
    const newDeviceSnapshot = waitForSnapshot(observer);
    rejoiningSocket.emit('device:join', {
      deviceId: 'new-device',
      isMobile: true,
      deviceType: 'android',
    });

    await expect(legacyDisconnect).resolves.toEqual({
      device_id: 'old-device',
    });
    const snapshotAfterRejoin = await newDeviceSnapshot;
    expect(findDevice(snapshotAfterRejoin, 'old-device')).toBeUndefined();
    expect(findDevice(snapshotAfterRejoin, 'new-device')).toEqual(
      expect.objectContaining({
        deviceId: 'new-device',
        connectionCount: 1,
      })
    );

    const snapshotAfterDisconnect = waitForSnapshot(observer);
    rejoiningSocket.disconnect();

    const finalSnapshot = await snapshotAfterDisconnect;
    expect(findDevice(finalSnapshot, 'old-device')).toBeUndefined();
    expect(findDevice(finalSnapshot, 'new-device')).toBeUndefined();
    expect(findDevice(finalSnapshot, 'observer-device')).toEqual(
      expect.objectContaining({ connectionCount: 1 })
    );
  });

  test('disconnect removes the device from the snapshot after the final active socket leaves', async () => {
    const server = await startSocketServer({ userId: 'user-abc' });
    const android = await connectClient(server);
    const desktop = await connectClient(server);
    sockets.push(android, desktop);

    const androidJoined = waitForSnapshot(android);
    android.emit('device:join', {
      deviceId: 'android-device-1',
      isMobile: true,
      deviceType: 'android',
    });
    await androidJoined;

    const desktopJoined = waitForSnapshot(desktop);
    desktop.emit('device:join', {
      deviceId: 'desktop-device-1',
      isMobile: false,
      deviceType: 'desktop',
    });
    await desktopJoined;

    const snapshotAfterDisconnect = waitForSnapshot(desktop);
    android.disconnect();

    const snapshot = await snapshotAfterDisconnect;
    expect(findDevice(snapshot, 'android-device-1')).toBeUndefined();
    expect(findDevice(snapshot, 'desktop-device-1')).toEqual(
      expect.objectContaining({ connectionCount: 1 })
    );
  });

  test('device:disconnect decrements connectionCount without removing other sockets for the same device', async () => {
    const server = await startSocketServer({ userId: 'user-abc' });
    const firstSocket = await connectClient(server);
    const secondSocket = await connectClient(server);
    sockets.push(firstSocket, secondSocket);

    const firstJoined = waitForSnapshot(firstSocket);
    firstSocket.emit('device:join', {
      deviceId: 'android-device-1',
      isMobile: true,
      deviceType: 'android',
    });
    await firstJoined;

    const secondJoined = waitForSnapshot(secondSocket);
    secondSocket.emit('device:join', {
      deviceId: 'android-device-1',
      isMobile: true,
      deviceType: 'android',
    });
    await secondJoined;

    const snapshotAfterDisconnect = waitForSnapshot(secondSocket);
    await expect(
      expectNoEvent(secondSocket, 'device:disconnected', () => {
        firstSocket.emit('device:disconnect');
      })
    ).resolves.toBeUndefined();

    const snapshot = await snapshotAfterDisconnect;
    expect(snapshot.devices).toHaveLength(1);
    expect(findDevice(snapshot, 'android-device-1')).toEqual(
      expect.objectContaining({
        deviceId: 'android-device-1',
        connectionCount: 1,
      })
    );
  });

  test('socket disconnect after explicit device:disconnect does not emit a fallback socket id disconnect', async () => {
    const server = await startSocketServer({ userId: 'user-abc' });
    const disconnectingSocket = await connectClient(server);
    const observer = await connectClient(server);
    sockets.push(disconnectingSocket, observer);

    const observerJoined = waitForSnapshot(observer);
    observer.emit('device:join', {
      deviceId: 'observer-device',
      isMobile: false,
      deviceType: 'desktop',
    });
    await observerJoined;

    const deviceJoined = waitForSnapshot(observer);
    disconnectingSocket.emit('device:join', {
      deviceId: 'stable-device',
      isMobile: true,
      deviceType: 'android',
    });
    await deviceJoined;

    const explicitDisconnect = waitForEvent(observer, 'device:disconnected');
    disconnectingSocket.emit('device:disconnect');
    await expect(explicitDisconnect).resolves.toEqual({
      device_id: 'stable-device',
    });

    await expect(
      expectNoEvent(observer, 'device:disconnected', () => {
        disconnectingSocket.disconnect();
      })
    ).resolves.toBeUndefined();
  });

  test('normalizes malformed device payloads without throwing', () => {
    expect(normalizeDevicePayload(null)).toEqual(
      expect.objectContaining({
        isMobile: false,
        deviceType: 'desktop',
      })
    );
    expect(normalizeDevicePayload('bad-payload')).toEqual(
      expect.objectContaining({
        isMobile: false,
        deviceType: 'desktop',
      })
    );
    expect(
      normalizeDevicePayload({ isMobile: true, deviceType: 'android' })
    ).toEqual(
      expect.objectContaining({
        isMobile: true,
        deviceType: 'android',
      })
    );
  });

  test('handles malformed device events without disconnecting the socket', async () => {
    const server = await startSocketServer({ userId: 'user-abc' });
    const client = await connectClient(server);
    sockets.push(client);

    client.emit('device:join', null);
    client.emit('device:info-response', null);

    await new Promise((resolve) => setTimeout(resolve, 75));

    expect(client.connected).toBe(true);
  });

  test('rejects sockets without an authenticated session user', async () => {
    const server = await startSocketServer({ userId: null });
    const client = Client(createSocketUrl(server), {
      transports: ['websocket'],
      forceNew: true,
    });
    sockets.push(client);

    await waitForEvent(client, 'disconnect');

    expect(client.connected).toBe(false);
    expect(logger.warn).toHaveBeenCalledWith(
      'socket_unauthenticated_rejected',
      expect.objectContaining({ socketId: expect.any(String) })
    );
  });

  test('authenticates sockets with a valid sync token when session user is unavailable', async () => {
    const server = await startSocketServer({ userId: null });
    const token = signSyncToken({
      userId: 'token-user-1',
      secret: 'socket-token-secret',
    });
    const client = await connectClient(server, {
      auth: { syncToken: token },
    });
    sockets.push(client);

    const snapshot = waitForSnapshot(client);
    client.emit('device:join', {
      deviceId: 'android-token-device',
      isMobile: true,
      deviceType: 'android',
    });

    await expect(snapshot).resolves.toEqual({
      devices: [
        expect.objectContaining({
          deviceId: 'android-token-device',
        }),
      ],
    });
    expect(logger.info).toHaveBeenCalledWith(
      'socket_connected',
      expect.objectContaining({ roomId: 'user:token-user-1' })
    );
  });

  test('rejects sockets with an invalid sync token when session user is unavailable', async () => {
    const server = await startSocketServer({ userId: null });
    const client = Client(createSocketUrl(server), {
      transports: ['websocket'],
      forceNew: true,
      auth: { syncToken: 'invalid.sync-token' },
    });
    sockets.push(client);

    await waitForEvent(client, 'disconnect');

    expect(client.connected).toBe(false);
    expect(logger.warn).toHaveBeenCalledWith(
      'socket_unauthenticated_rejected',
      expect.objectContaining({ socketId: expect.any(String) })
    );
  });

  test('authenticates sockets with a bearer sync token when session user is unavailable', async () => {
    const server = await startSocketServer({ userId: null });
    const token = signSyncToken({
      userId: 'bearer-token-user',
      secret: 'socket-token-secret',
    });
    const client = await connectClient(server, {
      extraHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });
    sockets.push(client);

    const snapshot = waitForSnapshot(client);
    client.emit('device:join', {
      deviceId: 'bearer-token-device',
      isMobile: true,
      deviceType: 'android',
    });

    await expect(snapshot).resolves.toEqual({
      devices: [
        expect.objectContaining({
          deviceId: 'bearer-token-device',
        }),
      ],
    });
    expect(logger.info).toHaveBeenCalledWith(
      'socket_connected',
      expect.objectContaining({ roomId: 'user:bearer-token-user' })
    );
  });

  test('authenticates sockets with a query sync token when session user is unavailable', async () => {
    const server = await startSocketServer({ userId: null });
    const token = signSyncToken({
      userId: 'query-token-user',
      secret: 'socket-token-secret',
    });
    const client = await connectClient(server, {
      query: { syncToken: token },
    });
    sockets.push(client);

    const snapshot = waitForSnapshot(client);
    client.emit('device:join', {
      deviceId: 'query-token-device',
      isMobile: true,
      deviceType: 'android',
    });

    await expect(snapshot).resolves.toEqual({
      devices: [
        expect.objectContaining({
          deviceId: 'query-token-device',
        }),
      ],
    });
    expect(logger.info).toHaveBeenCalledWith(
      'socket_connected',
      expect.objectContaining({ roomId: 'user:query-token-user' })
    );
  });

  test('keeps session authentication authoritative when an invalid sync token is present', async () => {
    const server = await startSocketServer({ userId: 'session-user-1' });
    const client = await connectClient(server, {
      auth: { syncToken: 'invalid.sync-token' },
    });
    sockets.push(client);

    const snapshot = waitForSnapshot(client);
    client.emit('device:join', {
      deviceId: 'session-auth-device',
      isMobile: false,
      deviceType: 'desktop',
    });

    await expect(snapshot).resolves.toEqual({
      devices: [
        expect.objectContaining({
          deviceId: 'session-auth-device',
        }),
      ],
    });
    expect(logger.info).toHaveBeenCalledWith(
      'socket_connected',
      expect.objectContaining({ roomId: 'user:session-user-1' })
    );
  });
});
