const DEFAULT_DEVICE_STALE_MS = 30 * 1000;
const DEFAULT_DEVICE_RETENTION_MS = 60 * 1000;

const normalizeString = (value) =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined;

const normalizeBoolean = (value, fallback = false) =>
  typeof value === 'boolean' ? value : fallback;

const inferDeviceType = ({ deviceType, platform, isMobile }) => {
  const explicitType = normalizeString(deviceType);
  if (explicitType) return explicitType;

  const normalizedPlatform = normalizeString(platform);
  if (normalizedPlatform) return normalizedPlatform;

  return isMobile ? 'android' : 'desktop';
};

const normalizeDevicePayload = (data, { socketId } = {}) => {
  const payload = data && typeof data === 'object' ? data : {};
  const isMobile = normalizeBoolean(payload.isMobile);
  const deviceType = inferDeviceType({
    deviceType: payload.deviceType,
    platform: payload.platform,
    isMobile,
  });
  const deviceId =
    normalizeString(payload.deviceId) ||
    normalizeString(payload.device_id) ||
    (socketId ? `socket:${socketId}` : undefined);

  return {
    deviceId,
    device_id: deviceId,
    isMobile,
    deviceType,
    platform: normalizeString(payload.platform) || deviceType,
    deviceName: normalizeString(payload.deviceName) || deviceType,
    appVersion: normalizeString(payload.appVersion),
    syncEnabled: payload.syncEnabled !== false,
  };
};

const getDeviceStatus = (device, now, { staleMs }) => {
  if (now - device.lastSeenAt > staleMs) return 'stale';
  if (device.socketIds.size > 0) return 'online';
  return 'offline';
};

class DevicePresenceRegistry {
  constructor({
    staleMs = DEFAULT_DEVICE_STALE_MS,
    retentionMs = DEFAULT_DEVICE_RETENTION_MS,
    now = () => Date.now(),
  } = {}) {
    this.staleMs = staleMs;
    this.retentionMs = retentionMs;
    this.now = now;
    this.rooms = new Map();
    this.socketIndex = new Map();
  }

  normalizeDevicePayload(data, { socketId } = {}) {
    return normalizeDevicePayload(data, { socketId });
  }

  getRoom(roomId) {
    if (!this.rooms.has(roomId)) {
      this.rooms.set(roomId, new Map());
    }
    return this.rooms.get(roomId);
  }

  removeSocketFromIndexedDevice(socketId, { roomId, deviceId, now }) {
    const indexedDevice = this.socketIndex.get(socketId);
    if (!indexedDevice) return null;
    if (
      indexedDevice.roomId === roomId &&
      indexedDevice.deviceId === deviceId
    ) {
      return null;
    }

    const oldRoom = this.rooms.get(indexedDevice.roomId);
    const oldDevice = oldRoom?.get(indexedDevice.deviceId);
    this.socketIndex.delete(socketId);

    if (!oldDevice) return null;

    oldDevice.socketIds.delete(socketId);
    oldDevice.lastSeenAt = now;

    let disconnectedDevice = null;
    if (oldDevice.socketIds.size === 0) {
      disconnectedDevice = this.toPublicDevice(oldDevice, now);
      oldRoom.delete(oldDevice.deviceId);
    }

    if (oldRoom.size === 0) {
      this.rooms.delete(indexedDevice.roomId);
    }

    return disconnectedDevice;
  }

  join(roomId, socketId, data) {
    const now = this.now();
    const normalized = this.normalizeDevicePayload(data, { socketId });
    const disconnectedDevice = this.removeSocketFromIndexedDevice(socketId, {
      roomId,
      deviceId: normalized.deviceId,
      now,
    });
    const room = this.getRoom(roomId);
    const existing = room.get(normalized.deviceId);
    const device = existing || {
      ...normalized,
      socketIds: new Set(),
      firstSeenAt: now,
      lastSeenAt: now,
      lastConnectedAt: now,
    };

    Object.assign(device, normalized, {
      lastSeenAt: now,
      lastConnectedAt: now,
    });
    device.socketIds.add(socketId);
    room.set(device.deviceId, device);
    this.socketIndex.set(socketId, { roomId, deviceId: device.deviceId });
    this.prune(roomId);

    return {
      device: this.toPublicDevice(device, now),
      disconnectedDevice,
    };
  }

  heartbeat(roomId, socketId, data) {
    const indexedDevice = this.socketIndex.get(socketId);
    if (!indexedDevice) {
      return this.join(roomId, socketId, data).device;
    }

    const room = this.getRoom(indexedDevice.roomId);
    const device = room.get(indexedDevice.deviceId);
    if (!device) {
      return this.join(roomId, socketId, data).device;
    }

    const now = this.now();
    const normalized = this.normalizeDevicePayload(
      { ...device, ...data, deviceId: device.deviceId },
      { socketId }
    );
    Object.assign(device, normalized, { lastSeenAt: now });
    device.socketIds.add(socketId);

    return this.toPublicDevice(device, now);
  }

  disconnect(socketId) {
    const indexedDevice = this.socketIndex.get(socketId);
    if (!indexedDevice) return null;

    const now = this.now();
    const room = this.rooms.get(indexedDevice.roomId);
    const device = room?.get(indexedDevice.deviceId);
    this.socketIndex.delete(socketId);

    if (!device) return null;

    device.socketIds.delete(socketId);
    device.lastSeenAt = now;

    const wasFullyDisconnected = device.socketIds.size === 0;

    if (wasFullyDisconnected) {
      room.delete(device.deviceId);
    }

    if (room.size === 0) {
      this.rooms.delete(indexedDevice.roomId);
    }

    return {
      roomId: indexedDevice.roomId,
      device: this.toPublicDevice(device, now),
      wasFullyDisconnected,
    };
  }

  snapshot(roomId, { excludeSocketId } = {}) {
    const now = this.now();
    this.prune(roomId);
    const room = this.rooms.get(roomId);
    if (!room) return { devices: [] };

    // Snapshots are currently active-device views; offline retention stays internal.
    const devices = Array.from(room.values())
      .filter((device) => device.socketIds.size > 0)
      .filter((device) => !excludeSocketId || !device.socketIds.has(excludeSocketId))
      .map((device) => this.toPublicDevice(device, now));

    return { devices };
  }

  prune(roomId) {
    const room = this.rooms.get(roomId);
    if (!room) return;

    const now = this.now();
    room.forEach((device, deviceId) => {
      if (now - device.lastSeenAt > this.retentionMs) {
        device.socketIds.forEach((socketId) => {
          this.socketIndex.delete(socketId);
        });
        room.delete(deviceId);
      }
    });

    if (room.size === 0) {
      this.rooms.delete(roomId);
    }
  }

  toPublicDevice(device, now = this.now()) {
    const status = getDeviceStatus(device, now, { staleMs: this.staleMs });
    return {
      deviceId: device.deviceId,
      device_id: device.deviceId,
      isMobile: device.isMobile,
      deviceType: device.deviceType,
      platform: device.platform,
      deviceName: device.deviceName,
      appVersion: device.appVersion,
      syncEnabled: device.syncEnabled,
      status,
      lastSeenAt: device.lastSeenAt,
      lastConnectedAt: device.lastConnectedAt,
      connectionCount: device.socketIds.size,
    };
  }
}

module.exports = {
  DEFAULT_DEVICE_RETENTION_MS,
  DEFAULT_DEVICE_STALE_MS,
  DevicePresenceRegistry,
  normalizeDevicePayload,
};
