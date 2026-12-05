export interface UserSession {
  id: string;
  name: string;
  email: string;
  role: 'PRINCIPAL' | 'ADMIN' | 'TEACHER';
  school_id: string;
  school_name: string;
  assigned_class?: string | null;
}

const SESSION_KEY = 'schoolpulse_session';

export function saveSession(session: UserSession) {
  if (typeof window !== 'undefined') {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }
}

export function getSession(): UserSession | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as UserSession;
  } catch {
    return null;
  }
}

export function clearSession() {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(SESSION_KEY);
  }
}