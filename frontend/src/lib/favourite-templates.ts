'use client';

import { isSignedIn } from './session-state';
import { useCallback, useEffect, useState } from 'react';

/**
 * Favourite templates — a list of template ids kept in this browser.
 * Every component using the hook stays in sync (same tab via a custom event, other tabs via `storage`).
 * When the visitor is signed in, the list is also kept on their account (so it follows them across
 * devices and appears in the admin dashboard's "Saved Stamps"). The browser list always works on its own.
 */
const KEY = 'stamiox_fav_templates';
const EVENT = 'stamiox:fav-templates';
const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

// signed in? the session itself is an HttpOnly cookie sent with same-origin requests
const authToken = () => (isSignedIn() ? 'cookie' : null);

function remote(method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown): Promise<any> {
  const token = authToken();
  if (!token) return Promise.resolve(null);
  return fetch(`${API}${path}`, {
    method,
    credentials: 'same-origin',
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
}

/** once per page load: merge this browser's favourites into the account and adopt the account's list */
let synced: Promise<void> | null = null;
function syncWithAccount() {
  if (synced || !authToken()) return;
  synced = remote('POST', '/favourites/sync', { templateIds: read() }).then((res) => {
    if (res?.success && Array.isArray(res.templateIds)) write(res.templateIds);
  });
}

function read(): string[] {
  try {
    const raw = localStorage.getItem(KEY);
    const ids = raw ? JSON.parse(raw) : [];
    return Array.isArray(ids) ? ids.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function write(ids: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    /* storage blocked — favourites just won't persist */
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: ids }));
}

export function useFavouriteTemplates() {
  const [ids, setIds] = useState<string[]>([]);

  useEffect(() => {
    setIds(read());
    syncWithAccount();
    const onLocal = (e: Event) => setIds((e as CustomEvent<string[]>).detail);
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setIds(read());
    };
    window.addEventListener(EVENT, onLocal);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(EVENT, onLocal);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const isFavourite = useCallback((id: string) => ids.includes(id), [ids]);

  /** Newest favourite goes first. */
  const toggleFavourite = useCallback((id: string) => {
    const cur = read();
    const removing = cur.includes(id);
    write(removing ? cur.filter((x) => x !== id) : [id, ...cur]);
    remote(removing ? 'DELETE' : 'POST', `/favourites/${encodeURIComponent(id)}`);
  }, []);

  return { favouriteIds: ids, isFavourite, toggleFavourite };
}
