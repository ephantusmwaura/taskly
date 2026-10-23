import type { Priority, Project, Task, TaskStatus, WorkspaceData } from './types';

export const STATUSES: TaskStatus[] = ['Backlog', 'In Progress', 'Review', 'Done'];
export const PRIORITIES: Priority[] = ['Low', 'Medium', 'High', 'Critical'];
export const PROJECT_COLORS = ['#3b9a88', '#dd8d63', '#7889c4', '#bd7494', '#9a9b59', '#5992a5'];

export function isValidDateOnly(value?: string | null): boolean {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function localDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isTaskOverdue(task: Task, now = new Date()): boolean {
  return task.status !== 'Done' && isValidDateOnly(task.dueDate) && (task.dueDate ?? '') < localDateKey(now);
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `item-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createTask(
  values: {
    id?: string;
    title?: string;
    description?: string;
    projectId?: string;
    priority?: Priority;
    status?: TaskStatus;
    dueDate?: string;
    createdAt?: string;
    completedAt?: string;
  },
  now = new Date().toISOString(),
): Task {
  const title = values.title?.trim() || '';
  const description = values.description?.trim() || '';

  if (!title) throw new Error('Give this task a title before saving.');
  if (title.length > 120) throw new Error('Keep task titles to 120 characters or fewer.');
  if (description.length > 500) throw new Error('Keep task descriptions to 500 characters or fewer.');
  if (!values.projectId) throw new Error('Choose a project for this task.');

  const priority = values.priority || 'Medium';
  const status = values.status || 'Backlog';

  if (!PRIORITIES.includes(priority)) throw new Error('Choose a valid task priority.');
  if (!STATUSES.includes(status)) throw new Error('Choose a valid task status.');

  const dueDate = values.dueDate?.trim() || '';
  if (dueDate && !isValidDateOnly(dueDate)) throw new Error('Choose a real due date.');

  return {
    id: values.id || generateId(),
    title,
    description,
    projectId: values.projectId,
    priority,
    status,
    ...(dueDate ? { dueDate } : {}),
    createdAt: values.createdAt || now,
    updatedAt: now,
    ...(status === 'Done' ? { completedAt: values.completedAt || now } : {}),
  };
}

export function changeTaskStatus(
  task: Task,
  status: TaskStatus,
  now = new Date().toISOString(),
): Task {
  if (!STATUSES.includes(status)) throw new Error('Choose a valid task status.');
  return {
    ...task,
    status,
    updatedAt: now,
    ...(status === 'Done'
      ? { completedAt: task.status === 'Done' ? task.completedAt || now : now }
      : { completedAt: undefined }),
  };
}

export type TaskFilters = {
  search?: string;
  status?: string;
  priority?: string;
  projectId?: string;
  sort?: string;
};

export function filterTasks(tasks: Task[], filters: TaskFilters = {}): Task[] {
  const query = (filters.search || '').trim().toLowerCase();
  const selected = tasks.filter((task) => {
    const matchesSearch =
      !query || `${task.title} ${task.description}`.toLowerCase().includes(query);
    return (
      matchesSearch &&
      (!filters.status || task.status === filters.status) &&
      (!filters.priority || task.priority === filters.priority) &&
      (!filters.projectId || task.projectId === filters.projectId)
    );
  });

  const sort = filters.sort || 'created';
  return selected.sort((a, b) => {
    if (sort === 'priority') {
      return PRIORITIES.indexOf(b.priority) - PRIORITIES.indexOf(a.priority);
    }
    if (sort === 'due') {
      return (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
    }
    if (sort === 'title') {
      return a.title.localeCompare(b.title);
    }
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export type DashboardStats = {
  all: number;
  done: number;
  activeProjects: number;
  overdue: number;
};

export function getDashboardStats(
  tasks: Task[],
  projects: Project[],
  now = new Date(),
): DashboardStats {
  return {
    all: tasks.length,
    done: tasks.filter((task) => task.status === 'Done').length,
    activeProjects: projects.filter((project) =>
      tasks.some((task) => task.projectId === project.id && task.status !== 'Done'),
    ).length,
    overdue: tasks.filter((task) => isTaskOverdue(task, now)).length,
  };
}

export function makeSampleData(): WorkspaceData {
  const projects: Project[] = [
    { id: 'proj-orbit', name: 'Orbit CLI', color: '#3b9a88', createdAt: '2026-02-01T10:00:00.000Z' },
    { id: 'proj-notes', name: 'Fieldnotes', color: '#dd8d63', createdAt: '2026-02-03T10:00:00.000Z' },
    { id: 'proj-site', name: 'Personal site', color: '#7889c4', createdAt: '2026-02-06T10:00:00.000Z' },
  ];

  const tasks: Task[] = [
    {
      id: 'task-1',
      title: 'Tighten command output for long paths',
      description: 'Keep the useful part visible without wrapping the whole terminal.',
      projectId: 'proj-orbit',
      priority: 'High',
      status: 'In Progress',
      dueDate: '2026-11-18',
      createdAt: '2026-10-12T09:00:00.000Z',
      updatedAt: '2026-10-15T11:00:00.000Z',
    },
    {
      id: 'task-2',
      title: 'Add config validation hints',
      description: 'Point to the exact key when a config value is invalid.',
      projectId: 'proj-orbit',
      priority: 'Medium',
      status: 'Backlog',
      dueDate: '2026-11-24',
      createdAt: '2026-10-14T09:00:00.000Z',
      updatedAt: '2026-10-14T09:00:00.000Z',
    },
    {
      id: 'task-3',
      title: 'Review keyboard shortcuts',
      description: '',
      projectId: 'proj-notes',
      priority: 'Critical',
      status: 'Review',
      createdAt: '2026-10-10T09:00:00.000Z',
      updatedAt: '2026-10-16T10:00:00.000Z',
    },
    {
      id: 'task-4',
      title: 'Ship the reading state polish',
      description: 'Small details for the quiet moments between notes.',
      projectId: 'proj-notes',
      priority: 'Low',
      status: 'Done',
      createdAt: '2026-10-08T09:00:00.000Z',
      updatedAt: '2026-10-12T10:00:00.000Z',
      completedAt: '2026-10-12T10:00:00.000Z',
    },
    {
      id: 'task-5',
      title: 'Choose a type scale for case studies',
      description: '',
      projectId: 'proj-site',
      priority: 'Medium',
      status: 'Backlog',
      dueDate: '2026-11-20',
      createdAt: '2026-10-13T09:00:00.000Z',
      updatedAt: '2026-10-13T09:00:00.000Z',
    },
  ];

  return { projects, tasks };
}
