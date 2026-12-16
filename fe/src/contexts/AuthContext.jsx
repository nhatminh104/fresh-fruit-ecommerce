import React from 'react';
import * as authService from '../services/authService';
import { clearAuthTokens, getAccessToken, getRefreshToken, isSessionRejected, setAuthTokens } from '../utils/authStorage';

export const AuthContext = React.createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = React.useState(null);
  const [initializing, setInitializing] = React.useState(true);
  // Còn token nhưng chưa xác nhận được phiên vì lỗi tạm thời (mất mạng, server lỗi): trang cần đăng nhập hiện nút Thử lại.
  const [sessionError, setSessionError] = React.useState(null);

  const restoreSession = React.useCallback(async () => {
    setInitializing(true);
    setSessionError(null);
    try {
      setUser(getAccessToken() ? await authService.getCurrentUser() : null);
    } catch (error) {
      setUser(null);
      if (isSessionRejected(error)) clearAuthTokens();
      else setSessionError(error);
    } finally {
      setInitializing(false);
    }
  }, []);

  React.useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  React.useEffect(() => {
    const handleExpiredSession = () => {
      clearAuthTokens();
      setUser(null);
    };
    window.addEventListener('auth:logout', handleExpiredSession);
    return () => window.removeEventListener('auth:logout', handleExpiredSession);
  }, []);

  const login = React.useCallback(async (credentials) => {
    const session = await authService.login(credentials);
    setAuthTokens(session);
    setSessionError(null);
    setUser(session.user);
    return session.user;
  }, []);

  const register = React.useCallback(async (payload) => {
    const session = await authService.register(payload);
    setAuthTokens(session);
    setSessionError(null);
    setUser(session.user);
    return session.user;
  }, []);

  const logout = React.useCallback(async () => {
    const refreshToken = getRefreshToken();
    try {
      if (refreshToken) await authService.logout(refreshToken);
    } catch {
      // Local session is still cleared when the API cannot be reached.
    } finally {
      clearAuthTokens();
      setUser(null);
    }
  }, []);

  // Tự đăng xuất sau IDLE_TIMEOUT_MS không có thao tác (click/phím/cuộn/chạm).
  const logoutRef = React.useRef(logout);
  logoutRef.current = logout;
  React.useEffect(() => {
    if (!user) return undefined;
    const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
    const ACTIVITY_EVENTS = ['click', 'keydown', 'mousemove', 'scroll', 'touchstart'];
    let timer = null;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => logoutRef.current(), IDLE_TIMEOUT_MS);
    };
    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    reset();
    return () => {
      clearTimeout(timer);
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [user]);

  const value = React.useMemo(
    () => ({
      user,
      initializing,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === 'admin',
      isCustomer: user?.role === 'customer',
      login,
      register,
      logout,
      sessionError,
      restoreSession,
      setUser,
    }),
    [user, initializing, login, register, logout, sessionError, restoreSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
