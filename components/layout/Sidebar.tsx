'use client';

import { useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ClipboardList,
  LogOut,
  Menu,
  Moon,
  Plus,
  Sun,
  Trash2,
} from 'lucide-react';
import type { AuthUser, Project, Task } from '@/lib/types';
import { Logo } from './Logo';

type SidebarProps = {
  user?: AuthUser | null;
  onOpenProfileModal?: () => void;
  view: 'tasks' | 'progress';
  setView: (view: 'tasks' | 'progress') => void;
  projectFilter: string;
  setProjectFilter: (projectId: string) => void;
  projects: Project[];
  tasks: Task[];
  completedTodayCount: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenProjectModal: () => void;
  onClearAll: () => void;
  onSignOut: () => void;
};

export function Sidebar({
  user,
  onOpenProfileModal,
  view,
  setView,
  projectFilter,
  setProjectFilter,
  projects,
  tasks,
  completedTodayCount,
  theme,
  onToggleTheme,
  onOpenProjectModal,
  onClearAll,
  onSignOut,
}: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const close = () => setMobileOpen(false);

  const navTo = (cb: () => void) => {
    cb();
    close();
  };

  const sidebarContent = (
    <>
      <div className="sidebar-top-row">
        <Logo collapsed={collapsed} />
        {/* Desktop collapse toggle */}
        <button
          className={`icon-button sidebar-collapse-btn ${collapsed ? 'collapsed' : ''}`}
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          id="sidebar-toggle-btn"
        >
          <ChevronLeft size={16} />
        </button>
      </div>

      {!collapsed && <div className="nav-caption">WORKSPACE</div>}

      <button
        className={`nav-item ${view === 'tasks' && !projectFilter ? 'nav-selected' : ''}`}
        onClick={() => navTo(() => { setView('tasks'); setProjectFilter(''); })}
        title={collapsed ? 'All tasks' : undefined}
      >
        <ClipboardList size={17} />
        {!collapsed && <span>All tasks</span>}
        {!collapsed && <span className="nav-count">{tasks.length}</span>}
      </button>

      <button
        className={`nav-item ${view === 'progress' ? 'nav-selected' : ''}`}
        onClick={() => navTo(() => { setView('progress'); setProjectFilter(''); })}
        title={collapsed ? 'Daily progress' : undefined}
      >
        <CalendarDays size={17} />
        {!collapsed && <span>Daily progress</span>}
        {!collapsed && <span className="nav-count">{completedTodayCount}</span>}
      </button>

      {!collapsed && (
        <div className="project-heading">
          <span className="nav-caption">PROJECTS</span>
          <button
            aria-label="Add project"
            className="icon-button small"
            onClick={() => navTo(onOpenProjectModal)}
          >
            <Plus size={15} />
          </button>
        </div>
      )}

      {collapsed && (
        <button
          className="icon-button small sidebar-collapsed-add"
          aria-label="Add project"
          onClick={() => navTo(onOpenProjectModal)}
          title="Add project"
        >
          <Plus size={15} />
        </button>
      )}

      <div className="project-nav">
        {projects.map((project) => {
          const activeCount = tasks.filter(
            (task) => task.projectId === project.id && task.status !== 'Done',
          ).length;
          const isSelected = view === 'tasks' && projectFilter === project.id;

          return (
            <button
              key={project.id}
              onClick={() => navTo(() => { setView('tasks'); setProjectFilter(isSelected ? '' : project.id); })}
              className={`project-nav-item ${isSelected ? 'nav-selected' : ''}`}
              title={collapsed ? project.name : undefined}
            >
              <span
                className="project-swatch"
                style={{ backgroundColor: project.color }}
              />
              {!collapsed && <span className="truncate">{project.name}</span>}
              {!collapsed && <span className="nav-count">{activeCount}</span>}
            </button>
          );
        })}

        {!projects.length && !collapsed && (
          <p className="sidebar-empty">Your project list is ready for a first idea.</p>
        )}
      </div>

      <div className="sidebar-bottom">
        {user && onOpenProfileModal && (
          <button
            className="sidebar-profile-card"
            onClick={() => navTo(onOpenProfileModal)}
            title={collapsed ? `${user.name || user.username} (@${user.username})` : undefined}
            aria-label="View user profile"
            id="sidebar-profile-btn"
          >
            <div className="sidebar-profile-avatar">
              {user.profileImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.profileImageUrl}
                  alt={user.name || user.username}
                  className="sidebar-profile-img"
                />
              ) : (
                <span>{(user.name || user.username || 'U').charAt(0).toUpperCase()}</span>
              )}
            </div>
            {!collapsed && (
              <div className="sidebar-profile-info">
                <span className="sidebar-profile-name truncate">{user.name || user.username}</span>
                <span className="sidebar-profile-handle truncate">@{user.username}</span>
              </div>
            )}
          </button>
        )}

        <div className="sidebar-actions">
          <button className="sidebar-action" onClick={onToggleTheme} title={theme === 'light' ? 'Dark appearance' : 'Light appearance'}>
            {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
            {!collapsed && <span>{theme === 'light' ? 'Dark appearance' : 'Light appearance'}</span>}
          </button>
          <button className="sidebar-action" onClick={() => navTo(onSignOut)} title="Sign out">
            <LogOut size={15} />
            {!collapsed && <span>Sign out</span>}
          </button>
          <button className="sidebar-action danger-action" onClick={() => navTo(onClearAll)} title="Remove all data">
            <Trash2 size={15} />
            {!collapsed && <span>Remove all data</span>}
          </button>
        </div>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile hamburger button */}
      <button
        className="mobile-menu-btn"
        onClick={() => setMobileOpen(true)}
        aria-label="Open menu"
        id="mobile-menu-btn"
      >
        <Menu size={20} />
      </button>

      {/* Mobile overlay backdrop */}
      {mobileOpen && (
        <div
          className="sidebar-mobile-overlay"
          onClick={close}
          aria-hidden="true"
        />
      )}

      {/* Desktop collapsible sidebar */}
      <aside className={`sidebar ${collapsed ? 'sidebar-collapsed' : ''}`}>
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      <aside className={`sidebar sidebar-mobile-drawer ${mobileOpen ? 'sidebar-drawer-open' : ''}`}>
        {sidebarContent}
      </aside>
    </>
  );
}
