'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';

/** Send a guest to the login page; after logging in they come straight back to `next` (default: this page). */
export function goToLogin(next?: string) {
  if (typeof window === 'undefined') return;
  const here = next ?? window.location.pathname + window.location.search;
  window.location.assign(`/login?tab=login&next=${encodeURIComponent(here)}`);
}

/**
 * Where someone must go before they may use a protected page, or null when they may stay.
 * Guests log in; signed-in users without a confirmed email add or confirm one first.
 * (The server checks the same thing on every page load and API call — this only avoids a flash.)
 */
export function gateRedirect(user: { emailVerified?: boolean; hasEmail?: boolean } | null, here: string): string | null {
  const n = encodeURIComponent(here);
  if (!user) return `/login?tab=login&next=${n}`;
  if (!user.emailVerified) return `${user.hasEmail ? '/verify-email' : '/add-email'}?next=${n}`;
  return null;
}

/**
 * The design tools are for signed-in users with a confirmed email only: everyone else is sent to
 * log in (or confirm their email) first and comes straight back to the same address afterwards.
 */
export function RequireLogin({ children, label = 'Opening…' }: { children: React.ReactNode; label?: string }) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const blocked = !isLoading && (!user || !user.emailVerified);
  useEffect(() => {
    if (isLoading) return;
    const to = gateRedirect(user, window.location.pathname + window.location.search);
    if (to) router.replace(to);
  }, [isLoading, user, router]);

  if (isLoading || blocked) {
    return (
      <div className="min-h-[60vh] w-full flex flex-col items-center justify-center gap-3">
        <span className="w-6 h-6 rounded-full border-2 border-slate-300 border-t-[#1a47b0] animate-spin" />
        <span className="text-[15px] text-slate-500 dark:text-slate-400">{isLoading ? label : 'Please log in to start designing…'}</span>
      </div>
    );
  }
  return <>{children}</>;
}
