'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { UserProfile, UserSubscription } from '../types/stamp';
import { ApiService, ApiError } from '../lib/api';
import { authClient, LOGIN_FAILED, TOO_MANY } from '../lib/auth-client';
import { setSignedInVerified } from '../lib/session-state';

/** The signed-in user, with whether their email is confirmed and whether they have one at all. */
export type AuthUser = UserProfile & { emailVerified?: boolean; hasEmail?: boolean };

export interface RegisterInput {
  mobile: string;
  countryCode?: string;
  username: string;
  email: string;
  password: string;
}

interface AuthContextType {
  user: AuthUser | null;
  subscription: UserSubscription | null;
  isLoading: boolean;
  /** email, mobile number or username + password. Throws an Error with a friendly message. */
  loginAccount: (identifier: string, password: string) => Promise<AuthUser | null>;
  /** creates the account and sends the confirmation email (does not log in). Throws on failure. */
  /** creates the account and signs straight in. Throws on failure. */
  registerAccount: (input: RegisterInput) => Promise<AuthUser | null>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AuthUser | null>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/** keys the old token-based login kept in localStorage — removed on load */
const LEGACY_KEYS = ['stamiox_auth_token'];

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [subscription, setSubscription] = useState<UserSubscription | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const res = await ApiService.getMe();
      if (res.success && res.user) {
        setSignedInVerified(true);
        setUser(res.user);
        setSubscription(res.subscription);
        try {
          localStorage.setItem('stamiox_has_account', '1');
        } catch {
          /* ignore */
        }
        return res.user;
      }
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 401)) console.warn('Could not load the account:', err instanceof Error ? err.message : err);
    }
    setSignedInVerified(false);
    setUser(null);
    setSubscription(null);
    return null;
  }, []);

  useEffect(() => {
    try {
      LEGACY_KEYS.forEach((k) => localStorage.removeItem(k));
    } catch {
      /* ignore */
    }
    refreshUser().finally(() => setIsLoading(false));
  }, [refreshUser]);

  const loginAccount = async (identifier: string, password: string) => {
    const id = identifier.trim();
    const result = id.includes('@')
      ? await authClient.signIn.email({ email: id, password })
      : await authClient.signIn.username({ username: id, password });
    if (result.error) {
      throw new Error(result.error.status === 429 ? TOO_MANY : LOGIN_FAILED);
    }
    return refreshUser();
  };

  const registerAccount = async (input: RegisterInput) => {
    const result = await authClient.signUp.email({
      email: input.email.trim(),
      password: input.password,
      name: input.username.trim(),
      username: input.username.trim(),
      mobile: input.mobile.trim(),
      // the backend combines the number with the chosen country
      ...({ countryCode: input.countryCode || '+91' } as Record<string, string>),
    });
    if (result.error) {
      if (result.error.status === 429) throw new Error(TOO_MANY);
      const m = String(result.error.message || '');
      if (/already exists|already in use|already taken/i.test(m) && /email/i.test(m)) throw new Error('This email is already registered. Log in instead, or use “Forgot password?”.');
      throw new Error(m || 'Sign-up did not work. Please check the details and try again.');
    }
    // signed in straight away (no confirmation email)
    return refreshUser();
  };

  const logout = async () => {
    try {
      await authClient.signOut();
    } finally {
      setSignedInVerified(false);
      setUser(null);
      setSubscription(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, subscription, isLoading, loginAccount, registerAccount, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
