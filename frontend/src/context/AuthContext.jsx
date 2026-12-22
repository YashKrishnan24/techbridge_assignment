import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { TOKEN_KEY, api, extractErrorMessage } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => logout();
    window.addEventListener('fintrack:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('fintrack:unauthorized', handleUnauthorized);
  }, [logout]);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      if (!token) {
        if (active) setLoading(false);
        return;
      }
      try {
        const res = await api.get('/auth/me');
        if (active) setUser(res.data.user);
      } catch {
        if (active) logout();
      } finally {
        if (active) setLoading(false);
      }
    }
    hydrate();
    return () => {
      active = false;
    };
  }, [token, logout]);

  const login = useCallback(async (email, password) => {
    try {
      const res = await api.post('/auth/login', { email, password });
      const { token: jwt, user: loggedInUser } = res.data;
      localStorage.setItem(TOKEN_KEY, jwt);
      setToken(jwt);
      setUser(loggedInUser);
      return { ok: true, user: loggedInUser };
    } catch (err) {
      return { ok: false, error: extractErrorMessage(err, 'Invalid credentials.') };
    }
  }, []);

  const register = useCallback(async (name, email, password) => {
    try {
      const res = await api.post('/auth/register', { name, email, password });
      const { token: jwt, user: createdUser } = res.data;
      localStorage.setItem(TOKEN_KEY, jwt);
      setToken(jwt);
      setUser(createdUser);
      return { ok: true, user: createdUser };
    } catch (err) {
      return { ok: false, error: extractErrorMessage(err, 'Registration failed.') };
    }
  }, []);

  const value = useMemo(() => {
    const role = user?.role || null;
    return {
      user,
      token,
      loading,
      isAuthenticated: Boolean(user && token),
      role,
      isAdmin: role === 'admin',
      isReadOnly: role === 'read-only',
      canEdit: role === 'admin' || role === 'user',
      login,
      register,
      logout,
    };
  }, [user, token, loading, login, register, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

