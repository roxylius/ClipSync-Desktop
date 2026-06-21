import { useState, useEffect, useCallback, useRef } from 'react';
import socketClient from '../socket/socketClient';
import clipSyncBridge from '../electron/clipSyncBridge';

const DEFAULT_DEVICE_INFO = {
  platform: 'desktop',
  deviceName: 'ClipSync Desktop',
};

const DEVICE_HEARTBEAT_INTERVAL_MS = 10 * 1000;

const getDeviceIdentifier = (device) =>
  device?.deviceId || device?.device_id || device?.id;

export const buildDesktopJoinMetadata = (deviceInfo = {}) => {
  const deviceId = deviceInfo.deviceId || deviceInfo.device_id;

  return {
    deviceId,
    device_id: deviceId,
    isMobile: false,
    deviceType: 'desktop',
    platform: deviceInfo.platform || DEFAULT_DEVICE_INFO.platform,
    deviceName: deviceInfo.deviceName || DEFAULT_DEVICE_INFO.deviceName,
    appVersion: deviceInfo.appVersion,
    syncEnabled: true,
  };
};

export const snapshotDeviceList = (devices = [], localDeviceId) => {
  const seen = new Set();
  const visibleDevices = [];

  devices.forEach((device) => {
    const deviceId = getDeviceIdentifier(device);
    if (!deviceId || deviceId === localDeviceId || seen.has(deviceId)) return;

    seen.add(deviceId);
    visibleDevices.push(device);
  });

  return visibleDevices;
};

export const mergeDeviceList = (devices, nextDevice, localDeviceId) => {
  const nextDeviceId = getDeviceIdentifier(nextDevice);
  if (!nextDeviceId || nextDeviceId === localDeviceId) return devices;

  const existingIndex = devices.findIndex(
    (device) => getDeviceIdentifier(device) === nextDeviceId
  );

  if (existingIndex === -1) {
    return [...devices, nextDevice];
  }

  return devices.map((device, index) => {
    if (index !== existingIndex) return device;

    const mergedDevice = { ...device, ...nextDevice };
    if (!device.deviceId && device.device_id && nextDevice.deviceId) {
      delete mergedDevice.deviceId;
    }
    if (!device.device_id && device.deviceId && nextDevice.device_id) {
      delete mergedDevice.device_id;
    }
    return mergedDevice;
  });
};

export const applyLegacyDeviceUpdate = (
  devices,
  nextDevice,
  localDeviceId,
  isSnapshotModeActive
) => {
  if (isSnapshotModeActive) return devices;
  return mergeDeviceList(devices, nextDevice, localDeviceId);
};

export const removeDeviceFromList = (devices, deviceToRemove) => {
  const removedDeviceId = getDeviceIdentifier(deviceToRemove);
  if (!removedDeviceId) return devices;

  return devices.filter(
    (device) => getDeviceIdentifier(device) !== removedDeviceId
  );
};

export const getClipboardMessage = (data) =>
  typeof data?.message === 'string' ? data.message : null;

export const SYNC_STATUS = {
  IDLE: 'idle',
  CONNECTING: 'connecting',
  CONNECTED: 'connected',
  DISCONNECTED: 'disconnected',
  ERROR: 'error',
  STOPPED: 'stopped',
};

const SYNC_STATUS_LABELS = {
  [SYNC_STATUS.IDLE]: 'Idle',
  [SYNC_STATUS.CONNECTING]: 'Connecting',
  [SYNC_STATUS.CONNECTED]: 'Connected',
  [SYNC_STATUS.DISCONNECTED]: 'Disconnected',
  [SYNC_STATUS.ERROR]: 'Error',
  [SYNC_STATUS.STOPPED]: 'Stopped',
};

const DROPPED_CLIPBOARD_SEND_MESSAGE =
  'Clipboard copied while sync is disconnected. It was not sent.';

