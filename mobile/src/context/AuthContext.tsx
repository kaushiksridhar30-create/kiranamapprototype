import React, { createContext, useContext, useState } from 'react';
import { apiRequest } from '../api/client';

export type UserRole = 'customer' | 'store' | 'agent';

export interface User {
  id: number;
  name: string;
  phone: string;
  role: UserRole;
  neighborhood: string;
  address: string;
  onboarded: number;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  login: (phone: string, password: string) => Promise<void>;
  register: (payload: {
    name: string;
    phone: string;
    password: string;
    role: UserRole;
    neighborhood: string;
    address: string;
  }) => Promise<void>;
  devSwitchRole: (role: UserRole) => Promise<void>;
  completeOnboarding: (neighborhood: string, address: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);

  const login = async (phone: string, password: string) => {
    const res = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ phone, password }),
    });
    setToken(res.token);
    setUser(res.user);
  };

  const register = async (payload: {
    name: string;
    phone: string;
    password: string;
    role: UserRole;
    neighborhood: string;
    address: string;
  }) => {
    const res = await apiRequest<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setToken(res.token);
    setUser(res.user);
  };

  const devSwitchRole = async (role: UserRole) => {
    const res = await apiRequest<{ token: string; user: User }>('/api/auth/dev-switch', {
      method: 'POST',
      body: JSON.stringify({ role }),
    });
    setToken(res.token);
    setUser(res.user);
  };

  const completeOnboarding = async (neighborhood: string, address: string) => {
    const res = await apiRequest<{ user: User }>(
      '/api/auth/onboard',
      {
        method: 'POST',
        body: JSON.stringify({ neighborhood, address }),
      },
      token
    );
    setUser(res.user);
  };

  const logout = () => {
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, token, login, register, devSwitchRole, completeOnboarding, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
