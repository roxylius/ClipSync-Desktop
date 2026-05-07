import { useState, useEffect, useCallback, useRef } from 'react';
import socketClient from '../socket/socketClient';
import clipSyncBridge from '../electron/clipSyncBridge';

const useClipboardSync = (user) => {
  const [devices, setDevices] = useState([]);
  const [isRunning, setIsRunning] = useState(false);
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
