'use client';

import { useState, type FormEvent } from 'react';
import { FolderPlus, Plus, X } from 'lucide-react';
import type { Priority, Project, Task, TaskStatus } from '@/lib/types';
import { PRIORITIES, STATUSES } from '@/lib/tasks';

type TaskModalProps = {
  editingTask: Task | null;
  projects: Project[];
  defaultProjectId: string;
  onClose: () => void;
  onSave: (values: {
    id?: string;
    title: string;
    description: string;
    projectId: string;
    priority: Priority;
    status: TaskStatus;
    dueDate?: string;
    createdAt?: string;
    completedAt?: string;
  }) => void;
  onOpenProjectModal: () => void;
};

export function TaskModal({
  editingTask,
  projects,
  defaultProjectId,
  onClose,
  onSave,
  onOpenProjectModal,
}: TaskModalProps) {
  const [formError, setFormError] = useState('');

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      const title = String(data.get('title') || '').trim();
      const description = String(data.get('description') || '').trim();
      const projectId = String(data.get('projectId') || '');
      const priority = String(data.get('priority') || 'Medium') as Priority;
      const status = String(data.get('status') || 'Backlog') as TaskStatus;
      const dueDate = String(data.get('dueDate') || '').trim();

      if (!title) {
        setFormError('Task title is required.');
        return;
      }
      if (!projectId) {
        setFormError('Please select a project.');
        return;
      }

      onSave({
        title,
        description,
        projectId,
        priority,
        status,
        dueDate: dueDate || undefined,
        ...(editingTask
          ? {
              id: editingTask.id,
              createdAt: editingTask.createdAt,
              completedAt: editingTask.completedAt,
            }
          : {}),
      });
      onClose();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Could not save this task.');
    }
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
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-dialog-title"
      >
        <div className="dialog-heading">
          <div>
            <span className="dialog-kicker">
              {editingTask ? 'REFINE THE DETAILS' : 'MAKE A LITTLE SPACE'}
            </span>
            <h2 id="task-dialog-title">{editingTask ? 'Edit task' : 'A new task'}</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close dialog">
            <X size={18} />
          </button>
        </div>

        {!projects.length ? (
          <div className="inline-empty">
            <p>First, create a project for this task.</p>
            <button className="text-button" onClick={onOpenProjectModal}>
              <Plus size={15} />
              Create project
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="dialog-form">
            <label className="field-label">
              Task title
              <input
                name="title"
                required
                maxLength={120}
                autoFocus
                defaultValue={editingTask?.title || ''}
                placeholder="What needs doing?"
              />
            </label>

            <label className="field-label">
              A little context <span className="optional-label">OPTIONAL</span>
              <textarea
                name="description"
                rows={3}
                maxLength={500}
                defaultValue={editingTask?.description || ''}
                placeholder="Add a note to your future self..."
              />
            </label>

            <div className="form-two-col">
              <label className="field-label">
                Project
                <select name="projectId" required defaultValue={defaultProjectId}>
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field-label">
                Priority
                <select name="priority" defaultValue={editingTask?.priority || 'Medium'}>
                  {PRIORITIES.map((priority) => (
                    <option key={priority} value={priority}>
                      {priority}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="form-two-col">
              <label className="field-label">
                Status
                <select name="status" defaultValue={editingTask?.status || 'Backlog'}>
                  {STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field-label">
                Due date <span className="optional-label">OPTIONAL</span>
                <input type="date" name="dueDate" defaultValue={editingTask?.dueDate || ''} />
              </label>
            </div>

            {formError && <p className="form-error" role="alert">{formError}</p>}

            <div className="dialog-footer">
              <button
                type="button"
                className="text-button"
                onClick={onOpenProjectModal}
              >
                <FolderPlus size={15} />
                New project
              </button>
              <div>
                <button type="button" className="secondary-button" onClick={onClose}>
                  Cancel
                </button>
                <button type="submit" className="primary-button">
                  {editingTask ? 'Save changes' : 'Add task'}
                </button>
              </div>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
