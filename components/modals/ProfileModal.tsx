'use client';

import { CheckCircle2, Download, LogOut, ShieldCheck, User as UserIcon, X } from 'lucide-react';
import type { AuthUser } from '@/lib/types';
import { GoogleLogo, ReplitLogo } from '@/components/auth/SignInScreen';

type ProfileModalProps = {
  isOpen: boolean;
  user: AuthUser;
  totalTasks: number;
  completedToday: number;
  totalProjects: number;
  onClose: () => void;
  onDownloadBackup: () => void;
  onSignOut: () => void;
};

export function ProfileModal({
  isOpen,
  user,
  totalTasks,
  completedToday,
  totalProjects,
  onClose,
  onDownloadBackup,
  onSignOut,
}: ProfileModalProps) {
  if (!isOpen) return null;

  const initial = (user.name || user.username || 'U').charAt(0).toUpperCase();
  const isGoogle = user.provider === 'google' || (!user.provider && user.id.startsWith('google'));
  const isReplit = user.provider === 'replit' || (!user.provider && user.id.startsWith('replit'));

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="profile-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
      >
        <div className="profile-modal-header">
          <div className="profile-modal-title-row">
            <UserIcon size={18} className="profile-header-icon" />
            <h3 id="profile-modal-title">Developer Profile</h3>
          </div>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label="Close profile"
          >
            <X size={16} />
          </button>
        </div>

        <div className="profile-hero">
          <div className="profile-avatar-wrap">
            {user.profileImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.profileImageUrl}
                alt={user.name || user.username}
                className="profile-avatar-img"
              />
            ) : (
              <div className="profile-avatar-initial">{initial}</div>
            )}
          </div>

          <div className="profile-identity">
            <h4 className="profile-name">{user.name || user.username}</h4>
            <div className="profile-handle">@{user.username}</div>
            {user.email && <div className="profile-email">{user.email}</div>}

            <div className="profile-badges">
              {isGoogle ? (
                <span className="profile-badge badge-google">
                  <GoogleLogo size={13} />
                  <span>Google Account</span>
                </span>
              ) : isReplit ? (
                <span className="profile-badge badge-replit">
                  <ReplitLogo size={13} />
                  <span>Replit Account</span>
                </span>
              ) : (
                <span className="profile-badge badge-replit">
                  <ShieldCheck size={13} />
                  <span>Developer Account</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="profile-stats-grid">
          <div className="profile-stat-box">
            <span className="stat-label">Tasks</span>
            <strong className="stat-num">{totalTasks}</strong>
          </div>
          <div className="profile-stat-box">
            <span className="stat-label">Done Today</span>
            <strong className="stat-num" style={{ color: '#10b981' }}>
              {completedToday}
            </strong>
          </div>
          <div className="profile-stat-box">
            <span className="stat-label">Projects</span>
            <strong className="stat-num">{totalProjects}</strong>
          </div>
        </div>

        <div className="profile-actions-list">
          <button
            type="button"
            className="profile-action-btn"
            onClick={() => {
              onClose();
              onDownloadBackup();
            }}
          >
            <Download size={16} />
            <span>Download Workspace Backup (JSON)</span>
          </button>

          <button
            type="button"
            className="profile-action-btn danger"
            onClick={() => {
              onClose();
              onSignOut();
            }}
          >
            <LogOut size={16} />
            <span>Sign out of Taskly</span>
          </button>
        </div>

        <div className="profile-footer">
          <button type="button" className="secondary-button" onClick={onClose} style={{ width: '100%' }}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
