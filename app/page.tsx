'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownUp,
  CheckCircle2,
  CircleAlert,
  CircleDot,
  ClipboardList,
  Download,
  FolderPlus,
  ListFilter,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  STATUSES,
  PRIORITIES,
  changeTaskStatus,
  createTask,
  filterTasks,
  generateId,
  getDashboardStats,
  isTaskOverdue,
  localDateKey,
} from '@/lib/tasks';
import {
  clearWorkspace,
  loadAuthUser,
  loadCompletionHistory,
  loadTheme,
  loadWorkspace,
  saveAuthUser,
  saveCompletionHistory,
  saveTheme,
  saveWorkspace,
} from '@/lib/storage';
import type {
  AuthUser,
  CompletionRecord,
  Priority,
  Project,
  Task,
  TaskStatus,
  WorkspaceData,
} from '@/lib/types';
import { MetricCard } from '@/components/dashboard/MetricCard';
import { DailyProgress } from '@/components/progress/DailyProgress';
import { TaskRow } from '@/components/tasks/TaskRow';
import { TaskModal } from '@/components/modals/TaskModal';
import { ProjectModal } from '@/components/modals/ProjectModal';
import { ConfirmModal } from '@/components/modals/ConfirmModal';
import { ToastContainer, type ToastData } from '@/components/modals/ToastNotification';
import { Sidebar } from '@/components/layout/Sidebar';
import { SignInScreen } from '@/components/auth/SignInScreen';
import { ProfileModal } from '@/components/modals/ProfileModal';

const STATUS_CLASS: Record<string, string> = {
  Backlog: 'status-backlog',
  'In Progress': 'status-progress',
  Review: 'status-review',
  Done: 'status-done',
};

const PRIORITY_CLASS: Record<string, string> = {
  Low: 'priority-low',
  Medium: 'priority-medium',
  High: 'priority-high',
  Critical: 'priority-critical',
};

type ConfirmState = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  variant: 'danger' | 'warning' | 'info' | 'download';
  onConfirm: () => void;
} | { open: false };

