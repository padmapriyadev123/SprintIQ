import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { authApi, tokenStore, refreshSession, setSessionHandlers } from '../api';

const AuthContext = createContext(null);

// Renew the access token this many seconds before it expires.
const RENEW_MARGIN_S = 30;

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const timer = useRef(null);

  const clearTimer = () => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } };

  const applySession = useCallback((data) => {
    tokenStore.set(data.accessToken);
    setCurrentUser(data.user);
    clearTimer();
    const waitMs = Math.max((data.expiresIn || 600) - RENEW_MARGIN_S, 10) * 1000;
    timer.current = setTimeout(() => { refreshSession().catch(() => {}); }, waitMs); // success -> onRefreshed -> applySession
  }, []);

  const endSession = useCallback(() => {
    clearTimer();
    tokenStore.clear();
    setCurrentUser(null);
  }, []);

  // Secure session restoration: the HttpOnly refresh cookie is exchanged for a fresh access token + user.
  useEffect(() => {
    let cancelled = false;
    setSessionHandlers({ onRefreshed: applySession, onAuthFailure: endSession });
    refreshSession()
      .catch(() => { if (!cancelled) endSession(); })       // no/expired session -> logged out
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; clearTimer(); };
  }, [applySession, endSession]);

  const login = useCallback(async (email, password, rememberMe = false) => {
    const data = await authApi.login(email, password, rememberMe);
    applySession(data);
    return data.user;
  }, [applySession]);

  // Registration never logs the user in; the caller sends them to the sign-in page.
  const register = useCallback((payload) => authApi.register(payload), []);

  const logout = useCallback(async () => {
    try { await authApi.logout(); } catch { /* cookie is cleared server-side when reachable; local state is cleared regardless */ }
    endSession();
  }, [endSession]);

  const value = {
    currentUser,
    isAuthenticated: !!currentUser,
    loading,
    login,
    register,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
