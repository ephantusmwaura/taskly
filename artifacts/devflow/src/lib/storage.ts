import type { Project, Task } from '../types';

export type WorkspaceData = { tasks: Task[]; projects: Project[] };
const WORKSPACE_KEY = 'devflow.workspace.v1';
const THEME_KEY = 'devflow.theme';

export function loadLegacyWorkspace(): WorkspaceData | null {
  const raw = localStorage.getItem(WORKSPACE_KEY);
  if (!raw) return null;
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || !('tasks' in parsed) || !('projects' in parsed)
    || !Array.isArray(parsed.tasks) || !Array.isArray(parsed.projects)) {
    throw new Error('The saved browser workspace is not valid JSON data.');
  }
  const projects = parsed.projects as Project[];
  const tasks = parsed.tasks as Task[];
  if (projects.some((project) => !project || typeof project.id !== 'string' || typeof project.name !== 'string'
    || typeof project.color !== 'string' || typeof project.createdAt !== 'string')
    || tasks.some((task) => !task || typeof task.id !== 'string' || typeof task.title !== 'string'
      || typeof task.projectId !== 'string' || typeof task.createdAt !== 'string'
      || typeof task.updatedAt !== 'string')) {
    throw new Error('The saved browser workspace has incomplete project or task records.');
  }
  const normalizedTasks = tasks.map((task) => ({
    ...task,
    description: typeof task.description === 'string' ? task.description : '',
    dueDate: typeof task.dueDate === 'string' && task.dueDate ? task.dueDate : undefined,
    completedAt: typeof task.completedAt === 'string' && task.completedAt ? task.completedAt : undefined,
  }));
  const normalizedProjects = projects.map((project) => ({ ...project }));
  if (normalizedTasks.some((task) => !['Low', 'Medium', 'High', 'Critical'].includes(task.priority)
    || !['Backlog', 'In Progress', 'Review', 'Done'].includes(task.status))) {
    throw new Error('The saved browser workspace has an unknown task priority or status.');
  }
  return { projects: normalizedProjects, tasks: normalizedTasks };
}

export function clearLegacyWorkspace() {
  localStorage.removeItem(WORKSPACE_KEY);
}

export function loadTheme(): 'light' | 'dark' {
  const stored = localStorage.getItem(THEME_KEY);
  return stored === 'dark' ? 'dark' : 'light';
}

export function saveTheme(theme: 'light' | 'dark') {
  localStorage.setItem(THEME_KEY, theme);
}
