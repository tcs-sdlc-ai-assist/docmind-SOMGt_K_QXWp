'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react';
import type { User } from '@/lib/types';
import { login as apiLogin } from '@/lib/api';

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  getToken: () => string | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function decodeJwtPayload(token: string): User | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return null;
    }
    const payload = parts[1];
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const decoded = atob(padded);
    const parsed = JSON.parse(decoded) as Record<string, unknown>;

    const userId = parsed.user_id ?? parsed.sub;
    const workspaceId = parsed.workspace_id;
    const email = parsed.email;

    if (typeof userId !== 'string' || typeof email !== 'string') {
      return null;
    }

    return {
      user_id: userId,
      workspace_id: typeof workspaceId === 'string' ? workspaceId : '',
      email: email,
    };
  } catch {
    return null;
  }
}

const TOKEN_KEY = 'access_token';

export function AuthProvider({ children }: { children: ReactNode }): JSX.Element {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(TOKEN_KEY);
    if (stored) {
      const decoded = decodeJwtPayload(stored);
      if (decoded) {
        setToken(stored);
        setUser(decoded);
      } else {
        localStorage.removeItem(TOKEN_KEY);
      }
    }
    setMounted(true);
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<void> => {
    const result = await apiLogin(email, password);
    const accessToken = result.access_token;
    localStorage.setItem(TOKEN_KEY, accessToken);
    const decoded = decodeJwtPayload(accessToken);
    setToken(accessToken);
    setUser(decoded);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const getToken = useCallback((): string | null => {
    return token;
  }, [token]);

  if (!mounted) {
    return <>{children}</>;
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: token !== null && user !== null,
        login,
        logout,
        getToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
