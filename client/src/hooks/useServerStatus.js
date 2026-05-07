import { useState, useEffect, useCallback } from 'react';

const SERVER_URL = process.env.REACT_APP_SERVER_URL;
const STATUS_TIMEOUT = 2 * 60 * 1000;

const useServerStatus = () => {
  const [serverOnline, setServerOnline] = useState(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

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
    try {
      const response = await fetch(SERVER_URL, { mode: 'no-cors' });
      setServerOnline(true);
    } catch {
      setServerOnline(false);
    }
  }, []);

  useEffect(() => {
    if (serverOnline === null) return;

    const timer = setTimeout(() => {
      setServerOnline(null);
    }, STATUS_TIMEOUT);

    return () => clearTimeout(timer);
  }, [serverOnline]);

  return { serverOnline, isOnline, checkServer };
};

export default useServerStatus;
