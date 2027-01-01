'use client';

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === 'development' ? 'http://localhost:3000/api/v1' : '/api/v1')
).replace(/\/$/, '');

function cookie(name: string): string {
  if (typeof document === 'undefined') return '';
  return (
    document.cookie
      .split('; ')
      .find((part) => part.startsWith(`${name}=`))
      ?.slice(name.length + 1) || ''
  );
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type'))
    headers.set('Content-Type', 'application/json');
  if (!['GET', 'HEAD'].includes(method)) {
    const csrf = decodeURIComponent(cookie('cbt_csrf'));
    if (csrf) headers.set('X-CSRF-Token', csrf);
  }
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, headers, credentials: 'include' });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(
        'We couldn’t reach the platform service. Check your connection and try again.',
      );
    }
    throw error;
  }
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const error = data as { detail?: string; message?: string; title?: string } | null;
    throw new Error(
      error?.detail || error?.message || error?.title || `Request failed (${response.status})`,
    );
  }
  return data as T;
}

export function list<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (!value || typeof value !== 'object') return [];
  const row = value as Record<string, unknown>;
  const items = row.data ?? row.items;
  return Array.isArray(items) ? (items as T[]) : [];
}
