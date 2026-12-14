import React, { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

function readStoredUser() {
  try {
    const raw = localStorage.getItem('fms_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    localStorage.removeItem('fms_user');
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);
  const [token, setToken] = useState(() => localStorage.getItem('fms_token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const onUnauthorized = () => {
      setToken(null);
      setUser(null);
    };
    window.addEventListener('fms:unauthorized', onUnauthorized);
    return () => window.removeEventListener('fms:unauthorized', onUnauthorized);
  }, []);

  useEffect(() => {
    const init = async () => {
      if (!token) {
        setUser(null);
        setLoading(false);
        return;
      }
      try {
        const res = await api.get('/auth/me');
        setUser(res.data.user);
        localStorage.setItem('fms_user', JSON.stringify(res.data.user));
      } catch {
        localStorage.removeItem('fms_token');
        localStorage.removeItem('fms_user');
        setToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []); // eslint-disable-line

  const login = (tokenValue, userValue) => {
    localStorage.setItem('fms_token', tokenValue);
    localStorage.setItem('fms_user', JSON.stringify(userValue));
    setToken(tokenValue);
    setUser(userValue);
  };

  const updateUser = (userValue) => {
    localStorage.setItem('fms_user', JSON.stringify(userValue));
    setUser(userValue);
  };

  const logout = () => {
    localStorage.removeItem('fms_token');
    localStorage.removeItem('fms_user');
    setToken(null);
    setUser(null);
  };

  const value = { user, token, loading, login, logout, updateUser, isAuthenticated: !!user };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
