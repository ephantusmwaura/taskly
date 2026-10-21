import type { Project, Task } from '../types';
import { makeSampleData } from './tasks.js';

export type WorkspaceData = { tasks: Task[]; projects: Project[] };
const WORKSPACE_KEY = 'devflow.workspace.v1';
const THEME_KEY = 'devflow.theme';

export function loadWorkspace(): WorkspaceData {
  const raw = localStorage.getItem(WORKSPACE_KEY);
  if (!raw) return makeSampleData() as WorkspaceData;
  const parsed = JSON.parse(raw) as WorkspaceData;
  if (!Array.isArray(parsed.tasks) || !Array.isArray(parsed.projects)) throw new Error('Saved workspace is not valid.');
  return parsed;
}

export function saveWorkspace(workspace: WorkspaceData) {
  localStorage.setItem(WORKSPACE_KEY, JSON.stringify(workspace));
}

export function loadTheme(): 'light' | 'dark' {
  const stored = localStorage.getItem(THEME_KEY);
  return stored === 'dark' ? 'dark' : 'light';
}

export function saveTheme(theme: 'light' | 'dark') {
  localStorage.setItem(THEME_KEY, theme);
}
