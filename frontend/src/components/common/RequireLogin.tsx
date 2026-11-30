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
 * The design tools are for signed-in users only: guests are sent to the login page first and
 * come straight back to the same address once they are signed in (same as the Studio editor).
 */
export function RequireLogin({ children, label = 'Opening…' }: { children: React.ReactNode; label?: string }) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (isLoading || user) return;
    const here = window.location.pathname + window.location.search;
    router.replace(`/login?tab=login&next=${encodeURIComponent(here)}`);
  }, [isLoading, user, router]);

  if (isLoading || !user) {
    return (
      <div className="min-h-[60vh] w-full flex flex-col items-center justify-center gap-3">
        <span className="w-6 h-6 rounded-full border-2 border-slate-300 border-t-[#1a47b0] animate-spin" />
        <span className="text-[15px] text-slate-500 dark:text-slate-400">{isLoading ? label : 'Please log in to start designing…'}</span>
      </div>
    );
  }
  return <>{children}</>;
}
