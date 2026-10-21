import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { Archive, ArrowDownUp, CheckCircle2, CircleAlert, CircleDot, ClipboardList, Code2, FolderPlus, ListFilter, Moon, Plus, Search, Sun, Trash2, X } from 'lucide-react';
import { MetricCard } from './components/dashboard/MetricCard';
import { TaskRow } from './components/tasks/TaskRow';
import { changeTaskStatus, createTask, filterTasks, getDashboardStats, makeSampleData, PRIORITIES, PROJECT_COLORS, STATUSES } from './lib/tasks.js';
import { loadTheme, loadWorkspace, saveTheme, saveWorkspace } from './lib/storage';
import type { Task, Project, Priority, TaskStatus } from './types';

const queryClient = new QueryClient();
const STATUS_CLASS: Record<string, string> = {
  'Backlog': 'status-backlog', 'In Progress': 'status-progress', 'Review': 'status-review', 'Done': 'status-done',
};
const PRIORITY_CLASS: Record<string, string> = {
  Low: 'priority-low', Medium: 'priority-medium', High: 'priority-high', Critical: 'priority-critical',
};

type Workspace = { tasks: Task[]; projects: Project[] };
type ModalKind = 'task' | 'project' | null;

function newId() {
  return globalThis.crypto?.randomUUID?.() || `item-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function Dashboard() {
  const [workspace, setWorkspace] = useState<Workspace>(() => ({ tasks: [], projects: [] }));
  const [loading, setLoading] = useState(true);
  const [persistenceError, setPersistenceError] = useState('');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [modal, setModal] = useState<ModalKind>(null);
  const [editing, setEditing] = useState<Task | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [sort, setSort] = useState('created');
  const [formError, setFormError] = useState('');
  const [projectError, setProjectError] = useState('');
  const [projectReturnToTask, setProjectReturnToTask] = useState(false);
  const [projectDraft, setProjectDraft] = useState({ name: '', color: PROJECT_COLORS[0] });
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let savedTheme: 'light' | 'dark' = 'light';
    try {
      savedTheme = loadTheme();
      setWorkspace(loadWorkspace());
    } catch {
      setPersistenceError('We could not read your saved workspace. Reset the sample data or remove local site data to continue.');
      setWorkspace(makeSampleData() as Workspace);
    }
    setTheme(savedTheme);
    setLoading(false);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try { saveTheme(theme); } catch { /* Theme still works for this session. */ }
  }, [theme]);

  useEffect(() => {
    if (loading) return;
    try {
      saveWorkspace(workspace);
    } catch {
      setPersistenceError('Changes are visible, but could not be saved on this device. Check browser storage availability.');
    }
  }, [workspace, loading]);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const typing = target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
      if (event.key === '/' && !typing && !modal) {
        event.preventDefault();
        searchRef.current?.focus();
      } else if (event.key.toLowerCase() === 'n' && !typing && !modal) {
        event.preventDefault();
        openTask();
      } else if (event.key === 'Escape' && modal) {
        setModal(null);
      }
    }
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [modal]);

  const stats = useMemo(() => getDashboardStats(workspace.tasks, workspace.projects), [workspace]);
  const visibleTasks = useMemo(() => filterTasks(workspace.tasks, {
    search, status: statusFilter, priority: priorityFilter, projectId: projectFilter, sort,
  }), [workspace.tasks, search, statusFilter, priorityFilter, projectFilter, sort]);
  const grouped = useMemo(() => workspace.projects.map((project) => ({
    project,
    tasks: visibleTasks.filter((task) => task.projectId === project.id),
    total: workspace.tasks.filter((task) => task.projectId === project.id).length,
  })), [workspace.projects, workspace.tasks, visibleTasks]);
  const activeFilters = Boolean(search || statusFilter || priorityFilter || projectFilter);

  function openTask(task?: Task) {
    setEditing(task || null);
    setFormError('');
    setModal('task');
  }

  function openProject(returnToTask = false) {
    setProjectError('');
    setProjectReturnToTask(returnToTask);
    setModal('project');
  }

  function saveTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      const values = {
        title: String(data.get('title') || ''),
        description: String(data.get('description') || ''),
        projectId: String(data.get('projectId') || ''),
        priority: String(data.get('priority') || 'Medium') as Priority,
        status: String(data.get('status') || 'Backlog') as TaskStatus,
        dueDate: String(data.get('dueDate') || ''),
        ...(editing ? { id: editing.id, createdAt: editing.createdAt } : {}),
      };
      const task = createTask(values, new Date().toISOString()) as Task;
      setWorkspace((current) => ({
        ...current,
        tasks: editing ? current.tasks.map((entry) => entry.id === editing.id ? task : entry) : [task, ...current.tasks],
      }));
      setModal(null);
      setEditing(null);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Could not save this task.');
    }
  }

  function saveProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = projectDraft.name.trim();
    if (!name) { setProjectError('Project name is required.'); return; }
    if (name.length > 48) { setProjectError('Keep project names to 48 characters or fewer.'); return; }
    if (workspace.projects.some((project) => project.name.toLowerCase() === name.toLowerCase())) {
      setProjectError('A project with that name already exists.'); return;
    }
    const project: Project = { id: newId(), name, color: projectDraft.color, createdAt: new Date().toISOString() };
    setWorkspace((current) => ({ ...current, projects: [...current.projects, project] }));
    if (projectReturnToTask) setProjectFilter(project.id);
    setProjectDraft({ name: '', color: PROJECT_COLORS[(workspace.projects.length + 1) % PROJECT_COLORS.length] });
    setProjectError('');
    setModal(projectReturnToTask ? 'task' : null);
  }

  function updateStatus(task: Task, status: TaskStatus) {
    setWorkspace((current) => ({ ...current, tasks: current.tasks.map((entry) => entry.id === task.id ? changeTaskStatus(entry, status) as Task : entry) }));
  }

  function removeTask(task: Task) {
    if (!window.confirm(`Delete “${task.title}”? This cannot be undone.`)) return;
    setWorkspace((current) => ({ ...current, tasks: current.tasks.filter((entry) => entry.id !== task.id) }));
  }

  function resetSamples() {
    if (!window.confirm('Replace your current workspace with the starter sample tasks?')) return;
    setWorkspace(makeSampleData() as Workspace);
    setSearch(''); setStatusFilter(''); setPriorityFilter(''); setProjectFilter('');
  }

  function removeAll() {
    if (!window.confirm('Remove all projects and tasks from this device? This cannot be undone.')) return;
    setWorkspace({ tasks: [], projects: [] });
    setSearch(''); setStatusFilter(''); setPriorityFilter(''); setProjectFilter('');
  }

  function clearFilters() {
    setSearch(''); setStatusFilter(''); setPriorityFilter(''); setProjectFilter('');
  }

  const projectInForm = editing?.projectId || projectFilter || workspace.projects[0]?.id || '';

  if (loading) return <main className="loading-view" data-testid="loading-dashboard"><div className="skeleton skeleton-heading" /><div className="skeleton skeleton-stats" /><div className="skeleton skeleton-list" /></main>;

  return (
    <main className="app-shell">
      <div className="workspace">
        <aside className="sidebar">
          <div className="brand"><span className="brand-mark"><Code2 size={18} strokeWidth={2.3} /></span><span>devflow</span><span className="brand-dot" /></div>
          <div className="nav-caption">WORKSPACE</div>
          <button className={`nav-item ${!projectFilter ? 'nav-selected' : ''}`} onClick={() => setProjectFilter('')} data-testid="button-view-all">
            <ClipboardList size={17} /><span>All tasks</span><span className="nav-count">{workspace.tasks.length}</span>
          </button>
          <div className="project-heading"><span className="nav-caption">PROJECTS</span><button aria-label="Add project" className="icon-button small" onClick={() => openProject()} data-testid="button-add-project"><Plus size={15} /></button></div>
          <div className="project-nav">
            {workspace.projects.map((project) => (
              <button key={project.id} onClick={() => setProjectFilter(project.id === projectFilter ? '' : project.id)} className={`project-nav-item ${projectFilter === project.id ? 'nav-selected' : ''}`} data-testid={`project-filter-${project.id}`}>
                <span className="project-swatch" style={{ backgroundColor: project.color }} /><span className="truncate">{project.name}</span>
                <span className="nav-count">{workspace.tasks.filter((task) => task.projectId === project.id && task.status !== 'Done').length}</span>
              </button>
            ))}
            {!workspace.projects.length && <p className="sidebar-empty">Your project list is ready for a first idea.</p>}
          </div>
          <div className="sidebar-bottom">
            <div className="local-note"><span className="local-dot" /><span>Saved on this device</span></div>
            <div className="sidebar-actions">
              <button className="sidebar-action" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} data-testid="button-theme-toggle">{theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}<span>{theme === 'light' ? 'Dark appearance' : 'Light appearance'}</span></button>
              <button className="sidebar-action" onClick={resetSamples} data-testid="button-reset-samples"><Archive size={15} /><span>Restore sample data</span></button>
              <button className="sidebar-action danger-action" onClick={removeAll} data-testid="button-remove-all"><Trash2 size={15} /><span>Remove all data</span></button>
            </div>
            <div className="version-label">DEVFLOW · PERSONAL SPACE</div>
          </div>
        </aside>

        <section className="main-column">
          <header className="topbar">
            <div className="breadcrumb"><span>Workspace</span><span className="crumb-slash">/</span><strong>{projectFilter ? workspace.projects.find((p) => p.id === projectFilter)?.name || 'Project' : 'Overview'}</strong></div>
            <div className="top-actions"><span className="save-status"><span className={`save-dot ${persistenceError ? 'save-dot-error' : ''}`} />{persistenceError ? 'Not saved' : 'All changes saved'}</span><button className="avatar" title="Personal workspace" aria-label="Personal workspace">D</button></div>
          </header>

          <div className="content">
            {persistenceError && <div className="alert-banner" role="alert" data-testid="status-persistence-error"><CircleAlert size={17} /><span>{persistenceError}</span><button aria-label="Dismiss storage warning" onClick={() => setPersistenceError('')} data-testid="button-dismiss-storage-warning"><X size={16} /></button></div>}
            <section className="welcome fade-in">
              <div><div className="eyebrow"><span className="eyebrow-line" />YOUR WORK, IN GOOD ORDER</div><h1>A little more <em>flow.</em></h1><p className="welcome-copy">Make space for the work that matters today.</p></div>
              <button className="primary-button new-task-button" onClick={() => openTask()} data-testid="button-new-task"><Plus size={17} /><span>New task</span><kbd>N</kbd></button>
            </section>

            <section className="stats-grid fade-in" aria-label="Workspace totals">
              <MetricCard label="ALL TASKS" value={stats.all} unit="items" footnote="Across your workspace" icon={ClipboardList} testId="stat-all-tasks" />
              <MetricCard label="COMPLETED" value={stats.done} unit="done" footnote="Good work, moving forward" icon={CheckCircle2} testId="stat-done-tasks" />
              <MetricCard label="ACTIVE PROJECTS" value={stats.activeProjects} unit="active" footnote="With work still in motion" icon={CircleDot} testId="stat-active-projects" />
              <MetricCard label="NEEDS ATTENTION" value={stats.overdue} unit="overdue" footnote={stats.overdue ? 'Past their due date' : 'Nothing past due'} icon={CircleAlert} testId="stat-overdue-tasks" attention />
            </section>

            <section className="task-section fade-in">
              <div className="section-title-row"><div><div className="eyebrow section-eyebrow">THE WORKBENCH</div><h2>{projectFilter ? 'Project tasks' : 'Your tasks'} <span className="task-total">{visibleTasks.length}</span></h2></div><button className="text-button" onClick={() => openProject()} data-testid="button-create-project-inline"><FolderPlus size={16} /><span>New project</span></button></div>
              <div className="filters-bar">
                <label className="search-field"><Search size={16} /><input ref={searchRef} aria-label="Search tasks" placeholder="Find a task..." value={search} onChange={(event) => setSearch(event.target.value)} data-testid="input-search" />{search && <button onClick={() => setSearch('')} aria-label="Clear search" data-testid="button-clear-search"><X size={14} /></button>}<kbd>/</kbd></label>
                <div className="filter-controls"><span className="filter-icon"><ListFilter size={15} /></span>
                  <select aria-label="Filter by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} data-testid="filter-status"><option value="">Any status</option>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select>
                  <select aria-label="Filter by priority" value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)} data-testid="filter-priority"><option value="">Any priority</option>{PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}</select>
                  <select aria-label="Filter by project" value={projectFilter} onChange={(event) => setProjectFilter(event.target.value)} data-testid="filter-project"><option value="">All projects</option>{workspace.projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select>
                  <select aria-label="Sort tasks" value={sort} onChange={(event) => setSort(event.target.value)} data-testid="select-sort"><option value="created">Recently added</option><option value="due">Due date</option><option value="priority">Priority</option><option value="title">Title</option></select>
                  <span className="sort-icon"><ArrowDownUp size={14} /></span>
                </div>
              </div>

              {!workspace.projects.length ? (
                <div className="empty-state"><div className="empty-ornament"><FolderPlus size={24} /></div><p className="empty-kicker">A fresh start</p><h3>Give your work a home.</h3><p>Create a project, then add the tasks you want to move forward.</p><button className="primary-button" onClick={() => openProject()} data-testid="button-empty-create-project"><Plus size={16} />Create a project</button></div>
              ) : visibleTasks.length === 0 ? (
                <div className="empty-state compact-empty"><div className="empty-ornament"><Search size={22} /></div><h3>{activeFilters ? 'Nothing matches just now.' : 'A clear stretch of runway.'}</h3><p>{activeFilters ? 'Try adjusting your search or filters.' : 'Add a task whenever something needs your attention.'}</p>{activeFilters ? <button className="text-button" onClick={clearFilters} data-testid="button-clear-filters">Clear filters</button> : <button className="primary-button" onClick={() => openTask()} data-testid="button-empty-new-task"><Plus size={16} />Add your first task</button>}</div>
              ) : (
                <div className="project-groups">
                  {grouped.filter(({ project, tasks }) => (projectFilter ? project.id === projectFilter : true) && (tasks.length > 0 || (!activeFilters && grouped.length === 1))).map(({ project, tasks, total }) => (
                    <section className="project-group" key={project.id} data-testid={`group-project-${project.id}`}>
                      <div className="group-heading"><span className="project-swatch large-swatch" style={{ backgroundColor: project.color }} /><h3>{project.name}</h3><span className="group-count">{tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}{activeFilters && total !== tasks.length ? ` of ${total}` : ''}</span><button className="icon-button group-add" aria-label={`Add task to ${project.name}`} onClick={() => { setProjectFilter(project.id); openTask(); }} data-testid={`button-add-task-${project.id}`}><Plus size={16} /></button></div>
                      <div className="task-list">
                        {tasks.map((task) => {
                          const overdue = Boolean(task.dueDate && task.status !== 'Done' && new Date(`${task.dueDate}T00:00:00`) < new Date(new Date().setHours(0, 0, 0, 0)));
                          return <TaskRow
                            key={task.id}
                            task={task}
                            overdue={overdue}
                            statusClass={STATUS_CLASS[task.status]}
                            priorityClass={PRIORITY_CLASS[task.priority]}
                            onComplete={() => updateStatus(task, task.status === 'Done' ? 'Backlog' : 'Done')}
                            onEdit={() => openTask(task)}
                            onStatusChange={(status) => updateStatus(task, status)}
                            onDelete={() => removeTask(task)}
                          />;
                        })}
                        {!tasks.length && !activeFilters && <div className="group-empty">Nothing in this project yet. <button onClick={() => { setProjectFilter(project.id); openTask(); }} data-testid={`button-add-task-empty-${project.id}`}>Add a task</button></div>}
                      </div>
                    </section>
                  ))}
                </div>
              )}
              <footer className="content-footer"><span><span className="footer-mark" />A quiet place to get things done.</span><span>{workspace.tasks.length} tasks · {workspace.projects.length} projects</span></footer>
            </section>
          </div>
        </section>
      </div>

      {modal === 'task' && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}>
        <section className="dialog" role="dialog" aria-modal="true" aria-labelledby="task-dialog-title" data-testid="dialog-task">
          <div className="dialog-heading"><div><span className="dialog-kicker">{editing ? 'REFINE THE DETAILS' : 'MAKE A LITTLE SPACE'}</span><h2 id="task-dialog-title">{editing ? 'Edit task' : 'A new task'}</h2></div><button className="icon-button" onClick={() => setModal(null)} aria-label="Close dialog" data-testid="button-close-task-dialog"><X size={18} /></button></div>
          {!workspace.projects.length ? <div className="inline-empty"><p>First, create a project for this task.</p><button className="text-button" onClick={() => openProject(true)} data-testid="button-inline-create-project"><Plus size={15} />Create project</button></div> : <form onSubmit={saveTask} className="dialog-form">
            <label className="field-label">Task title<input name="title" required maxLength={120} autoFocus defaultValue={editing?.title || ''} placeholder="What needs doing?" data-testid="input-task-title" /></label>
            <label className="field-label">A little context <span className="optional-label">OPTIONAL</span><textarea name="description" rows={3} maxLength={500} defaultValue={editing?.description || ''} placeholder="Add a note to your future self..." data-testid="input-task-description" /></label>
            <div className="form-two-col"><label className="field-label">Project<select name="projectId" required defaultValue={projectInForm} data-testid="input-task-project">{workspace.projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label><label className="field-label">Priority<select name="priority" defaultValue={editing?.priority || 'Medium'} data-testid="input-task-priority">{PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}</select></label></div>
            <div className="form-two-col"><label className="field-label">Status<select name="status" defaultValue={editing?.status || 'Backlog'} data-testid="input-task-status">{STATUSES.map((status) => <option key={status}>{status}</option>)}</select></label><label className="field-label">Due date <span className="optional-label">OPTIONAL</span><input type="date" name="dueDate" defaultValue={editing?.dueDate || ''} data-testid="input-task-due-date" /></label></div>
            {formError && <p className="form-error" role="alert" data-testid="status-task-validation">{formError}</p>}
            <div className="dialog-footer"><button type="button" className="text-button" onClick={() => openProject(true)} data-testid="button-task-add-project"><FolderPlus size={15} />New project</button><div><button type="button" className="secondary-button" onClick={() => setModal(null)} data-testid="button-cancel-task">Cancel</button><button type="submit" className="primary-button" data-testid="button-save-task">{editing ? 'Save changes' : 'Add task'}</button></div></div>
          </form>}
        </section>
      </div>}

      {modal === 'project' && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}>
        <section className="dialog project-dialog" role="dialog" aria-modal="true" aria-labelledby="project-dialog-title" data-testid="dialog-project">
          <div className="dialog-heading"><div><span className="dialog-kicker">A NEW PLACE TO FOCUS</span><h2 id="project-dialog-title">Create project</h2></div><button className="icon-button" onClick={() => setModal(null)} aria-label="Close dialog" data-testid="button-close-project-dialog"><X size={18} /></button></div>
          <form onSubmit={saveProject} className="dialog-form">
            <label className="field-label">Project name<input value={projectDraft.name} onChange={(event) => { setProjectDraft((current) => ({ ...current, name: event.target.value })); setProjectError(''); }} maxLength={48} autoFocus placeholder="A name that feels right" data-testid="input-project-name" /></label>
            <fieldset className="color-field"><legend className="field-label">Choose a color</legend><div className="color-options">{PROJECT_COLORS.map((color) => <button type="button" aria-label={`Choose project color ${color}`} aria-pressed={projectDraft.color === color} className={`color-option ${projectDraft.color === color ? 'color-picked' : ''}`} style={{ backgroundColor: color }} onClick={() => setProjectDraft((current) => ({ ...current, color }))} key={color} data-testid={`button-project-color-${color.slice(1)}`} />)}</div></fieldset>
            {projectError && <p className="form-error" role="alert" data-testid="status-project-validation">{projectError}</p>}
            <div className="dialog-footer"><span className="subtle-hint">Your project stays on this device.</span><div><button type="button" className="secondary-button" onClick={() => setModal(null)} data-testid="button-cancel-project">Cancel</button><button type="submit" className="primary-button" data-testid="button-save-project">Create project</button></div></div>
          </form>
        </section>
      </div>}
    </main>
  );
}

function Router() {
  return <ErrorBoundary resetKey={useLocation()[0]}><Switch><Route path="/" component={Dashboard} /><Route component={NotFound} /></Switch></ErrorBoundary>;
}

function App() {
  return <QueryClientProvider client={queryClient}><TooltipProvider><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><Router /></WouterRouter><Toaster /></TooltipProvider></QueryClientProvider>;
}

export default App;
