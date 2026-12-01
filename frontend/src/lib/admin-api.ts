/**
 * Client for the admin dashboard API (/api/admin/*). Admins sign in with the normal StampDraw login:
 * the session is an HttpOnly cookie of this website (nothing is kept in localStorage). Every call is
 * authorised again on the server — this client only turns failures into readable errors.
 */
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

/** origin of the backend, for /uploads/... image paths ('' = this website, which forwards /uploads) */
export const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

export const assetUrl = (u?: string | null) => (!u ? '' : u.startsWith('/uploads/') ? `${API_ORIGIN}${u}` : u);

export class AdminApiError extends Error {
  status: number;
  field?: string;
  code?: string;
  constructor(message: string, status: number, field?: string, code?: string) {
    super(message);
    this.status = status;
    this.field = field;
    this.code = code;
  }
}

/** the old token-based admin login kept a token here — removed on load */
export function clearLegacyAdminToken() {
  try {
    localStorage.removeItem('stamiox_admin_token');
    sessionStorage.removeItem('stamiox_admin_token');
  } catch {
    /* storage blocked */
  }
}

/** called when the server says the session is gone (set by the auth provider) */
let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: (() => void) | null) => (onUnauthorized = fn);

export async function adminFetch<T = any>(path: string, options: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...init } = options;
  const headers: Record<string, string> = { ...(init.headers as Record<string, string>) };
  if (json !== undefined) headers['Content-Type'] = 'application/json';
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/admin${path}`, { ...init, headers, credentials: 'same-origin', body: json !== undefined ? JSON.stringify(json) : init.body });
  } catch {
    throw new AdminApiError('Cannot reach the StampDraw server. Check that the backend is running.', 0);
  }
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    if (res.status === 401) onUnauthorized?.();
    throw new AdminApiError(data?.message || `Request failed (${res.status})`, res.status, data?.field, data?.code);
  }
  return data as T;
}

/** query string from an object, skipping empty values */
export const qs = (params: Record<string, unknown>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '' && v !== 'all') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
};

export async function uploadAdminImage(file: File): Promise<string> {
  if (file.size > 5 * 1024 * 1024) throw new AdminApiError('Images must be 5 MB or smaller', 400);
  const dataUrl: string = await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new AdminApiError('Could not read the file', 400));
    r.readAsDataURL(file);
  });
  const res = await adminFetch<{ url: string }>('/uploads', { method: 'POST', json: { dataUrl } });
  return res.url;
}

export type Permission =
  | 'dashboard.view'
  | 'users.view'
  | 'users.status'
  | 'users.sessions'
  | 'users.details'
  | 'users.security'
  | 'logins.view'
  | 'audit.view'
  | 'viewas'
  | 'limits.manage'
  | 'system.view'
  | 'users.manage'
  | 'users.delete'
  | 'stamps.view'
  | 'stamps.manage'
  | 'templates.manage'
  | 'blogs.manage'
  | 'activity.view'
  | 'notifications.view'
  | 'settings.manage'
  | 'admins.manage';

export interface AdminProfile {
  id: string;
  name: string;
  email: string;
  role: 'SUPER_ADMIN' | 'ADMIN' | 'EDITOR';
  avatarUrl: string;
  lastLoginAt?: string;
  permissions: Permission[];
}

export interface Paged<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  pages: number;
}
