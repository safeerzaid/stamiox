/**
 * "My account" API (/api/me/*). Same-origin requests with the login cookie; the server decides
 * whose data it is (always the signed-in user's own).
 */
const API = process.env.NEXT_PUBLIC_API_URL || '/api';

export class AccountApiError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
  }
}

export async function meFetch<T = any>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, {
      ...rest,
      credentials: 'same-origin',
      headers: { ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(rest.headers as Record<string, string>) },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  } catch {
    throw new AccountApiError('Cannot reach StampDraw. Check your connection and try again.', 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new AccountApiError(data?.message || `Something went wrong (${res.status})`, res.status, data?.code);
  return data as T;
}

export type Paged<T> = { items: T[]; page: number; pageSize: number; total: number; pages: number };

export type MyDesign = {
  id: string;
  title: string;
  shape: string;
  widthMm: number;
  heightMm: number;
  inkColor: string;
  elementsJson: any[];
  isTemplate: boolean;
  sizeBytes: number;
  createdAt: string;
  updatedAt: string;
};
export type MyExport = { id: string; format: string; title: string; kind: 'single' | 'a4' | null; designId: string | null; createdAt: string };
export type MyFavourite = { templateId: string; savedAt: string; available: boolean; title: string; shape: string; widthMm: number; heightMm: number; defaultData: { inkColor: string; elements: any[] } | null };
export type MySession = { id: string; current: boolean; signedInAt: string; lastUsedAt: string; expiresAt: string; ip: string | null; device: string | null; browser: string | null; os: string | null };
export type MyLogin = { id: string; at: string; result: string; method: string; ip: string | null; device: string | null; browser: string | null; os: string | null; location: string | null };
export type MyProfile = { name: string; company: string; username: string; mobile: string; email: string; emailVerified: boolean; memberSince: string };
export type MySummary = { counts: { designs: number; templates: number; favourites: number; exports: number }; storageBytes: number; exportQuota: any };

export const formatBytes = (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
