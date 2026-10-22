import assert from 'node:assert/strict';
import test from 'node:test';

import { changeTaskStatus, createTask, filterTasks, getDashboardStats, isTaskOverdue } from './tasks.js';

test('creates a normalized task with useful defaults', () => {
  const task = createTask(
    {
      title: '  Fix the formatter  ',
      description: '  Keep output readable.  ',
      projectId: 'project-1',
    },
    '2026-10-21T09:00:00.000Z',
  );

  assert.equal(task.title, 'Fix the formatter');
  assert.equal(task.description, 'Keep output readable.');
  assert.equal(task.projectId, 'project-1');
  assert.equal(task.priority, 'Medium');
  assert.equal(task.status, 'Backlog');
  assert.equal(task.createdAt, '2026-10-21T09:00:00.000Z');
  assert.equal(task.updatedAt, '2026-10-21T09:00:00.000Z');
  assert.ok(task.id);
  assert.throws(() => createTask({ title: '  ', projectId: 'project-1' }));
  assert.throws(() => createTask({ title: 'Valid title', projectId: '' }));
});

test('changes task status and records or clears completion time', () => {
  const task = createTask(
    { title: 'Ship release', projectId: 'project-1' },
    '2026-10-21T09:00:00.000Z',
  );
  const done = changeTaskStatus(task, 'Done', '2026-10-21T11:00:00.000Z');

  assert.equal(done.status, 'Done');
  assert.equal(done.completedAt, '2026-10-21T11:00:00.000Z');
  assert.equal(done.updatedAt, '2026-10-21T11:00:00.000Z');

  const reopened = changeTaskStatus(done, 'Review', '2026-10-21T12:00:00.000Z');
  assert.equal(reopened.status, 'Review');
  assert.equal(reopened.completedAt, undefined);
  assert.throws(() => changeTaskStatus(task, 'Unknown'));

  const editedDone = changeTaskStatus(done, 'Done', '2026-10-22T09:00:00.000Z');
  assert.equal(editedDone.completedAt, done.completedAt);
});

test('validates calendar dates and counts overdue tasks by local calendar day', () => {
  assert.throws(
    () => createTask({ title: 'Bad date', projectId: 'project-1', dueDate: '2026-02-30' }),
    /real due date/,
  );
  const task = {
    id: 'task-due',
    title: 'Due today',
    projectId: 'project-1',
    status: 'Backlog',
    dueDate: '2026-10-22',
  };
  const now = new Date(2026, 9, 22, 18, 30);
  assert.equal(isTaskOverdue(task, now), false);
  assert.equal(isTaskOverdue({ ...task, dueDate: '2026-10-21' }, now), true);
  assert.equal(isTaskOverdue({ ...task, status: 'Done', dueDate: '2026-10-01' }, now), false);
  assert.equal(getDashboardStats([task], [{ id: 'project-1' }], now).overdue, 0);
});

test('filters tasks by search, status, priority, and project', () => {
  const tasks = [
    {
      id: 'task-1',
      title: 'Fix compiler warning',
      description: 'Review the build output',
      projectId: 'project-1',
      priority: 'High',
      status: 'In Progress',
      createdAt: '2026-10-20T10:00:00.000Z',
    },
    {
      id: 'task-2',
      title: 'Write release notes',
      description: '',
      projectId: 'project-1',
      priority: 'Low',
      status: 'Backlog',
      createdAt: '2026-10-19T10:00:00.000Z',
    },
    {
      id: 'task-3',
      title: 'Fix spacing',
      description: 'Mobile layout',
      projectId: 'project-2',
      priority: 'High',
      status: 'In Progress',
      createdAt: '2026-10-18T10:00:00.000Z',
    },
  ];

  const filtered = filterTasks(tasks, {
    search: 'FIX',
    status: 'In Progress',
    priority: 'High',
    projectId: 'project-1',
  });

  assert.deepEqual(filtered.map((task) => task.id), ['task-1']);
});