export default function TasklyHome() {
  const [mounted, setMounted] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceData>({ tasks: [], projects: [] });
  const [completionHistory, setCompletionHistory] = useState<CompletionRecord[]>([]);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  const [modal, setModal] = useState<'task' | 'project' | null>(null);
  const [view, setView] = useState<'tasks' | 'progress'>('tasks');
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [projectReturnToTask, setProjectReturnToTask] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [sort, setSort] = useState('created');

  // Custom confirm modal state
  const [confirm, setConfirm] = useState<ConfirmState>({ open: false });

  // Custom profile modal state
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  // Toast notifications
  const [toasts, setToasts] = useState<ToastData[]>([]);

  const searchRef = useRef<HTMLInputElement>(null);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message: string, type: ToastData['type'] = 'success') => {
    const id = generateId();
    setToasts((prev) => [...prev, { id, message, type }]);
  }, []);

  const openConfirm = useCallback((
    title: string,
    message: string,
    confirmLabel: string,
    variant: 'danger' | 'warning' | 'info' | 'download',
    onConfirm: () => void,
  ) => {
    setConfirm({ open: true, title, message, confirmLabel, variant, onConfirm });
  }, []);

  const closeConfirm = useCallback(() => setConfirm({ open: false }), []);

  // Initialize from localStorage
  useEffect(() => {
    const savedTheme = loadTheme();
    setTheme(savedTheme);
    document.documentElement.classList.toggle('dark', savedTheme === 'dark');

    const user = loadAuthUser();
    setAuthUser(user);

    // Sync with server session if returning from Replit or Google OAuth
    fetch('/api/auth/user')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) {
          setAuthUser(data.user);
          saveAuthUser(data.user);
          const userWorkspace = loadWorkspace(data.user.id);
          setWorkspace(userWorkspace);
          const userHistory = loadCompletionHistory(data.user.id);
          setCompletionHistory(userHistory);
        }
      })
      .catch(() => {});

    // Check for auth errors or redirects in URL
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const authError = urlParams.get('auth_error');
      if (authError) {
        showToast(`Sign-in notice: ${authError.replace(/_/g, ' ')}`, 'warning');
        window.history.replaceState({}, '', window.location.pathname);
      }
    }

    const savedWorkspace = loadWorkspace(user?.id);
    setWorkspace(savedWorkspace);

    const savedHistory = loadCompletionHistory(user?.id);
    setCompletionHistory(savedHistory);

    setMounted(true);
  }, []);

  // Sync workspace to localStorage
  useEffect(() => {
    if (!mounted) return;
    saveWorkspace(workspace, authUser?.id);
  }, [workspace, mounted, authUser?.id]);

  // Sync completion history to localStorage
  useEffect(() => {
    if (!mounted) return;
    saveCompletionHistory(completionHistory, authUser?.id);
  }, [completionHistory, mounted, authUser?.id]);

  // Sync theme
  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    document.documentElement.classList.toggle('dark', next === 'dark');
    saveTheme(next);
  };

  // Keyboard shortcuts
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (!event.key) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const target = event.target as HTMLElement | null;
      const isTyping =
        target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
      if (isTyping) return;

      if (!authUser) return;

      if (event.key === '/' && !modal) {
        event.preventDefault();
        searchRef.current?.focus();
      } else if (event.key.toLowerCase() === 'n' && !modal) {
        event.preventDefault();
        openTaskModal();
      } else if (event.key === 'Escape' && modal) {
        setModal(null);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modal, authUser]);

  // Statistics & Filtering
  const stats = useMemo(
    () => getDashboardStats(workspace.tasks, workspace.projects),
    [workspace],
  );

  const completedTodayCount = useMemo(() => {
    const today = localDateKey();
    return completionHistory.filter(
      (item) => localDateKey(new Date(item.completedAt)) === today,
    ).length;
  }, [completionHistory]);

  const visibleTasks = useMemo(
    () =>
      filterTasks(workspace.tasks, {
        search,
        status: statusFilter,
        priority: priorityFilter,
        projectId: projectFilter,
        sort,
      }),
    [workspace.tasks, search, statusFilter, priorityFilter, projectFilter, sort],
  );

  const grouped = useMemo(
    () =>
      workspace.projects.map((project) => ({
        project,
        tasks: visibleTasks.filter((task) => task.projectId === project.id),
        total: workspace.tasks.filter((task) => task.projectId === project.id).length,
      })),
    [workspace.projects, workspace.tasks, visibleTasks],
  );

  const activeFilters = Boolean(search || statusFilter || priorityFilter || projectFilter);

  // Task actions
  function openTaskModal(task?: Task) {
    if (!workspace.projects.length && !task) {
      showToast('Create your first project to start organizing tasks.', 'info');
      openProjectModal(false);
      return;
    }
    setView('tasks');
    setEditingTask(task || null);
    setModal('task');
  }

  function openProjectModal(returnToTask = false) {
    setView('tasks');
    setProjectReturnToTask(returnToTask);
    setModal('project');
  }

  function handleSaveTask(values: {
    id?: string;
    title: string;
    description: string;
    projectId: string;
    priority: Priority;
    status: TaskStatus;
    dueDate?: string;
    createdAt?: string;
    completedAt?: string;
  }) {
    const task = createTask(values);
    setWorkspace((current) => ({
      ...current,
      tasks: editingTask
        ? current.tasks.map((t) => (t.id === editingTask.id ? task : t))
        : [task, ...current.tasks],
    }));

    if (task.status === 'Done' && (!editingTask || editingTask.status !== 'Done')) {
      recordCompletion(task);
    }
  }

  function handleSaveProject(name: string, color: string) {
    const newProject: Project = {
      id: generateId(),
      name,
      color,
      createdAt: new Date().toISOString(),
    };
    setWorkspace((current) => ({
      ...current,
      projects: [...current.projects, newProject],
    }));
    if (projectReturnToTask) {
      setProjectFilter(newProject.id);
      setModal('task');
    }
  }

  function recordCompletion(task: Task) {
    const project = workspace.projects.find((p) => p.id === task.projectId);
    const record: CompletionRecord = {
      id: generateId(),
      taskId: task.id,
      title: task.title,
      projectName: project ? project.name : '',
      priority: task.priority,
      completedAt: new Date().toISOString(),
    };
    setCompletionHistory((current) => [record, ...current]);
  }

  function handleStatusChange(task: Task, newStatus: TaskStatus) {
    const updated = changeTaskStatus(task, newStatus);
    setWorkspace((current) => ({
      ...current,
      tasks: current.tasks.map((t) => (t.id === task.id ? updated : t)),
    }));

    if (newStatus === 'Done' && task.status !== 'Done') {
      recordCompletion(updated);
    }
  }

  function handleDeleteTask(task: Task) {
    openConfirm(
      'Delete task',
      `Delete "${task.title}"? This cannot be undone.`,
      'Delete',
      'danger',
      () => {
        setWorkspace((current) => ({
          ...current,
          tasks: current.tasks.filter((t) => t.id !== task.id),
        }));
        closeConfirm();
        showToast('Task deleted.', 'warning');
      },
    );
  }

  function handleClearAll() {
    openConfirm(
      'Remove all data',
      'Remove all projects, tasks, and history? This cannot be undone.',
      'Remove everything',
      'danger',
      () => {
        clearWorkspace(authUser?.id);
        setWorkspace({ tasks: [], projects: [] });
        setCompletionHistory([]);
        setSearch('');
        setStatusFilter('');
        setPriorityFilter('');
        setProjectFilter('');
        closeConfirm();
        showToast('All data removed.', 'warning');
      },
    );
  }

  function handleSignOut() {
    openConfirm(
      'Sign out',
      'You will be returned to the sign-in screen. Your data stays saved locally.',
      'Sign out',
      'warning',
      () => {
        saveAuthUser(null);
        setAuthUser(null);
        setWorkspace({ tasks: [], projects: [] });
        setCompletionHistory([]);
        void fetch('/api/logout', { method: 'POST' }).catch(() => {});
        closeConfirm();
        showToast('Signed out of Taskly.', 'warning');
      },
    );
  }

  function handleDownloadBackup() {
    openConfirm(
      'Download backup',
      'Download your workspace as a JSON file? This includes all tasks, projects, and completion history.',
      'Download',
      'download',
      () => {
        const blob = new Blob(
          [JSON.stringify({ ...workspace, completionHistory }, null, 2)],
          { type: 'application/json' },
        );
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'taskly-workspace-backup.json';
        link.click();
        URL.revokeObjectURL(url);
        closeConfirm();
        showToast('Backup downloaded!', 'download');
      },
    );
  }

  const defaultProjectId =
    editingTask?.projectId || projectFilter || workspace.projects[0]?.id || '';

  if (!mounted) {
    return (
      <main className="loading-view">
        <div className="skeleton skeleton-heading" />
        <div className="skeleton skeleton-stats" />
        <div className="skeleton skeleton-list" />
      </main>
    );
  }

  if (!authUser) {
    return (
      <SignInScreen
        onSignIn={(user) => {
          setAuthUser(user);
          saveAuthUser(user);
          const userWorkspace = loadWorkspace(user.id);
          setWorkspace(userWorkspace);
          const userHistory = loadCompletionHistory(user.id);
          setCompletionHistory(userHistory);
        }}
      />
    );
  }

  return (
    <main className="app-shell">
      <div className="workspace">
        <Sidebar
          user={authUser}
          onOpenProfileModal={() => setProfileModalOpen(true)}
          view={view}
          setView={setView}
          projectFilter={projectFilter}
          setProjectFilter={setProjectFilter}
          projects={workspace.projects}
          tasks={workspace.tasks}
          completedTodayCount={completedTodayCount}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenProjectModal={() => openProjectModal(false)}
          onClearAll={handleClearAll}
          onSignOut={handleSignOut}
        />

        <section className="main-column">
          <header className="topbar">
            <div className="breadcrumb">
              <span>Workspace</span>
              <span className="crumb-slash">/</span>
              <strong>
                {view === 'progress'
                  ? 'Daily progress'
                  : projectFilter
                  ? workspace.projects.find((p) => p.id === projectFilter)?.name || 'Project'
                  : 'Overview'}
              </strong>
            </div>

            <div className="top-actions">
              <button
                className="icon-button"
                onClick={handleDownloadBackup}
                title="Download JSON backup"
                aria-label="Download backup"
                id="download-backup-btn"
              >
                <Download size={16} />
              </button>

              <button
                className="avatar interactive"
                onClick={() => setProfileModalOpen(true)}
                title={`View developer profile (@${authUser.username})`}
                aria-label="View developer profile"
                id="topbar-avatar-btn"
                style={{ border: 0, padding: 0 }}
              >
                {authUser.profileImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={authUser.profileImageUrl}
                    alt={authUser.name || authUser.username}
                    style={{ width: '100%', height: '100%', borderRadius: 'inherit', objectFit: 'cover' }}
                  />
                ) : (
                  (authUser.name?.[0] || authUser.username?.[0] || 'U').toUpperCase()
                )}
              </button>
            </div>
          </header>

          <div className="content">
            <section className="welcome fade-in">
              <div>
                <div className="eyebrow">
                  <span className="eyebrow-line" />
                  YOUR WORK, IN GOOD ORDER
                </div>
                <h1>
                  A little more <em>flow.</em>
                </h1>
                <p className="welcome-copy">Make space for the work that matters today.</p>
              </div>
              <button className="primary-button new-task-button" onClick={() => openTaskModal()}>
                <Plus size={17} />
                <span>New task</span>
                <kbd>N</kbd>
              </button>
            </section>

            <section className="stats-grid fade-in" aria-label="Workspace totals">
              <MetricCard
                label="ALL TASKS"
                value={stats.all}
                unit="items"
                footnote="Across your workspace"
                icon={ClipboardList}
              />
              <MetricCard
                label="COMPLETED"
                value={stats.done}
                unit="done"
                footnote="Good work, moving forward"
                icon={CheckCircle2}
              />
              <MetricCard
                label="ACTIVE PROJECTS"
                value={stats.activeProjects}
                unit="active"
                footnote="With work still in motion"
                icon={CircleDot}
              />
              <MetricCard
                label="NEEDS ATTENTION"
                value={stats.overdue}
                unit="overdue"
                footnote={stats.overdue ? 'Past their due date' : 'Nothing past due'}
                icon={CircleAlert}
                attention
              />
            </section>

            {view === 'progress' ? (
              <DailyProgress completionHistory={completionHistory} />
            ) : (
              <section className="task-section fade-in">
                <div className="section-title-row">
                  <div>
                    <div className="eyebrow section-eyebrow">THE WORKBENCH</div>
                    <h2>
                      {projectFilter ? 'Project tasks' : 'Your tasks'}{' '}
                      <span className="task-total">{visibleTasks.length}</span>
                    </h2>
                  </div>
                  <button className="text-button" onClick={() => openProjectModal(false)}>
                    <FolderPlus size={16} />
                    <span>New project</span>
                  </button>
                </div>

                <div className="filters-bar">
                  <label className="search-field">
                    <Search size={16} />
                    <input
                      ref={searchRef}
                      aria-label="Search tasks"
                      placeholder="Find a task..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                    {search && (
                      <button onClick={() => setSearch('')} aria-label="Clear search">
                        <X size={14} />
                      </button>
                    )}
                    <kbd>/</kbd>
                  </label>

                  <div className="filter-controls">
                    <span className="filter-icon">
                      <ListFilter size={15} />
                    </span>
                    <select
                      aria-label="Filter by status"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                    >
                      <option value="">Any status</option>
                      {STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Filter by priority"
                      value={priorityFilter}
                      onChange={(e) => setPriorityFilter(e.target.value)}
                    >
                      <option value="">Any priority</option>
                      {PRIORITIES.map((priority) => (
                        <option key={priority} value={priority}>
                          {priority}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Filter by project"
                      value={projectFilter}
                      onChange={(e) => setProjectFilter(e.target.value)}
                    >
                      <option value="">All projects</option>
                      {workspace.projects.map((project) => (
                        <option key={project.id} value={project.id}>
                          {project.name}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Sort tasks"
                      value={sort}
                      onChange={(e) => setSort(e.target.value)}
                    >
                      <option value="created">Recently added</option>
                      <option value="due">Due date</option>
                      <option value="priority">Priority</option>
                      <option value="title">Title</option>
                    </select>
                    <span className="sort-icon">
                      <ArrowDownUp size={14} />
                    </span>
                  </div>
                </div>

                {!workspace.projects.length ? (
                  <div className="empty-state">
                    <div className="empty-ornament">
                      <FolderPlus size={24} />
                    </div>
                    <p className="empty-kicker">A fresh start</p>
                    <h3>Give your work a home.</h3>
                    <p>Create a project, then add the tasks you want to move forward.</p>
                    <button className="primary-button" onClick={() => openProjectModal(false)}>
                      <Plus size={16} />
                      Create a project
                    </button>
                  </div>
                ) : visibleTasks.length === 0 ? (
                  <div className="empty-state compact-empty">
                    <div className="empty-ornament">
                      <Search size={22} />
                    </div>
                    <h3>
                      {activeFilters
                        ? 'Nothing matches just now.'
                        : 'A clear stretch of runway.'}
                    </h3>
                    <p>
                      {activeFilters
                        ? 'Try adjusting your search or filters.'
                        : 'Add a task whenever something needs your attention.'}
                    </p>
                    {activeFilters ? (
                      <button
                        className="text-button"
                        onClick={() => {
                          setSearch('');
                          setStatusFilter('');
                          setPriorityFilter('');
                          setProjectFilter('');
                        }}
                      >
                        Clear filters
                      </button>
                    ) : (
                      <button className="primary-button" onClick={() => openTaskModal()}>
                        <Plus size={16} />
                        Add your first task
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="project-groups">
                    {grouped
                      .filter(
                        ({ project, tasks }) =>
                          (projectFilter ? project.id === projectFilter : true) &&
                          (tasks.length > 0 || (!activeFilters && grouped.length === 1)),
                      )
                      .map(({ project, tasks, total }) => (
                        <section className="project-group" key={project.id}>
                          <div className="group-heading">
                            <span
                              className="project-swatch large-swatch"
                              style={{ backgroundColor: project.color }}
                            />
                            <h3>{project.name}</h3>
                            <span className="group-count">
                              {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}
                              {activeFilters && total !== tasks.length ? ` of ${total}` : ''}
                            </span>
                            <button
                              className="icon-button group-add"
                              aria-label={`Add task to ${project.name}`}
                              onClick={() => {
                                setProjectFilter(project.id);
                                openTaskModal();
                              }}
                            >
                              <Plus size={16} />
                            </button>
                          </div>

                          <div className="task-list">
                            {tasks.map((task) => {
                              const overdue = isTaskOverdue(task);
                              return (
                                <TaskRow
                                  key={task.id}
                                  task={task}
                                  overdue={overdue}
                                  statusClass={STATUS_CLASS[task.status] || ''}
                                  priorityClass={PRIORITY_CLASS[task.priority] || ''}
                                  onComplete={() =>
                                    handleStatusChange(
                                      task,
                                      task.status === 'Done' ? 'Backlog' : 'Done',
                                    )
                                  }
                                  onEdit={() => openTaskModal(task)}
                                  onStatusChange={(status) => handleStatusChange(task, status)}
                                  onDelete={() => handleDeleteTask(task)}
                                />
                              );
                            })}
                            {!tasks.length && !activeFilters && (
                              <div className="group-empty">
                                Nothing in this project yet.{' '}
                                <button
                                  onClick={() => {
                                    setProjectFilter(project.id);
                                    openTaskModal();
                                  }}
                                >
                                  Add a task
                                </button>
                              </div>
                            )}
                          </div>
                        </section>
                      ))}
                  </div>
                )}

                <footer className="content-footer">
                  <span>
                    <span className="footer-mark" />
                    A quiet place to get things done.
                  </span>
                  <span>
                    {workspace.tasks.length} tasks · {workspace.projects.length} projects
                  </span>
                </footer>
              </section>
            )}
          </div>
        </section>
      </div>

      {modal === 'task' && (
        <TaskModal
          editingTask={editingTask}
          projects={workspace.projects}
          defaultProjectId={defaultProjectId}
          onClose={() => setModal(null)}
          onSave={handleSaveTask}
          onOpenProjectModal={() => openProjectModal(true)}
        />
      )}

      {modal === 'project' && (
        <ProjectModal
          existingProjects={workspace.projects}
          onClose={() => setModal(null)}
          onSave={handleSaveProject}
        />
      )}

      {/* Custom confirm modals (replace all window.confirm) */}
      {confirm.open && (
        <ConfirmModal
          isOpen={confirm.open}
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.confirmLabel}
          variant={confirm.variant}
          onConfirm={confirm.onConfirm}
          onCancel={closeConfirm}
        />
      )}

      {/* Developer profile modal */}
      {profileModalOpen && authUser && (
        <ProfileModal
          isOpen={profileModalOpen}
          user={authUser}
          totalTasks={workspace.tasks.length}
          completedToday={completedTodayCount}
          totalProjects={workspace.projects.length}
          onClose={() => setProfileModalOpen(false)}
          onDownloadBackup={handleDownloadBackup}
          onSignOut={handleSignOut}
        />
      )}

      {/* Toast notifications */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </main>
  );
}
