import type { AuthUser, CompletionRecord, Project, Task, WorkspaceData } from './types';

const LEGACY_WORKSPACE_KEY = 'taskly.workspace.v1';
const LEGACY_HISTORY_KEY = 'taskly.history.v1';
const THEME_KEY = 'taskly.theme';
const AUTH_USER_KEY = 'taskly.auth.user';

export function isBrowser(): boolean {
  return typeof window !== 'undefined';
}

export function getWorkspaceKey(userId?: string | null): string {
  return userId ? `taskly.workspace.${userId}` : 'taskly.workspace.default';
}

export function getHistoryKey(userId?: string | null): string {
  return userId ? `taskly.history.${userId}` : 'taskly.history.default';
}

/**
 * Checks if workspace data consists purely of the legacy placeholder/sample data.
 */
export function isSampleWorkspace(data: unknown): boolean {
  if (!data || typeof data !== 'object') return false;
  const workspace = data as Partial<WorkspaceData>;
  if (!Array.isArray(workspace.projects) && !Array.isArray(workspace.tasks)) return false;

  const sampleProjectIds = new Set(['proj-orbit', 'proj-notes', 'proj-site']);
  const sampleTaskIds = new Set(['task-1', 'task-2', 'task-3', 'task-4', 'task-5']);

  const projects = workspace.projects || [];
  const tasks = workspace.tasks || [];

  if (projects.length === 0 && tasks.length === 0) return false;

  const allProjectsSample = projects.every((p) => sampleProjectIds.has(p.id));
  const allTasksSample = tasks.every((t) => sampleTaskIds.has(t.id));

  return allProjectsSample && allTasksSample;
}

/**
 * Loads the user's workspace from localStorage.
 * If no data exists or if the existing data is legacy sample data, returns a clean slate { projects: [], tasks: [] }.
 */
export function loadWorkspace(userId?: string | null): WorkspaceData {
  const empty: WorkspaceData = { projects: [], tasks: [] };
  if (!isBrowser()) return empty;

  try {
    const key = getWorkspaceKey(userId);
    let raw = localStorage.getItem(key);

    // If not found in user key, check legacy key
    if (!raw && !userId) {
      raw = localStorage.getItem(LEGACY_WORKSPACE_KEY);
    }

    if (!raw) return empty;

    const parsed: unknown = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !('tasks' in parsed) ||
      !('projects' in parsed) ||
      !Array.isArray(parsed.tasks) ||
      !Array.isArray(parsed.projects)
    ) {
      return empty;
    }

    const projects = parsed.projects as Project[];
    const tasks = parsed.tasks as Task[];
    const data: WorkspaceData = { projects, tasks };

    // If existing stored data is the sample dummy data, wipe it out once and for all!
    if (isSampleWorkspace(data)) {
      localStorage.removeItem(key);
      localStorage.removeItem(LEGACY_WORKSPACE_KEY);
      return empty;
    }

    return data;
  } catch {
    return empty;
  }
}

/**
 * Saves workspace to localStorage scoped to the user.
 */
export function saveWorkspace(data: WorkspaceData, userId?: string | null): void {
  if (!isBrowser()) return;
  try {
    const key = getWorkspaceKey(userId);
    localStorage.setItem(key, JSON.stringify(data));
  } catch (error) {
    console.error('Failed to save workspace to localStorage', error);
  }
}

/**
 * Loads completion history from localStorage scoped to the user.
 */
export function loadCompletionHistory(userId?: string | null): CompletionRecord[] {
  if (!isBrowser()) return [];
  try {
    const key = getHistoryKey(userId);
    let raw = localStorage.getItem(key);
    if (!raw && !userId) {
      raw = localStorage.getItem(LEGACY_HISTORY_KEY);
    }
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CompletionRecord[]) : [];
  } catch {
    return [];
  }
}

/**
 * Saves completion history to localStorage scoped to the user.
 */
export function saveCompletionHistory(records: CompletionRecord[], userId?: string | null): void {
  if (!isBrowser()) return;
  try {
    const key = getHistoryKey(userId);
    localStorage.setItem(key, JSON.stringify(records));
  } catch (error) {
    console.error('Failed to save completion history to localStorage', error);
  }
}

/**
 * Clears workspace data for the specified user and wipes legacy sample keys.
 */
export function clearWorkspace(userId?: string | null): void {
  if (!isBrowser()) return;
  try {
    localStorage.removeItem(getWorkspaceKey(userId));
    localStorage.removeItem(getHistoryKey(userId));
    localStorage.removeItem(LEGACY_WORKSPACE_KEY);
    localStorage.removeItem(LEGACY_HISTORY_KEY);
  } catch {
    // Session fallback
  }
}

export function loadTheme(): 'light' | 'dark' {
  if (!isBrowser()) return 'light';
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === 'dark' || stored === 'light') return stored;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme: 'light' | 'dark'): void {
  if (!isBrowser()) return;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Session fallback
  }
}

export function loadAuthUser(): AuthUser | null {
  if (!isBrowser()) return null;
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveAuthUser(user: AuthUser | null): void {
  if (!isBrowser()) return;
  try {
    if (user) {
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(AUTH_USER_KEY);
    }
  } catch {
    // Session fallback
  }
}
