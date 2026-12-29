import type { AppState, ElectionStatus, PublicUser } from '../shared/types';

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (init.body !== undefined) headers.set('Content-Type', 'application/json');

  const response = await fetch(path, {
    ...init,
    headers,
    credentials: 'same-origin',
  });

  if (response.status === 204) return undefined as T;

  const contentType = response.headers.get('content-type') ?? '';
  const payload = contentType.includes('application/json') ? await response.json() : null;
  if (!response.ok) {
    const code = payload?.error?.code ?? 'REQUEST_FAILED';
    const message = payload?.error?.message ?? '网络开小差了，请稍后再试';
    throw new ApiClientError(response.status, code, message);
  }
  return payload as T;
}

export const api = {
  login(username: string, password: string): Promise<{ user: PublicUser }> {
    return apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  },
  logout(): Promise<{ ok: true }> {
    return apiFetch('/api/auth/logout', { method: 'POST' });
  },
  me(): Promise<{ user: PublicUser }> {
    return apiFetch('/api/auth/me');
  },
  changePassword(currentPassword: string, newPassword: string): Promise<void> {
    return apiFetch('/api/auth/password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },
  state(): Promise<AppState> {
    return apiFetch('/api/state');
  },
  setApproval(projectId: number, approved: boolean): Promise<AppState> {
    return apiFetch(`/api/projects/${projectId}/approval`, {
      method: 'PUT',
      body: JSON.stringify({ approved }),
    });
  },
  setNegative(projectId: number, quantity: number): Promise<AppState> {
    return apiFetch(`/api/projects/${projectId}/negative`, {
      method: 'PUT',
      body: JSON.stringify({ quantity }),
    });
  },
  clearMyVotes(): Promise<AppState> {
    return apiFetch('/api/votes/me', { method: 'DELETE' });
  },
  setElectionStatus(status: ElectionStatus): Promise<AppState> {
    return apiFetch('/api/admin/election', {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },
};
