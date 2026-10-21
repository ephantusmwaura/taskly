import test from 'node:test';
import assert from 'node:assert/strict';
import { createTask, changeTaskStatus, filterTasks } from '../src/lib/tasks.js';

test('creates a validated task with normalized fields and timestamps', () => {
  const task = createTask({ title: '  Ship it  ', projectId: 'p1', priority: 'High' }, '2026-01-01T00:00:00.000Z');
  assert.equal(task.title, 'Ship it');
  assert.equal(task.status, 'Backlog');
  assert.equal(task.updatedAt, '2026-01-01T00:00:00.000Z');
  assert.throws(() => createTask({ title: '', projectId: 'p1' }), /title/);
});

test('status changes maintain completion timestamps', () => {
  const task = createTask({ title: 'Ship it', projectId: 'p1' }, '2026-01-01T00:00:00.000Z');
  const done = changeTaskStatus(task, 'Done', '2026-01-02T00:00:00.000Z');
  assert.equal(done.completedAt, '2026-01-02T00:00:00.000Z');
  assert.equal(changeTaskStatus(done, 'Review').completedAt, undefined);
});

test('filters by query, status, priority and project then sorts', () => {
  const tasks = [
    { id: 'a', title: 'Tend garden', description: 'Weekly', status: 'Backlog', priority: 'Low', projectId: 'p1', createdAt: '2026-01-01' },
    { id: 'b', title: 'Fix garden path', description: '', status: 'In Progress', priority: 'Critical', projectId: 'p2', createdAt: '2026-01-02' },
  ];
  assert.deepEqual(filterTasks(tasks, { search: 'garden', status: 'In Progress', priority: 'Critical', projectId: 'p2' }).map((task) => task.id), ['b']);
});