export const getSyncStatusLabel = (status) =>
  SYNC_STATUS_LABELS[status] || 'Unknown';

export const getSyncErrorMessage = (error) => {
  if (!error) return null;
  if (typeof error === 'string') return error;
  return error.message || 'Unexpected desktop sync error';
};

/**
 * manages socket connection, clipboard IPC, and connected device list
 * call startSync() after auth to begin syncing — stopSync() tears down cleanly
 * @param {Object|null} user - authenticated user from AuthContext, null = don't sync
 */
const useClipboardSync = (user) => {
  const [devices, setDevices] = useState([]);
  const [isRunning, setIsRunning] = useState(false);
  const [syncStatus, setSyncStatus] = useState(SYNC_STATUS.IDLE);
  const [syncError, setSyncError] = useState(null);
  // Ref instead of state so cleanup fn is always current without re-renders
  const cleanupRef = useRef(null);
  const startRunRef = useRef(0);

  const startSync = useCallback(() => {
    if (!user || isRunning) return;

    const runId = startRunRef.current + 1;
    startRunRef.current = runId;
    let cancelled = false;

    setDevices([]);
    setIsRunning(true);
    setSyncStatus(SYNC_STATUS.CONNECTING);
    setSyncError(null);

    cleanupRef.current = () => {
      cancelled = true;
    };

    clipSyncBridge
      .getDeviceInfo()
      .then((deviceInfo) => {
        if (cancelled || startRunRef.current !== runId) return;

        const desktopMetadata = buildDesktopJoinMetadata(deviceInfo);
        const socket = socketClient.connect();
        if (!socket) {
          cleanupRef.current = null;
          setIsRunning(false);
          setSyncStatus(SYNC_STATUS.ERROR);
          setSyncError('Unable to start socket connection.');
          return;
        }
        let isSnapshotModeActive = false;

        const emitSafely = (event, payload) => {
          try {
            socket.emit(event, payload);
            return true;
          } catch (error) {
            console.warn('desktop_socket_emit_failed', error);
            setSyncStatus(SYNC_STATUS.ERROR);
            setSyncError(getSyncErrorMessage(error));
            return false;
          }
        };

        const emitDesktopMetadata = () => {
          emitSafely('device:join', desktopMetadata);
        };

        const emitDesktopHeartbeat = () => {
          if (socket.connected) {
            emitSafely('device:heartbeat', desktopMetadata);
          }
        };

        const handleSocketConnect = () => {
          setSyncStatus(SYNC_STATUS.CONNECTED);
          setSyncError(null);
          emitDesktopMetadata();
        };

        const handleSocketDisconnect = (reason) => {
          setSyncStatus(SYNC_STATUS.DISCONNECTED);
          setSyncError(
            reason ? `Socket disconnected: ${reason}` : 'Socket disconnected.'
          );
        };

        const handleSocketConnectError = (error) => {
          setSyncStatus(SYNC_STATUS.ERROR);
          setSyncError(getSyncErrorMessage(error) || 'Socket connection failed.');
        };

        const handleSnapshot = (payload = {}) => {
          isSnapshotModeActive = true;
          setDevices(
            snapshotDeviceList(payload.devices || [], desktopMetadata.deviceId)
          );
        };

        const handleDeviceConnected = (device) => {
          // Legacy fallback: snapshots are authoritative when present, but old servers still send per-device events.
          setDevices((prev) =>
            applyLegacyDeviceUpdate(
              prev,
              device,
              desktopMetadata.deviceId,
              isSnapshotModeActive
            )
          );

          emitSafely('device:info-response', desktopMetadata);
        };

        const handleDeviceExisting = (device) => {
          setDevices((prev) =>
            applyLegacyDeviceUpdate(
              prev,
              device,
              desktopMetadata.deviceId,
              isSnapshotModeActive
            )
          );
        };

        // Server requests device info when a new peer joins — respond so peer can display our device type
        const handleDeviceInfoRequest = () => {
          emitSafely('device:info-response', desktopMetadata);
        };

        const handleDeviceDisconnected = (data) => {
          if (isSnapshotModeActive) return;
          setDevices((prev) => removeDeviceFromList(prev, data));
        };

        const handleClipboardReceive = (data) => {
          const message = getClipboardMessage(data);
          if (message === null) {
            console.warn('desktop_clipboard_receive_rejected', {
              reason: 'message_must_be_string',
            });
            return;
          }

          console.log('desktop_clipboard_receive', {
            contentLength: message.length,
          });
          const didSendToDesktop = clipSyncBridge.sendRemoteText(message);
          if (didSendToDesktop === false) {
            setSyncStatus(SYNC_STATUS.ERROR);
            setSyncError('Unable to write received clipboard text to desktop.');
          }
        };

        socket.on('connect', handleSocketConnect);
        socket.on('disconnect', handleSocketDisconnect);
        socket.on('connect_error', handleSocketConnectError);
        socket.on('devices:snapshot', handleSnapshot);
        socket.on('device:connected', handleDeviceConnected);
        socket.on('device:existing', handleDeviceExisting);
        socket.on('device:send-info', handleDeviceInfoRequest);
        socket.on('device:disconnected', handleDeviceDisconnected);
        socket.on('clipboard:receive', handleClipboardReceive);

        const unsubClipboard = clipSyncBridge.onClipboardText((text) => {
          if (socket.connected) {
            emitSafely('clipboard:send', { message: text });
            return;
          }

          setSyncStatus(SYNC_STATUS.DISCONNECTED);
          setSyncError(DROPPED_CLIPBOARD_SEND_MESSAGE);
        });
        const heartbeatInterval = setInterval(
          emitDesktopHeartbeat,
          DEVICE_HEARTBEAT_INTERVAL_MS
        );

        cleanupRef.current = () => {
          cancelled = true;
          clearInterval(heartbeatInterval);
          unsubClipboard();
          socket.off('connect', handleSocketConnect);
          socket.off('disconnect', handleSocketDisconnect);
          socket.off('connect_error', handleSocketConnectError);
          socket.off('devices:snapshot', handleSnapshot);
          socket.off('device:connected', handleDeviceConnected);
          socket.off('device:existing', handleDeviceExisting);
          socket.off('device:send-info', handleDeviceInfoRequest);
          socket.off('device:disconnected', handleDeviceDisconnected);
          socket.off('clipboard:receive', handleClipboardReceive);
        };

        // Also emit join immediately if already connected — 'connect' event won't fire for existing connections
        if (socket.connected) {
          handleSocketConnect();
        }
      })
      .catch((error) => {
        console.error('Unable to start desktop clipboard sync:', error);
        if (startRunRef.current === runId) {
          cleanupRef.current = null;
          setIsRunning(false);
          setSyncStatus(SYNC_STATUS.ERROR);
          setSyncError(getSyncErrorMessage(error));
        }
      });
  }, [user, isRunning]);

  const stopSync = useCallback(() => {
    if (cleanupRef.current) {
      cleanupRef.current();
      cleanupRef.current = null;
    }
    startRunRef.current += 1;
    socketClient.disconnect();
    setDevices([]);
    setIsRunning(false);
    setSyncStatus(SYNC_STATUS.STOPPED);
    setSyncError(null);
  }, []);

  //cleanup on unmount — ensures no orphaned socket or IPC listeners survive component teardown
  useEffect(() => {
    return () => {
      if (cleanupRef.current) {
        cleanupRef.current();
      }
      startRunRef.current += 1;
      socketClient.disconnect();
    };
  }, []);

  return {
    devices,
    isRunning,
    startSync,
    stopSync,
    syncError,
    syncStatus,
    syncStatusLabel: getSyncStatusLabel(syncStatus),
  };
};

export default useClipboardSync;
