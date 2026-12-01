'use client';

import { isSignedIn } from './session-state';
import { useCallback, useEffect, useState } from 'react';
import { requireLogin } from './require-login';

/**
 * StampDraw is free; the only limit is the number of exports (downloads, prints, image copies).
 * Every export goes through `claimExport()`: a guest is asked to sign in, a signed-in user's
 * export is recorded on the server (which enforces the allowance), and when the allowance is
 * used up the "export limit" message opens instead.
 */
const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
export const EXPORT_LIMIT_EVENT = 'stamiox:export-limit';
const QUOTA_EVENT = 'stamiox:export-quota';

export type ExportKind = 'svg' | 'png' | 'pdf' | 'print' | 'copy' | 'a4-svg' | 'a4-pdf' | 'a4-print';

export interface ExportQuota {
  limit: number;
  used: number;
  remaining: number;
  period: 'total' | 'day' | 'month';
  resetsAt: string | null;
  custom: boolean;
}

// signed in? the session itself is an HttpOnly cookie sent with same-origin requests
const token = () => (isSignedIn() ? 'cookie' : null);

const announce = (q: ExportQuota | null) => {
  if (q) window.dispatchEvent(new CustomEvent(QUOTA_EVENT, { detail: q }));
};

export async function fetchExportQuota(): Promise<ExportQuota | null> {
  const t = token();
  if (!t) return null;
  try {
    const r = await fetch(`${API}/exports/quota`, { credentials: 'same-origin' });
    const d = await r.json();
    if (d?.success) {
      announce(d.quota);
      return d.quota;
    }
  } catch {
    /* offline — the quota just isn't shown */
  }
  return null;
}

export interface ExportClaim {
  ok: boolean;
  exportId?: string;
}

/**
 * Ask permission to export. Returns { ok: true, exportId } when the export may go ahead.
 * Pass the exportId to `releaseExport` if the file then fails, so the user gets it back.
 */
export async function claimExport(
  user: unknown,
  kind: ExportKind,
  title?: string,
  from?: { designId?: string | null; sheet?: 'single' | 'a4' }
): Promise<ExportClaim> {
  if (!requireLogin(user, 'export')) return { ok: false };
  const t = token();
  if (!t) {
    requireLogin(null, 'export');
    return { ok: false };
  }
  try {
    const r = await fetch(`${API}/exports/consume`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ format: kind, title, designId: from?.designId || undefined, kind: from?.sheet }),
    });
    const d = await r.json().catch(() => null);
    if (r.ok && d?.success) {
      announce(d.quota);
      return { ok: true, exportId: d.exportId };
    }
    if (d?.code === 'EXPORT_LIMIT') {
      announce(d.quota);
      window.dispatchEvent(new CustomEvent(EXPORT_LIMIT_EVENT, { detail: { quota: d.quota } }));
      return { ok: false };
    }
    if (r.status === 401 || r.status === 403) {
      requireLogin(null, 'export');
      return { ok: false };
    }
    window.dispatchEvent(new CustomEvent(EXPORT_LIMIT_EVENT, { detail: { error: d?.message || 'Could not start the export. Please try again.' } }));
  } catch {
    window.dispatchEvent(new CustomEvent(EXPORT_LIMIT_EVENT, { detail: { error: 'Cannot reach StampDraw right now. Check your connection and try again.' } }));
  }
  return { ok: false };
}

/** give an export back when the file could not be made */
export async function releaseExport(exportId?: string) {
  const t = token();
  if (!exportId || !t) return;
  try {
    const r = await fetch(`${API}/exports/${encodeURIComponent(exportId)}`, { method: 'DELETE', credentials: 'same-origin' });
    const d = await r.json().catch(() => null);
    if (d?.quota) announce(d.quota);
  } catch {
    /* ignore */
  }
}

/** live view of the signed-in user's export allowance */
export function useExportQuota(user: unknown) {
  const [quota, setQuota] = useState<ExportQuota | null>(null);
  const refresh = useCallback(() => fetchExportQuota().then((q) => setQuota(q)), []);
  useEffect(() => {
    if (!user) {
      setQuota(null);
      return;
    }
    refresh();
    const on = (e: Event) => setQuota((e as CustomEvent<ExportQuota>).detail);
    window.addEventListener(QUOTA_EVENT, on);
    return () => window.removeEventListener(QUOTA_EVENT, on);
  }, [user, refresh]);
  return { quota, refresh };
}

export const periodText = (q: Pick<ExportQuota, 'period' | 'resetsAt'>) =>
  q.period === 'day' ? 'today' : q.period === 'month' ? 'this month' : 'in total';

export function resetText(q: ExportQuota) {
  if (!q.resetsAt) return 'Your free exports are used up.';
  const d = new Date(q.resetsAt);
  return q.period === 'day'
    ? `Your exports renew tomorrow (${d.toLocaleDateString('en', { day: 'numeric', month: 'short' })}).`
    : `Your exports renew on ${d.toLocaleDateString('en', { day: 'numeric', month: 'long' })}.`;
}
