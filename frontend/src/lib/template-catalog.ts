'use client';

import { useEffect, useMemo, useState } from 'react';

/**
 * The template catalog as curated in the admin dashboard: hidden/deleted templates removed,
 * edited titles/categories/tags applied, dashboard-added templates included, featured picks and
 * custom order. The built-in templates bundled with the site are the base — if the API can't be
 * reached the page simply shows them as before.
 */
const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export interface CatalogPayload {
  hidden: string[];
  featured: string[];
  edits: Record<string, { title?: string; description?: string; category?: string; tags?: string[]; isPremium?: boolean }>;
  order: Record<string, number>;
  custom: any[];
  categories: { id: string; label: string }[];
}

let cache: Promise<CatalogPayload | null> | null = null;
function loadCatalog(): Promise<CatalogPayload | null> {
  if (!cache) {
    cache = fetch(`${API}/templates/catalog`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => (d?.success ? (d as CatalogPayload) : null))
      .catch(() => null);
  }
  return cache;
}

export function useTemplateCatalog<T extends { id: string }>(base: T[]) {
  const [payload, setPayload] = useState<CatalogPayload | null>(null);
  useEffect(() => {
    let alive = true;
    loadCatalog().then((p) => alive && setPayload(p));
    return () => {
      alive = false;
    };
  }, []);

  return useMemo(() => {
    if (!payload) return { templates: base, featuredIds: [] as string[], order: {} as Record<string, number>, categories: null as CatalogPayload['categories'] | null, ready: false };
    const hidden = new Set(payload.hidden);
    const edited = base.filter((t) => !hidden.has(t.id)).map((t) => (payload.edits[t.id] ? ({ ...t, ...payload.edits[t.id] } as T) : t));
    const custom = payload.custom.filter((t) => !base.some((b) => b.id === t.id)) as T[];
    return {
      templates: [...custom, ...edited],
      featuredIds: payload.featured.filter((id) => !hidden.has(id)),
      order: payload.order,
      categories: payload.categories,
      ready: true,
    };
  }, [base, payload]);
}

/** ids the admin hid — for pages that list built-in templates directly */
export function useHiddenTemplateIds() {
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  useEffect(() => {
    loadCatalog().then((p) => p && setHidden(new Set(p.hidden)));
  }, []);
  return hidden;
}

/** count a template being opened in the Studio or the quick customizer (fire-and-forget) */
export function trackTemplateUse(id: string, action: 'open' | 'customize') {
  try {
    const token = localStorage.getItem('stamiox_auth_token');
    fetch(`${API}/templates/${encodeURIComponent(id)}/use`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ action }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* tracking must never interfere with the page */
  }
}
