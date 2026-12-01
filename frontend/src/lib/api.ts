// Same-origin API: the website forwards /api/* to the backend (see next.config.mjs).
// The login session is an HttpOnly cookie the browser sends by itself — no tokens in localStorage.
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

/** An API error with its HTTP status and (when given) the server's error code. */
export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
  }
}

export class ApiService {
  private static async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };
    const res = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers, credentials: 'same-origin' });
    let data: any = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    if (!res.ok) throw new ApiError(data?.message || `Request failed with status ${res.status}`, res.status, data?.code);
    return data as T;
  }

  // --- Account (sign-up / login / logout are in lib/auth-client.ts) ---
  /** The signed-in user's profile (also for users whose email is not confirmed yet). */
  static async getMe() {
    return this.request<{ success: boolean; user: any; subscription: any }>('/account/me');
  }

  static async getTemplates(params?: { category?: string; shape?: string; search?: string }) {
    const query = new URLSearchParams();
    if (params?.category) query.set('category', params.category);
    if (params?.shape) query.set('shape', params.shape);
    if (params?.search) query.set('search', params.search);

    return this.request<{ success: boolean; templates: any[] }>(`/templates?${query.toString()}`);
  }

  static async getTemplateById(id: string) {
    return this.request<{ success: boolean; template: any }>(`/templates/${id}`);
  }

  // --- Projects ---
  static async getProjects() {
    return this.request<{ success: boolean; projects: any[] }>('/projects');
  }

  static async getProjectById(id: string) {
    return this.request<{ success: boolean; project: any }>(`/projects/${id}`);
  }

  static async createProject(data: any) {
    return this.request<{ success: boolean; message: string; project: any }>('/projects', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  static async updateProject(id: string, data: any) {
    return this.request<{ success: boolean; message: string; project: any }>(`/projects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  static async deleteProject(id: string) {
    return this.request<{ success: boolean; message: string }>(`/projects/${id}`, {
      method: 'DELETE',
    });
  }

  static async duplicateProject(id: string) {
    return this.request<{ success: boolean; message: string; project: any }>(`/projects/${id}/duplicate`, {
      method: 'POST',
    });
  }

  // --- Cliparts ---
  static async getCliparts(category?: string) {
    const query = category ? `?category=${category}` : '';
    return this.request<{ success: boolean; cliparts: any[] }>(`/cliparts${query}`);
  }
}
