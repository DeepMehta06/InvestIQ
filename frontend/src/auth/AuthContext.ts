import { createContext, useContext } from 'react';
import type { User } from '../types';

export type AuthStatus = 'checking' | 'signed-in' | 'signed-out';

export interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  setUser: (user: User) => void;
  clear: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

/** Access the signed-in user and auth actions. Must be used under AuthProvider. */
export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
