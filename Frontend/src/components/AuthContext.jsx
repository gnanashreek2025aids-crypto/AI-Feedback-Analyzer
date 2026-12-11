import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { getCurrentUser } from '../services/authService';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('afa_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('afa_token') || null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('afa_token')));

  const logout = useCallback(() => {
    localStorage.removeItem('afa_token');
    localStorage.removeItem('afa_user');
    setToken(null);
    setUser(null);
  }, []);

  const setSession = useCallback((authToken, userData) => {
    localStorage.setItem('afa_token', authToken);
    localStorage.setItem('afa_user', JSON.stringify(userData));
    setToken(authToken);
    setUser(userData);
  }, []);

  const updateUserState = useCallback((userData) => {
    localStorage.setItem('afa_user', JSON.stringify(userData));
    setUser(userData);
  }, []);

  const refreshUser = useCallback(async () => {
    if (!localStorage.getItem('afa_token')) {
      setLoading(false);
      return;
    }
    try {
      const res = await getCurrentUser();
      if (res?.user) {
        updateUserState(res.user);
      }
    } catch {
      logout();
    } finally {
      setLoading(false);
    }
  }, [logout, updateUserState]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const handleUnauthorized = () => logout();
    window.addEventListener('afa:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('afa:unauthorized', handleUnauthorized);
  }, [logout]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        isAdmin: user?.role === 'admin',
        setSession,
        updateUserState,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
};

