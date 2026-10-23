'use client';

import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { PROJECT_COLORS } from '@/lib/tasks';
import type { Project } from '@/lib/types';

type ProjectModalProps = {
  existingProjects: Project[];
  onClose: () => void;
  onSave: (name: string, color: string) => void;
};

export function ProjectModal({
  existingProjects,
  onClose,
  onSave,
}: ProjectModalProps) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(
    PROJECT_COLORS[existingProjects.length % PROJECT_COLORS.length],
  );
  const [error, setError] = useState('');

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Project name is required.');
      return;
    }
    if (trimmed.length > 48) {
      setError('Keep project names to 48 characters or fewer.');
      return;
    }
    if (
      existingProjects.some(
        (project) => project.name.toLowerCase() === trimmed.toLowerCase(),
      )
    ) {
      setError('A project with that name already exists.');
      return;
    }

    onSave(trimmed, color);
    onClose();
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="dialog project-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-dialog-title"
      >
        <div className="dialog-heading">
          <div>
            <span className="dialog-kicker">A NEW PLACE TO FOCUS</span>
            <h2 id="project-dialog-title">Create project</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close dialog">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="dialog-form">
          <label className="field-label">
            Project name
            <input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              maxLength={48}
              autoFocus
              placeholder="A name that feels right"
            />
          </label>

          <fieldset className="color-field">
            <legend className="field-label">Choose a color</legend>
            <div className="color-options">
              {PROJECT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Choose project color ${c}`}
                  aria-pressed={color === c}
                  className={`color-option ${color === c ? 'color-picked' : ''}`}
                  style={{ backgroundColor: c }}
                  onClick={() => setColor(c)}
                />
              ))}
            </div>
          </fieldset>

          {error && <p className="form-error" role="alert">{error}</p>}

          <div className="dialog-footer">
            <span className="subtle-hint">Saved securely to this device.</span>
            <div>
              <button type="button" className="secondary-button" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="primary-button">
                Create project
              </button>
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}
