import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { setUnauthorizedHandler, tokenStore } from '../services/api.js';
import * as adminService from '../services/adminService.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(tokenStore.get() ? 'loading' : 'anonymous');

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
    setStatus('anonymous');
  }, []);

  const refresh = useCallback(async () => {
    if (!tokenStore.get()) return logout();
    try {
      setUser(await adminService.me());
      setStatus('authenticated');
    } catch {
      logout();
    }
  }, [logout]);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    refresh();
  }, [logout, refresh]);

  const startSession = useCallback(async (token) => {
    tokenStore.set(token);
    setStatus('loading');
    await refresh();
  }, [refresh]);

  const login = useCallback(async (email, password) => {
    const { token } = await adminService.login(email, password);
    await startSession(token);
  }, [startSession]);

  const signup = useCallback(async (body) => {
    const { token } = await adminService.register(body);
    await startSession(token);
  }, [startSession]);

  const value = useMemo(() => ({ user, status, login, signup, logout, refresh }), [user, status, login, signup, logout, refresh]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
