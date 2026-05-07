import React, { createContext, useContext, useState, useCallback } from 'react';
import { authApi } from '../api/authApi';
import clipSyncBridge from '../electron/clipSyncBridge';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    setLoading(true);
    try {
      const { status, data } = await authApi.getUser();
      if (status === 200 && data) {
        const userData = { id: data._id, name: data.name, email: data.email };
        setUser(userData);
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
    await authApi.logout();
    setUser(null);
    clipSyncBridge.removeUser();
  }, []);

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
