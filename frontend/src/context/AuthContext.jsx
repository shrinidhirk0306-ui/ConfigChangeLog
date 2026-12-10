import React, { createContext, useContext, useState, useEffect } from 'react';
import authService from '../services/authService';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => authService.getCachedUser());
  const [token, setToken] = useState(() => authService.getToken());
  const [loading, setLoading] = useState(() => Boolean(authService.getToken()));

  // Initialize and verify authentication state on mount
  useEffect(() => {
    let isMounted = true;
    const savedToken = authService.getToken();

    if (savedToken) {
      authService.getMe()
        .then((res) => {
          if (isMounted && res.success && res.data) {
            setUser(res.data);
            setToken(savedToken);
            localStorage.setItem('configchange_user', JSON.stringify(res.data));
          }
        })
        .catch((err) => {
          console.warn('Session check failed or expired:', err.message);
          if (isMounted) {
            authService.logout();
            setUser(null);
            setToken(null);
          }
        })
        .finally(() => {
          if (isMounted) {
            setLoading(false);
          }
        });
    }

    // Listen for global session expiration dispatched by axios interceptor
    const handleExpired = () => {
      setUser(null);
      setToken(null);
    };

    window.addEventListener('auth:session-expired', handleExpired);
    return () => {
      isMounted = false;
      window.removeEventListener('auth:session-expired', handleExpired);
    };
  }, []);

  // Login handler
  const login = async (email, password) => {
    const res = await authService.login(email, password);
    if (res.token && res.data) {
      setUser(res.data);
      setToken(res.token);
    }
    return res;
  };

  // Registration handler (strictly viewer)
  const register = async (name, email, password) => {
    const res = await authService.register(name, email, password);
    if (res.token && res.data) {
      setUser(res.data);
      setToken(res.token);
    }
    return res;
  };

  // Logout handler
  const logout = () => {
    authService.logout();
    setUser(null);
    setToken(null);
  };

  // Role helper checks
  const isAdmin = user?.role === 'admin';
  const isEditor = user?.role === 'editor';
  const isViewer = user?.role === 'viewer';
  const canPropose = isAdmin || isEditor;
  const canApprove = isAdmin;
  const canCreateSetting = isAdmin;

  const value = {
    user,
    token,
    isAuthenticated: !!token && !!user,
    loading,
    login,
    register,
    logout,
    isAdmin,
    isEditor,
    isViewer,
    canPropose,
    canApprove,
    canCreateSetting,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

