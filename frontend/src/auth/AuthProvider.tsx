import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiService, setCsrfToken } from '../services/apiService';
import { AuthContext, type AuthStatus } from './AuthContext';
import type { AuthPayload, User } from '../types';

interface AuthProviderProps {
  /** The application tree that needs to know who is signed in */
  children: React.ReactNode;
}

/**
 * Holds the signed-in user. The session itself lives in an httpOnly cookie the
 * browser sends automatically; this provider only keeps the profile and the
 * CSRF token, and asks the server on load whether the cookie is still valid.
 */
export default function AuthProvider({ children }: AuthProviderProps) {
  const [status, setStatus] = useState<AuthStatus>('checking');
  const [user, setUserState] = useState<User | null>(null);

  const accept = useCallback((payload: AuthPayload) => {
    setCsrfToken(payload.csrf_token);
    setUserState(payload.user);
    setStatus('signed-in');
  }, []);

  const clear = useCallback(() => {
    setCsrfToken(null);
    setUserState(null);
    setStatus('signed-out');
  }, []);

  useEffect(() => {
    let alive = true;
    apiService
      .me()
      .then((payload) => alive && accept(payload))
      .catch(() => {
        if (alive) clear();
      });
    return () => {
      alive = false;
    };
  }, [accept, clear]);

  const value = useMemo(
    () => ({
      status,
      user,
      signIn: async (email: string, password: string) => accept(await apiService.login({ email, password })),
      signUp: async (name: string, email: string, password: string) =>
        accept(await apiService.register({ name, email, password })),
      signOut: async () => {
        try {
          await apiService.logout();
        } finally {
          clear();
        }
      },
      setUser: (next: User) => setUserState(next),
      clear,
    }),
    [status, user, accept, clear],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
