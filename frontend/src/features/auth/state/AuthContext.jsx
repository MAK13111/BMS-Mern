import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getAuthToken, setAuthToken } from '../../../shared/api/httpClient.js';
import authApi from '../api/authApi.js';

const AuthContext = createContext(null);

/**
 * Auth state provider managing initial setup detection, JWT session restore, login, and logout.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [setupRequired, setSetupRequired] = useState(false);
  const [bootstrapError, setBootstrapError] = useState('');
  const [loading, setLoading] = useState(true);

  const bootstrap = useCallback(async () => {
    setLoading(true);
    setBootstrapError('');
    try {
      const statusRes = await authApi.getSetupStatus();
      const needsSetup = Boolean(statusRes.data?.setupRequired);
      setSetupRequired(needsSetup);

      if (!needsSetup && getAuthToken()) {
        try {
          const meRes = await authApi.me();
          setUser(meRes.data || null);
        } catch {
          setAuthToken(null);
          setUser(null);
        }
      } else {
        setUser(null);
      }
    } catch (err) {
      setUser(null);
      setBootstrapError(
        err?.message || 'Unable to connect to BMS backend or database. Please retry.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const setupInitialAdmin = useCallback(async ({ username, password, confirmPassword }) => {
    const res = await authApi.setupInitialAdmin({ username, password, confirmPassword });
    setAuthToken(res.data?.token || null);
    setUser(res.data?.user || null);
    setSetupRequired(false);
    return res.data?.user;
  }, []);

  const login = useCallback(async ({ username, password }) => {
    const res = await authApi.login({ username, password });
    setAuthToken(res.data?.token || null);
    setUser(res.data?.user || null);
    setSetupRequired(false);
    return res.data?.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (getAuthToken()) {
        await authApi.logout();
      }
    } catch {
      // Clear local session even if server logout call fails
    } finally {
      setAuthToken(null);
      setUser(null);
    }
  }, []);

  const role = user?.role ? user.role.toLowerCase() : null;
  const isAdmin = role === 'admin';
  const permissions = useMemo(
    () => ({
      ...(user?.permissions || {}),
      canViewPurchasePrices: Boolean(isAdmin || user?.permissions?.canViewCostPrice),
      canEditSaleBills: Boolean(isAdmin || user?.permissions?.canEditSaleBills),
      canViewProfitAndStatements: Boolean(
        isAdmin ||
          user?.permissions?.canViewProfitReport ||
          user?.permissions?.canViewBalanceSheet
      ),
    }),
    [isAdmin, user?.permissions]
  );

  const value = useMemo(
    () => ({
      user,
      currentUser: user
        ? { ...user, name: user.fullName || user.username, role }
        : null,
      role,
      isAdmin,
      permissions,
      configured: !setupRequired,
      setupRequired,
      bootstrapError,
      loading,
      setupInitialAdmin,
      login,
      logout,
      refreshSession: bootstrap,
    }),
    [
      user,
      role,
      isAdmin,
      permissions,
      setupRequired,
      bootstrapError,
      loading,
      setupInitialAdmin,
      login,
      logout,
      bootstrap,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
