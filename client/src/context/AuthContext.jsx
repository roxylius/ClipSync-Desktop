import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { authApi } from '../api/authApi';
import clipSyncBridge from '../electron/clipSyncBridge';

//single source of truth for auth state — replaces the old localStorage + electron-store + server session mix
const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  //starts as true so components show loading state while session is being validated
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    setLoading(true);
    try {
      const { status, data } = await authApi.getUser();
      if (status === 200 && data) {
        const userData = { id: data._id, name: data.name, email: data.email };
        setUser(userData);
        // Sync user info to Electron main process so it persists across app restarts via electron-store
        clipSyncBridge.sendUserData({ name: userData.name, id: userData.id });
        return userData;
      }
      setUser(null);
      return null;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch (error) {
      console.warn('desktop_logout_request_failed', error);
    } finally {
      setUser(null);
      // Clear persisted user from electron-store so next launch shows login screen
      clipSyncBridge.removeUser();
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  return (
    <AuthContext.Provider value={{ user, loading, refreshSession, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
