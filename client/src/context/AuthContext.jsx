import { useState, useEffect, useCallback, useMemo } from 'react';
import { AuthContext } from './authContextValue';
import {
  authApi,
  getStoredToken,
  setStoredToken,
  clearStoredToken,
  setUnauthorizedHandler,
} from '../services/api';

function computeInitials(name) {
  if (!name || typeof name !== 'string') return 'OP';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'OP';
  return parts
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function normalizeUser(rawUser) {
  if (!rawUser) return null;
  return {
    ...rawUser,
    initials: computeInitials(rawUser.name),
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isInitializing, setIsInitializing] = useState(() => Boolean(getStoredToken()));
  const [authNotice, setAuthNotice] = useState(null);

  const clearAuthNotice = useCallback(() => {
    setAuthNotice(null);
  }, []);

  const logout = useCallback(() => {
    clearStoredToken();
    setUser(null);
    setAuthNotice({
      type: 'success',
      text: 'You have been signed out safely.',
    });
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setAuthNotice({
        type: 'error',
        text: 'Your session expired or is invalid. Please sign in again.',
      });
    });

    return () => {
      setUnauthorizedHandler(null);
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    const token = getStoredToken();

    if (!token) {
      return undefined;
    }

    authApi
      .getMe()
      .then((data) => {
        if (!isMounted) return;
        setUser(normalizeUser(data.user));
      })
      .catch(() => {
        if (!isMounted) return;
        clearStoredToken();
        setUser(null);
        setAuthNotice({
          type: 'error',
          text: 'Your session expired or is invalid. Please sign in again.',
        });
      })
      .finally(() => {
        if (isMounted) {
          setIsInitializing(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const data = await authApi.login({ email, password });
    setStoredToken(data.token);
    const normalized = normalizeUser(data.user);
    setAuthNotice(null);
    setUser(normalized);
    return normalized;
  }, []);

  const register = useCallback(async ({ name, email, password }) => {
    const data = await authApi.register({ name, email, password });
    setStoredToken(data.token);
    const normalized = normalizeUser(data.user);
    setAuthNotice(null);
    setUser(normalized);
    return normalized;
  }, []);

  const refreshProfile = useCallback(async () => {
    const data = await authApi.getMe();
    const normalized = normalizeUser(data.user);
    setUser(normalized);
    return normalized;
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isInitializing,
      authNotice,
      clearAuthNotice,
      login,
      register,
      logout,
      refreshProfile,
    }),
    [user, isInitializing, authNotice, clearAuthNotice, login, register, logout, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
