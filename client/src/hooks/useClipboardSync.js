import { useState, useEffect, useCallback, useRef } from 'react';
import socketClient from '../socket/socketClient';
import clipSyncBridge from '../electron/clipSyncBridge';

/**
 * manages socket connection, clipboard IPC, and connected device list
 * call startSync() after auth to begin syncing — stopSync() tears down cleanly
 * @param {Object|null} user - authenticated user from AuthContext, null = don't sync
 */
const useClipboardSync = (user) => {
  const [devices, setDevices] = useState([]);
  const [isRunning, setIsRunning] = useState(false);
  // Ref instead of state so cleanup fn is always current without re-renders
  const cleanupRef = useRef(null);

  const startSync = useCallback(() => {
    if (!user || isRunning) return;

    const socket = socketClient.connect();

    socket.on('connect', () => {
      socket.emit('device:join', {
        isMobile: false,
        deviceType: 'desktop',
        device_id: socket.id,
      });
    });

    socket.on('device:connected', (device) => {
      // Dedup: same device can trigger multiple 'connected' events during reconnect
      setDevices((prev) => {
        if (prev.some((d) => d.device_id === device.device_id)) return prev;
        return [...prev, device];
      });

      socket.emit('device:info-response', {
        isMobile: false,
        deviceType: 'desktop',
      });
    });

    socket.on('device:existing', (device) => {
      setDevices((prev) => {
        if (prev.some((d) => d.device_id === device.device_id)) return prev;
        return [...prev, device];
      });
    });

    // Server requests device info when a new peer joins — respond so peer can display our device type
    socket.on('device:send-info', () => {
      socket.emit('device:info-response', {
        isMobile: false,
        deviceType: 'desktop',
      });
    });

    socket.on('device:disconnected', (data) => {
      setDevices((prev) =>
        prev.filter((d) => d.device_id !== data.device_id)
      );
    });

    socket.on('clipboard:receive', (data) => {
      clipSyncBridge.sendRemoteText(data.message);
    });

    const unsubClipboard = clipSyncBridge.onClipboardText((text) => {
      if (socket.connected) {
        socket.emit('clipboard:send', { message: text });
      }
    });

    cleanupRef.current = () => {
      unsubClipboard();
      socket.off('connect');
      socket.off('device:connected');
      socket.off('device:existing');
      socket.off('device:send-info');
      socket.off('device:disconnected');
      socket.off('clipboard:receive');
    };

    // Also emit join immediately if already connected — 'connect' event won't fire for existing connections
    if (socket.connected) {
      socket.emit('device:join', {
        isMobile: false,
        deviceType: 'desktop',
        device_id: socket.id,
      });
    }

    setIsRunning(true);
  }, [user, isRunning]);

  const stopSync = useCallback(() => {
    if (cleanupRef.current) {
      cleanupRef.current();
      cleanupRef.current = null;
    }
    socketClient.disconnect();
    setDevices([]);
    setIsRunning(false);
  }, []);

  //cleanup on unmount — ensures no orphaned socket or IPC listeners survive component teardown
  useEffect(() => {
    return () => {
      if (cleanupRef.current) {
        cleanupRef.current();
      }
      socketClient.disconnect();
    };
  }, []);

  return { devices, isRunning, startSync, stopSync };
};

export default useClipboardSync;
