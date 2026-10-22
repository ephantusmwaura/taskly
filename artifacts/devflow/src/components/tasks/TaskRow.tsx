import { Check, Circle, Trash2 } from 'lucide-react';

import type { Task, TaskStatus } from '../../types';

type TaskRowProps = {
  task: Task;
  overdue: boolean;
  statusClass: string;
  priorityClass: string;
  onComplete: () => void;
  onEdit: () => void;
  onStatusChange: (status: TaskStatus) => void;
  onDelete: () => void;
};

export function TaskRow({
  task,
  overdue,
  statusClass,
  priorityClass,
  onComplete,
  onEdit,
  onStatusChange,
  onDelete,
}: TaskRowProps) {
  return (
    <article
      className={`task-row ${task.status === 'Done' ? 'task-completed' : ''}`}
      data-testid={`task-row-${task.id}`}
    >
      <button
        className={`complete-button ${task.status === 'Done' ? 'complete-checked' : ''}`}
        aria-label={task.status === 'Done' ? `Reopen ${task.title}` : `Complete ${task.title}`}
        onClick={onComplete}
        data-testid={`button-complete-${task.id}`}
      >
        {task.status === 'Done' ? <Check size={14} /> : <Circle size={19} />}
      </button>
      <div className="task-copy">
        <button
          className="task-title"
          onClick={onEdit}
          data-testid={`button-edit-${task.id}`}
        >
          {task.title}
        </button>
        {task.description && <p>{task.description}</p>}
      </div>
      <div className="task-meta">
        {task.dueDate && (
          <span
            className={`due-date ${overdue ? 'due-overdue' : ''}`}
            data-testid={`text-due-${task.id}`}
          >
            {overdue ? 'Overdue · ' : ''}
            {new Date(`${task.dueDate}T00:00:00`).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
            })}
          </span>
        )}
        <span className={`priority-pill ${priorityClass}`} data-testid={`priority-${task.id}`}>
          <span />
          {task.priority}
        </span>
        <select
          aria-label={`Change status for ${task.title}`}
          className={`status-select ${statusClass}`}
          value={task.status}
          onChange={(event) => onStatusChange(event.target.value as TaskStatus)}
          data-testid={`select-task-status-${task.id}`}
        >
          {(['Backlog', 'In Progress', 'Review', 'Done'] satisfies TaskStatus[]).map((status) => (
            <option key={status}>{status}</option>
          ))}
        </select>
        <button
          className="icon-button task-more"
          aria-label={`Delete ${task.title}`}
          title="Delete task"
          onClick={onDelete}
          data-testid={`button-delete-${task.id}`}
        >
          <Trash2 size={15} />
        </button>
      </div>
    </article>
  );
}
