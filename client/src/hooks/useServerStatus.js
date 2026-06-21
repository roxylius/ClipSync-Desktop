import { useState, useEffect, useCallback } from 'react';

const SERVER_URL = process.env.REACT_APP_SERVER_URL;
// Status expires after 2 min — forces re-check so stale "online" doesn't persist if server goes down
const STATUS_TIMEOUT = 2 * 60 * 1000;

const useServerStatus = () => {
  const [serverOnline, setServerOnline] = useState(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isCheckingServer, setIsCheckingServer] = useState(false);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => {
      setIsOnline(false);
      setServerOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const checkServer = useCallback(async () => {
    if (isCheckingServer) return;

    setIsCheckingServer(true);

    try {
      const response = await fetch(SERVER_URL, { cache: 'no-store' });
      setServerOnline(response.ok);
    } catch {
      setServerOnline(false);
    } finally {
      setIsCheckingServer(false);
    }
  }, [isCheckingServer]);

  // Reset to unknown after timeout so the UI shows "check status" button again
  useEffect(() => {
    if (serverOnline === null) return;

    const timer = setTimeout(() => {
      setServerOnline(null);
    }, STATUS_TIMEOUT);

    return () => clearTimeout(timer);
  }, [serverOnline]);

  return { serverOnline, isOnline, isCheckingServer, checkServer };
};

export default useServerStatus;
