export const STATUSES = ['Backlog', 'In Progress', 'Review', 'Done'];
export const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
export const PROJECT_COLORS = ['#3b9a88', '#dd8d63', '#7889c4', '#bd7494', '#9a9b59', '#5992a5'];

export function createTask(values, now = new Date().toISOString()) {
  if (!values.title?.trim()) throw new Error('Give this task a title before saving.');
  if (!values.projectId) throw new Error('Choose a project for this task.');
  return {
    id: values.id || crypto.randomUUID(),
    title: values.title.trim(),
    description: values.description?.trim() || '',
    projectId: values.projectId,
    priority: PRIORITIES.includes(values.priority) ? values.priority : 'Medium',
    status: STATUSES.includes(values.status) ? values.status : 'Backlog',
    ...(values.dueDate ? { dueDate: values.dueDate } : {}),
    createdAt: values.createdAt || now,
    updatedAt: now,
    ...(values.status === 'Done' ? { completedAt: values.completedAt || now } : {}),
  };
}

export function changeTaskStatus(task, status, now = new Date().toISOString()) {
  if (!STATUSES.includes(status)) throw new Error('Choose a valid task status.');
  return { ...task, status, updatedAt: now, ...(status === 'Done' ? { completedAt: now } : { completedAt: undefined }) };
}

export function filterTasks(tasks, filters = {}) {
  const query = (filters.search || '').trim().toLowerCase();
  const selected = tasks.filter((task) => {
    const matchesSearch = !query || `${task.title} ${task.description}`.toLowerCase().includes(query);
    return matchesSearch && (!filters.status || task.status === filters.status)
      && (!filters.priority || task.priority === filters.priority)
      && (!filters.projectId || task.projectId === filters.projectId);
  });
  const sort = filters.sort || 'created';
  return selected.sort((a, b) => {
    if (sort === 'priority') return PRIORITIES.indexOf(b.priority) - PRIORITIES.indexOf(a.priority);
    if (sort === 'due') return (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
    if (sort === 'title') return a.title.localeCompare(b.title);
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function getDashboardStats(tasks, projects, now = new Date()) {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  return {
    all: tasks.length,
    done: tasks.filter((task) => task.status === 'Done').length,
    activeProjects: projects.filter((project) => tasks.some((task) => task.projectId === project.id && task.status !== 'Done')).length,
    overdue: tasks.filter((task) => task.status !== 'Done' && task.dueDate && new Date(`${task.dueDate}T00:00:00`) < today).length,
  };
}

export function makeSampleData() {
  const projects = [
    { id: 'proj-orbit', name: 'Orbit CLI', color: '#3b9a88', createdAt: '2025-02-01T10:00:00.000Z' },
    { id: 'proj-notes', name: 'Fieldnotes', color: '#dd8d63', createdAt: '2025-02-03T10:00:00.000Z' },
    { id: 'proj-site', name: 'Personal site', color: '#7889c4', createdAt: '2025-02-06T10:00:00.000Z' },
  ];
  const tasks = [
    { id: 'task-1', title: 'Tighten command output for long paths', description: 'Keep the useful part visible without wrapping the whole terminal.', projectId: 'proj-orbit', priority: 'High', status: 'In Progress', dueDate: '2026-02-18', createdAt: '2026-02-12T09:00:00.000Z', updatedAt: '2026-02-15T11:00:00.000Z' },
    { id: 'task-2', title: 'Add config validation hints', description: 'Point to the exact key when a config value is invalid.', projectId: 'proj-orbit', priority: 'Medium', status: 'Backlog', dueDate: '2026-02-24', createdAt: '2026-02-14T09:00:00.000Z', updatedAt: '2026-02-14T09:00:00.000Z' },
    { id: 'task-3', title: 'Review keyboard shortcuts', description: '', projectId: 'proj-notes', priority: 'Critical', status: 'Review', createdAt: '2026-02-10T09:00:00.000Z', updatedAt: '2026-02-16T10:00:00.000Z' },
    { id: 'task-4', title: 'Ship the reading state polish', description: 'Small details for the quiet moments between notes.', projectId: 'proj-notes', priority: 'Low', status: 'Done', createdAt: '2026-02-08T09:00:00.000Z', updatedAt: '2026-02-12T10:00:00.000Z', completedAt: '2026-02-12T10:00:00.000Z' },
    { id: 'task-5', title: 'Choose a type scale for case studies', description: '', projectId: 'proj-site', priority: 'Medium', status: 'Backlog', dueDate: '2026-02-20', createdAt: '2026-02-13T09:00:00.000Z', updatedAt: '2026-02-13T09:00:00.000Z' },
  ];
  return { projects, tasks };
}
