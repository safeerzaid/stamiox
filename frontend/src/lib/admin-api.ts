/**
 * Client for the admin dashboard API (/api/admin/*). The admin session token is kept apart
 * from the site's user token. Every call is authorised again on the server — this client only
 * carries the token and turns failures into readable errors.
 */
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
const TOKEN_KEY = 'stamiox_admin_token';

/** origin of the backend, for /uploads/... image paths */
export const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

export const assetUrl = (u?: string | null) => (!u ? '' : u.startsWith('/uploads/') ? `${API_ORIGIN}${u}` : u);

export class AdminApiError extends Error {
  status: number;
  field?: string;
  constructor(message: string, status: number, field?: string) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

/** "Remember me" keeps the token across browser restarts; otherwise it lasts until the tab closes */
export const adminToken = {
  get(): string | null {
    try {
      return typeof window === 'undefined' ? null : sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(t: string, remember = true) {
    try {
      adminToken.clear();
      (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, t);
    } catch {
      /* storage blocked */
    }
  },
  clear() {
    try {
      localStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      /* storage blocked */
    }
  },
};

/** called when the server says the session is gone (set by the auth provider) */
let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: (() => void) | null) => (onUnauthorized = fn);

export async function adminFetch<T = any>(path: string, options: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...init } = options;
  const headers: Record<string, string> = { ...(init.headers as Record<string, string>) };
  if (json !== undefined) headers['Content-Type'] = 'application/json';
  const token = adminToken.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/admin${path}`, { ...init, headers, body: json !== undefined ? JSON.stringify(json) : init.body });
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
    if (res.status === 401 && !path.startsWith('/auth/login')) onUnauthorized?.();
    throw new AdminApiError(data?.message || `Request failed (${res.status})`, res.status, data?.field);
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
