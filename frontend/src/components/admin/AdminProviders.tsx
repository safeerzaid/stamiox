'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { AdminProfile, Permission, adminFetch, adminToken, setUnauthorizedHandler } from '@/lib/admin-api';

/* ───────────── Toasts ───────────── */
type ToastKind = 'success' | 'error' | 'info';
interface ToastItem {
  id: number;
  kind: ToastKind;
  text: string;
}
const ToastCtx = createContext<{ toast: (text: string, kind?: ToastKind) => void }>({ toast: () => {} });
export const useToast = () => useContext(ToastCtx).toast;

function ToastHost({ items, dismiss }: { items: ToastItem[]; dismiss: (id: number) => void }) {
  return (
    <div className="fixed z-[300] bottom-4 right-4 left-4 sm:left-auto flex flex-col gap-2 sm:w-[360px] pointer-events-none" aria-live="polite">
      {items.map((t) => {
        const Icon = t.kind === 'success' ? CheckCircle2 : t.kind === 'error' ? AlertCircle : Info;
        return (
          <div
            key={t.id}
            className="adm-pop pointer-events-auto flex items-start gap-3 bg-[#0b1433] text-white rounded-2xl px-4 py-3 shadow-[0_18px_40px_-12px_rgba(11,20,51,.5)]"
            role={t.kind === 'error' ? 'alert' : 'status'}
          >
            <Icon className={`w-5 h-5 flex-shrink-0 mt-0.5 ${t.kind === 'success' ? 'text-emerald-400' : t.kind === 'error' ? 'text-rose-400' : 'text-sky-300'}`} />
            <span className="text-sm leading-snug flex-1">{t.text}</span>
            <button onClick={() => dismiss(t.id)} className="text-white/50 hover:text-white" aria-label="Dismiss">
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

/* ───────────── Admin session ───────────── */
interface AdminCtxValue {
  admin: AdminProfile | null;
  loading: boolean;
  unread: number;
  platform: { name: string; logoUrl: string };
  can: (p: Permission) => boolean;
  login: (email: string, password: string, remember?: boolean) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  setUnread: (n: number) => void;
  setAdmin: (a: AdminProfile) => void;
}
const AdminCtx = createContext<AdminCtxValue | null>(null);
export const useAdmin = () => {
  const v = useContext(AdminCtx);
  if (!v) throw new Error('useAdmin must be used inside AdminProviders');
  return v;
};

export function AdminProviders({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const toast = useCallback((text: string, kind: ToastKind = 'success') => {
    const id = ++seq.current;
    setToasts((t) => [...t.slice(-3), { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 6000 : 3800);
  }, []);

  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [unread, setUnread] = useState(0);
  const [platform, setPlatform] = useState({ name: 'StampDraw', logoUrl: '' });

  const refresh = useCallback(async () => {
    if (!adminToken.get()) {
      setAdmin(null);
      setLoading(false);
      return;
    }
    try {
      const res = await adminFetch<{ admin: AdminProfile; unreadNotifications: number; platform: { name: string; logoUrl: string } }>('/auth/me');
      setAdmin(res.admin);
      setUnread(res.unreadNotifications);
      setPlatform(res.platform);
    } catch {
      adminToken.clear();
      setAdmin(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // session expired / revoked on the server → back to sign-in
  useEffect(() => {
    setUnauthorizedHandler(() => {
      adminToken.clear();
      dataCache.clear();
      setAdmin(null);
      toast('Your admin session has ended. Please sign in again.', 'info');
      router.replace(`/admin/login?next=${encodeURIComponent(window.location.pathname)}`);
    });
    return () => {
      setUnauthorizedHandler(null);
    };
  }, [router, toast]);

  // keep the unread badge fresh
  useEffect(() => {
    if (!admin) return;
    const t = setInterval(() => {
      adminFetch<{ unreadNotifications: number }>('/auth/me')
        .then((r) => setUnread(r.unreadNotifications))
        .catch(() => {});
    }, 60_000);
    return () => clearInterval(t);
  }, [admin]);

  const login = useCallback(async (email: string, password: string, remember = true) => {
    const res = await adminFetch<{ token: string; admin: AdminProfile }>('/auth/login', { method: 'POST', json: { email, password } });
    adminToken.set(res.token, remember);
    setAdmin(res.admin);
    await refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    try {
      await adminFetch('/auth/logout', { method: 'POST' });
    } catch {
      /* the token is dropped either way */
    }
    adminToken.clear();
    dataCache.clear();
    setAdmin(null);
    router.replace('/admin/login');
  }, [router]);

  const value = useMemo<AdminCtxValue>(
    () => ({
      admin,
      loading,
      unread,
      platform,
      can: (p) => !!admin?.permissions.includes(p),
      login,
      logout,
      refresh,
      setUnread,
      setAdmin,
    }),
    [admin, loading, unread, platform, login, logout, refresh]
  );

  // route guard (the API enforces access; this only avoids showing an empty shell)
  useEffect(() => {
    if (loading) return;
    const isLogin = pathname === '/admin/login';
    if (!admin && !isLogin) router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
  }, [admin, loading, pathname, router]);

  return (
    <ToastCtx.Provider value={{ toast }}>
      <AdminCtx.Provider value={value}>
        {children}
        <ToastHost items={toasts} dismiss={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />
      </AdminCtx.Provider>
    </ToastCtx.Provider>
  );
}

/** responses kept in memory, so a page you return to shows straight away and refreshes quietly */
const dataCache = new Map<string, unknown>();
const CACHE_MAX = 80;
/** call after a change that makes cached pages out of date (e.g. after logout) */
export const clearAdminDataCache = () => dataCache.clear();

/** small data hook: loads on mount and whenever the path or deps change; exposes reload */
export function useAdminData<T>(path: string | null, deps: unknown[] = []) {
  const cached = path ? (dataCache.get(path) as T | undefined) : undefined;
  const [data, setDataState] = useState<T | null>(cached ?? null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!cached);
  const seq = useRef(0);
  const pathRef = useRef(path);
  pathRef.current = path;

  const setData = useCallback((v: T | null | ((prev: T | null) => T | null)) => {
    setDataState((prev) => {
      const next = typeof v === 'function' ? (v as (p: T | null) => T | null)(prev) : v;
      if (pathRef.current && next !== null) dataCache.set(pathRef.current, next);
      return next;
    });
  }, []);

  const load = useCallback(async () => {
    if (!path) return;
    const my = ++seq.current;
    const hit = dataCache.get(path) as T | undefined;
    if (hit !== undefined) setDataState(hit); // show what we had while refreshing
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch<T>(path);
      dataCache.set(path, res);
      if (dataCache.size > CACHE_MAX) dataCache.delete(dataCache.keys().next().value as string);
      if (my === seq.current) setDataState(res);
    } catch (e: any) {
      if (my === seq.current) setError(e.message || 'Could not load data');
    } finally {
      if (my === seq.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, ...deps]);
  useEffect(() => {
    load();
  }, [load]);
  return { data, error, loading, reload: load, setData };
}
