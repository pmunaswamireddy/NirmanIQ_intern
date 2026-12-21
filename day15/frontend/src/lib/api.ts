const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3015';

export interface AuthUser {
  id: string;
  email: string;
  role: 'PM' | 'SE';
}
export function clearAuth() {
  localStorage.removeItem('day15_token');
  localStorage.removeItem('day15_user');
}
export function getAuth(): { token: string | null; user: AuthUser | null } {
  if (typeof window === 'undefined') return { token: null, user: null };
  const token = localStorage.getItem('day15_token');
  const raw = localStorage.getItem('day15_user');
  try {
    return { token, user: raw ? JSON.parse(raw) : null };
  } catch (err) {
    console.log(err);
    clearAuth();
    return { token: null, user: null };
  }
}

export function saveAuth(token: string, user: AuthUser) {
  localStorage.setItem('day15_token', token);
  localStorage.setItem('day15_user', JSON.stringify(user));
}

async function request(path: string, options: RequestInit = {}) {
  const { token } = getAuth();
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const msg = Array.isArray(err.message) ? err.message.join(', ') : err.message;
    throw new Error(msg || `Error ${res.status}`);
  }
  return res.json();
}

export const api = {
  login: (email: string, password: string) => request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  getProjects: (status?: string, search?: string) => {
    const sp = new URLSearchParams();
    if (status && status !== 'ALL') sp.set('status', status);
    if (search) sp.set('search', search);
    return request(`/projects${sp.toString() ? `?${sp.toString()}` : ''}`);
  },
  getProject: (id: string) => request(`/projects/${id}`),
  createProject: (data: { name: string; location: string; status: string }) => request('/projects', { method: 'POST', body: JSON.stringify(data) }),
  updateProject: (id: string, data: { name?: string; location?: string; status?: string }) => request(`/projects/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteProject: (id: string) => request(`/projects/${id}`, { method: 'DELETE' }),
  createTower: (projectId: string, data: { name: string; floorCount: number }) => request(`/projects/${projectId}/towers`, { method: 'POST', body: JSON.stringify(data) }),
  getTower: (towerId: string) => request(`/towers/${towerId}`),
  updateFloorProgress: (floorId: string, completionPercentage: number) => request(`/floors/${floorId}/progress`, { method: 'PATCH', body: JSON.stringify({ completionPercentage }) }),
};
