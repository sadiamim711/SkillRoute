const rawApiBase = import.meta.env.VITE_API_BASE_URL;
export const API_BASE_URL = (
  rawApiBase !== undefined
    ? rawApiBase
    : import.meta.env.DEV
      ? 'http://127.0.0.1:5000'
      : ''
).replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

function capitalize(value) {
  if (!value) return 'Guide';
  const str = String(value).trim();
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

function formatTimestamp(raw) {
  if (!raw) return 'Just now';
  const normalized = typeof raw === 'string' ? raw.replace(' ', 'T') : raw;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return String(raw);
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function normalizeRoadmap(raw) {
  if (!raw) return null;

  let weekCursor = 1;
  const phases = (raw.phases || []).map((phase, pIdx) => {
    const durationWeeks = Math.max(1, Number(phase.duration_weeks) || 1);
    const startWeek = weekCursor;
    const endWeek = weekCursor + durationWeeks - 1;
    weekCursor = endWeek + 1;

    const modules = (phase.modules || []).map((mod, mIdx) => ({
      id: mod.id,
      phaseId: mod.phase_id ?? phase.id,
      order: mod.module_order ?? mIdx + 1,
      title: mod.title,
      description: mod.description || '',
      type: capitalize(mod.resource_type || 'guide'),
      resource_type: mod.resource_type || 'guide',
      hours: Number(mod.duration_hours) || 0,
      completed: Boolean(mod.is_completed),
    }));

    return {
      id: phase.id,
      roadmapId: phase.roadmap_id ?? raw.id,
      order: phase.phase_order ?? pIdx + 1,
      title: phase.title,
      objective: phase.summary || '',
      durationWeeks,
      startWeek,
      endWeek,
      weekLabel:
        startWeek === endWeek ? `Week ${startWeek}` : `Weeks ${startWeek}–${endWeek}`,
      modules,
    };
  });

  const weeklyHours = Number(raw.weekly_hours) || 10;

  return {
    id: raw.id,
    title: raw.title,
    targetSkill: raw.target_role || '',
    target_role: raw.target_role || '',
    summary: `Structured ${String(raw.level || 'Beginner').toLowerCase()} roadmap for ${raw.target_role || raw.title} at ${weeklyHours} hrs/week.`,
    level: raw.level || 'Beginner',
    weeklyHours,
    totalWeeks: Number(raw.total_weeks) || Math.max(1, weekCursor - 1),
    estimatedHours: Number(raw.estimated_hours) || 0,
    source: raw.source || null,
    stats: raw.stats || null,
    createdAt: raw.created_at || null,
    updatedAt: formatTimestamp(raw.updated_at || raw.created_at),
    isSample: false,
    phases,
  };
}

async function apiRequest(path, options = {}) {
  const url = `${API_BASE_URL}${path}`;
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
  };

  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
      credentials: 'include',
    });
  } catch {
    throw new ApiError(
      `Cannot reach the SkillRoute API at ${API_BASE_URL}. Make sure the Flask backend is running.`,
      0
    );
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json().catch(() => null);
  }

  if (!response.ok) {
    const serverMessage = data?.error || data?.message;
    const fallbackMessage =
      response.status === 401
        ? 'Authentication required. Please sign in.'
        : `Request failed (${response.status} ${response.statusText})`;
    throw new ApiError(serverMessage || fallbackMessage, response.status, data);
  }

  return data;
}

// --- Health ---

export async function checkHealth() {
  return apiRequest('/api/health');
}

// --- Auth ---

export async function registerUser({ name, email, password }) {
  const data = await apiRequest('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
  return data?.user || null;
}

export async function loginUser({ email, password }) {
  const data = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  return data?.user || null;
}

export async function logoutUser() {
  return apiRequest('/api/auth/logout', { method: 'POST' });
}

export async function getCurrentUser() {
  const data = await apiRequest('/api/auth/me');
  return data?.user || null;
}

// --- Roadmaps ---

export async function generateRoadmap({ target_role, level, weekly_hours }) {
  const data = await apiRequest('/api/roadmaps/generate', {
    method: 'POST',
    body: JSON.stringify({
      target_role,
      level,
      weekly_hours: Number(weekly_hours),
    }),
  });
  return normalizeRoadmap(data);
}

export async function listRoadmaps() {
  const data = await apiRequest('/api/roadmaps');
  const items = Array.isArray(data?.roadmaps) ? data.roadmaps : [];
  return items.map(normalizeRoadmap);
}

export async function getRoadmap(roadmapId) {
  const data = await apiRequest(`/api/roadmaps/${roadmapId}`);
  return normalizeRoadmap(data);
}

export async function toggleModule(moduleId, isCompleted) {
  const options = { method: 'PATCH', keepalive: true };
  if (typeof isCompleted === 'boolean') {
    options.body = JSON.stringify({ is_completed: isCompleted });
  }
  return apiRequest(`/api/modules/${moduleId}/toggle`, options);
}

export async function deleteRoadmap(roadmapId) {
  return apiRequest(`/api/roadmaps/${roadmapId}`, {
    method: 'DELETE',
  });
}
