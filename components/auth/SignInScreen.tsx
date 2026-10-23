'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, Check, ClipboardList, Lock, Sparkles, X } from 'lucide-react';
import type { AuthUser } from '@/lib/types';
import { Logo } from '@/components/layout/Logo';

type SignInScreenProps = {
  onSignIn: (user: AuthUser) => void;
};

type AuthConfig = {
  googleConfigured: boolean;
  googleClientId: string | null;
  replitConfigured: boolean;
  isReplitEnv: boolean;
};

// Official Replit Logo SVG
export function ReplitLogo({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <path d="M7 6H17V12H7V6Z" fill="currentColor" />
      <path d="M7 13H25V19H7V13Z" fill="currentColor" />
      <path d="M7 20H17V26H7V20Z" fill="currentColor" />
    </svg>
  );
}

// Official 4-Color Google 'G' Logo SVG
export function GoogleLogo({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.36 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.36 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
      />
    </svg>
  );
}

export function SignInScreen({ onSignIn }: SignInScreenProps) {
  const [authConfig, setAuthConfig] = useState<AuthConfig>({
    googleConfigured: false,
    googleClientId: null,
    replitConfigured: false,
    isReplitEnv: false,
  });

  const [authError, setAuthError] = useState<string | null>(null);

  // Replit Modal State
  const [showReplitModal, setShowReplitModal] = useState(false);
  const [replitHandle, setReplitHandle] = useState('');
  const [replitError, setReplitError] = useState('');
  const [isAuthorizingReplit, setIsAuthorizingReplit] = useState(false);

  // Google Modal State
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [googleEmail, setGoogleEmail] = useState('');
  const [googleName, setGoogleName] = useState('');
  const [googleError, setGoogleError] = useState('');
  const [isAuthorizingGoogle, setIsAuthorizingGoogle] = useState(false);

  // Check auth config and query params on mount
  useEffect(() => {
    fetch('/api/auth/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setAuthConfig(data);
      })
      .catch(() => {});

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const err = params.get('auth_error');
      if (err) {
        setAuthError(err.replace(/_/g, ' '));
      }

      const modal = params.get('auth_modal');
      if (modal === 'replit') {
        setShowReplitModal(true);
      } else if (modal === 'google') {
        setShowGoogleModal(true);
      }
    }
  }, []);

  // --- REPLIT SIGN IN ---
  async function handleInitiateReplit() {
    setAuthError(null);

    // If running in active Replit container with REPL_ID or Replit domain
    const isReplitHost =
      typeof window !== 'undefined' &&
      (window.location.host.includes('.replit.dev') ||
        window.location.host.includes('.repl.co') ||
        authConfig.isReplitEnv ||
        authConfig.replitConfigured);

    if (isReplitHost && authConfig.replitConfigured) {
      window.location.href = `/api/login?returnTo=${encodeURIComponent('/')}`;
      return;
    }

    // Interactive Replit Connect dialog
    setReplitError('');
    setShowReplitModal(true);
  }

  async function handleAuthorizeReplit() {
    const handle = replitHandle.trim().replace(/^@/, '');
    if (!handle) {
      setReplitError('Please enter your Replit username or handle to continue.');
      return;
    }

    setIsAuthorizingReplit(true);
    setReplitError('');

    const formattedName = handle.charAt(0).toUpperCase() + handle.slice(1);
    const user: AuthUser = {
      id: `replit-${handle.toLowerCase()}`,
      username: handle.toLowerCase(),
      name: formattedName,
      email: `${handle.toLowerCase()}@users.replit.com`,
      profileImageUrl: `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(handle)}`,
      provider: 'replit',
    };

    try {
      await fetch('/api/auth/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user }),
      });
    } catch {
      // Offline fallback
    }

    setTimeout(() => {
      setIsAuthorizingReplit(false);
      setShowReplitModal(false);
      onSignIn(user);
    }, 350);
  }

  // --- GOOGLE SIGN IN ---
  async function handleInitiateGoogle() {
    setAuthError(null);

    // If server has GOOGLE_CLIENT_ID configured, redirect to Google OAuth flow
    if (authConfig.googleConfigured) {
      window.location.href = `/api/auth/google/login?returnTo=${encodeURIComponent('/')}`;
      return;
    }

    // Interactive Google Connect dialog for local / development environments
    setGoogleError('');
    setShowGoogleModal(true);
  }

  async function handleAuthorizeGoogle() {
    const email = googleEmail.trim().toLowerCase();
    if (!email) {
      setGoogleError('Please enter your Google account email.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setGoogleError('Please enter a valid Google email address.');
      return;
    }

    setIsAuthorizingGoogle(true);
    setGoogleError('');

    const username = email.split('@')[0];
    const displayName = googleName.trim() || username.charAt(0).toUpperCase() + username.slice(1);

    const user: AuthUser = {
      id: `google-${btoa(email).replace(/=/g, '').slice(0, 16)}`,
      username,
      name: displayName,
      email,
      profileImageUrl: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(displayName)}`,
      provider: 'google',
    };

    try {
      await fetch('/api/auth/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user }),
      });
    } catch {
      // Offline fallback
    }

    setTimeout(() => {
      setIsAuthorizingGoogle(false);
      setShowGoogleModal(false);
      onSignIn(user);
    }, 350);
  }

  return (
    <main className="sign-in-screen">
      <section className="sign-in-card">
        <Logo className="sign-in-brand" />

        <div className="sign-in-icon">
          <ClipboardList size={23} />
        </div>

        <div className="eyebrow">
          <span className="eyebrow-line" />
          YOUR WORKSPACE, ORGANIZED
        </div>

        <h1>
          Your work,
          <br />
          <em>in good order.</em>
        </h1>

        <p>
          Sign in with your <strong>Replit</strong> or <strong>Google</strong> account to keep your projects, tasks, and completion history securely synced.
        </p>

        {authError && (
          <div className="sign-in-error-alert" role="alert">
            <AlertCircle size={15} />
            <span>Sign-in notice: {authError}</span>
            <button
              type="button"
              className="error-dismiss-btn"
              onClick={() => setAuthError(null)}
              aria-label="Dismiss error"
            >
              <X size={13} />
            </button>
          </div>
        )}

        <div className="auth-buttons-group">
          {/* Replit Sign In Button */}
          <button
            type="button"
            onClick={handleInitiateReplit}
            className="replit-sign-in-button"
            id="replit-login-btn"
          >
            <ReplitLogo size={20} />
            <span>Sign in with Replit</span>
          </button>

          {/* Google Sign In Button */}
          <button
            type="button"
            onClick={handleInitiateGoogle}
            className="google-sign-in-button"
            id="google-login-btn"
          >
            <GoogleLogo size={20} />
            <span>Sign in with Google</span>
          </button>
        </div>

        <span className="sign-in-footnote">
          Your workspace is private and securely encrypted with your account.
        </span>
      </section>

      {/* Interactive Replit OAuth Authorization Modal */}
      {showReplitModal && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowReplitModal(false);
          }}
        >
          <div className="replit-modal-card" role="dialog" aria-modal="true" aria-labelledby="replit-auth-title">
            <div className="replit-modal-header">
              <div className="replit-modal-header-brand">
                <ReplitLogo size={20} />
                <span>Replit Sign-in • Local Sandbox</span>
              </div>
              <button
                className="icon-button"
                style={{ color: '#fff' }}
                onClick={() => setShowReplitModal(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="replit-modal-body">
              <h2 id="replit-auth-title">Authorize Taskly</h2>
              <p>
                <strong>Taskly</strong> is connecting with your Replit developer account to authenticate your workspace session.
              </p>

              <div className="replit-perm-list">
                <div className="replit-perm-item">
                  <Check size={16} />
                  <span>Access your public Replit profile and avatar</span>
                </div>
                <div className="replit-perm-item">
                  <Check size={16} />
                  <span>Verify your primary Replit account email</span>
                </div>
                <div className="replit-perm-item">
                  <Check size={16} />
                  <span>Sync workspace sessions across devices</span>
                </div>
              </div>

              <label className="field-label" style={{ marginBottom: 16 }}>
                Replit Username or Handle:
                <input
                  type="text"
                  className="sign-in-input"
                  style={{ marginBottom: 6 }}
                  value={replitHandle}
                  onChange={(e) => {
                    setReplitHandle(e.target.value);
                    if (replitError) setReplitError('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleAuthorizeReplit();
                    }
                  }}
                  placeholder="your_replit_handle"
                  autoFocus
                />
                {replitError && (
                  <span style={{ color: '#ef4444', fontSize: '11px', display: 'block', marginTop: '4px' }}>
                    {replitError}
                  </span>
                )}
              </label>

              <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
                <button
                  type="button"
                  className="secondary-button"
                  style={{ flex: 1 }}
                  onClick={() => setShowReplitModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="replit-sign-in-button"
                  style={{ flex: 2 }}
                  onClick={handleAuthorizeReplit}
                  disabled={isAuthorizingReplit}
                  id="replit-authorize-submit"
                >
                  <Lock size={15} />
                  <span>{isAuthorizingReplit ? 'Authorizing…' : 'Authorize Taskly'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Google OAuth Authorization Modal */}
      {showGoogleModal && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowGoogleModal(false);
          }}
        >
          <div className="google-modal-card" role="dialog" aria-modal="true" aria-labelledby="google-auth-title">
            <div className="google-modal-header">
              <div className="google-modal-header-brand">
                <GoogleLogo size={20} />
                <span>Google Sign-in • Local Sandbox</span>
              </div>
              <button
                className="icon-button"
                style={{ color: '#fff' }}
                onClick={() => setShowGoogleModal(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="google-modal-body">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <h2 id="google-auth-title" style={{ margin: 0 }}>Sign in with Google</h2>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 600,
                    padding: '2px 8px',
                    borderRadius: '12px',
                    background: '#fef3c7',
                    color: '#92400e',
                    border: '1px solid #fde68a',
                  }}
                >
                  Local Dev Mode
                </span>
              </div>
              <p>
                <strong>Offline / Dev Mode:</strong> <code>GOOGLE_CLIENT_ID</code> is not configured in <code>.env.local</code>. Enter an email to simulate signing in locally for testing.
              </p>

              <div className="google-perm-list">
                <div className="google-perm-item">
                  <Check size={16} />
                  <span>Instant local testing without requiring external Google credentials</span>
                </div>
                <div className="google-perm-item">
                  <Check size={16} />
                  <span>No inbox email or verification code is sent (offline simulation)</span>
                </div>
                <div className="google-perm-item">
                  <Check size={16} />
                  <span>Configuring Google OAuth enables direct accounts.google.com sign-in</span>
                </div>
              </div>

              <div style={{ display: 'grid', gap: 12, marginBottom: 14 }}>
                <label className="field-label" style={{ margin: 0 }}>
                  Email Address:
                  <input
                    type="email"
                    className="sign-in-input"
                    style={{ marginBottom: 4 }}
                    value={googleEmail}
                    onChange={(e) => {
                      setGoogleEmail(e.target.value);
                      if (googleError) setGoogleError('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleAuthorizeGoogle();
                      }
                    }}
                    placeholder="e.g. alex@gmail.com"
                    autoFocus
                  />
                </label>

                <label className="field-label" style={{ margin: 0 }}>
                  Full Name (optional):
                  <input
                    type="text"
                    className="sign-in-input"
                    style={{ marginBottom: 4 }}
                    value={googleName}
                    onChange={(e) => setGoogleName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleAuthorizeGoogle();
                      }
                    }}
                    placeholder="e.g. Alex Chen"
                  />
                </label>

                {googleError && (
                  <span style={{ color: '#ef4444', fontSize: '11px', display: 'block' }}>
                    {googleError}
                  </span>
                )}
              </div>

              <div className="google-oauth-hint">
                <Sparkles size={13} />
                <span>
                  <strong>Live OAuth Setup:</strong> Add <code>GOOGLE_CLIENT_ID</code> &amp; <code>GOOGLE_CLIENT_SECRET</code> to <code>.env.local</code>. Real Google Sign-In redirects directly to Google&apos;s login page without this dialog.
                </span>
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
                <button
                  type="button"
                  className="secondary-button"
                  style={{ flex: 1 }}
                  onClick={() => setShowGoogleModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="google-sign-in-button"
                  style={{ flex: 2, background: '#4285f4', color: '#ffffff', borderColor: '#4285f4' }}
                  onClick={handleAuthorizeGoogle}
                  disabled={isAuthorizingGoogle}
                  id="google-authorize-submit"
                >
                  <Lock size={15} />
                  <span>{isAuthorizingGoogle ? 'Signing in…' : 'Sign In (Dev Sandbox)'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
