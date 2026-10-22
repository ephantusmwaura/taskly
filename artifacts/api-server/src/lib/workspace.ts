import { randomUUID } from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import {
  GetDevflowWorkspaceResponse,
  type WorkspaceSnapshot,
} from '@workspace/api-zod';
import {
  db,
  devflowCompletionHistoryTable,
  devflowWorkspacesTable,
  type StoredProject,
  type StoredTask,
} from '@workspace/db';

type IncomingProject = {
  id: string;
  name: string;
  color: string;
  createdAt: string | Date;
};

type IncomingTask = {
  id: string;
  title: string;
  description: string;
  projectId: string;
  priority: StoredTask['priority'];
  status: StoredTask['status'];
  dueDate: string | null;
  createdAt: string | Date;
  updatedAt: string | Date;
  completedAt: string | Date | null;
};

export type IncomingWorkspace = { projects: IncomingProject[]; tasks: IncomingTask[] };

export class WorkspaceConflictError extends Error {}
export class InvalidWorkspaceError extends Error {}

function isoDate(value: string | Date, field: string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) throw new InvalidWorkspaceError(`Invalid ${field}.`);
  return date.toISOString();
}

function validCalendarDate(value: string | null): string | null {
  if (value === null) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new InvalidWorkspaceError('Due dates must use the YYYY-MM-DD format.');
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new InvalidWorkspaceError('Choose a real calendar date for each due date.');
  }
  return value;
}

function normalizeWorkspace(
  input: IncomingWorkspace,
  previous?: { projects: StoredProject[]; tasks: StoredTask[] },
  options: { importing?: boolean; resetHistory?: boolean } = {},
): { projects: StoredProject[]; tasks: StoredTask[] } {
  const now = new Date().toISOString();
  const oldProjects = new Map((options.resetHistory ? [] : previous?.projects ?? []).map((project) => [project.id, project]));
  const oldTasks = new Map((options.resetHistory ? [] : previous?.tasks ?? []).map((task) => [task.id, task]));
  const projectIds = new Set<string>();
  const projectNames = new Set<string>();

  const projects = input.projects.map((project): StoredProject => {
    const id = project.id.trim();
    const name = project.name.trim();
    const normalizedName = name.toLowerCase();
    if (!id || !name || projectIds.has(id) || projectNames.has(normalizedName)) {
      throw new InvalidWorkspaceError('Projects need unique IDs and non-empty, unique names.');
    }
    if (!/^#[0-9a-fA-F]{6}$/.test(project.color)) {
      throw new InvalidWorkspaceError('Choose a valid project color.');
    }
    projectIds.add(id);
    projectNames.add(normalizedName);
    return {
      id,
      name,
      color: project.color,
      createdAt: options.importing
        ? isoDate(project.createdAt, 'project creation time')
        : oldProjects.get(id)?.createdAt ?? now,
    };
  });

  const taskIds = new Set<string>();
  const tasks = input.tasks.map((task): StoredTask => {
    const id = task.id.trim();
    const title = task.title.trim();
    if (!id || taskIds.has(id) || !title) {
      throw new InvalidWorkspaceError('Tasks need unique IDs and non-empty titles.');
    }
    if (!projectIds.has(task.projectId)) {
      throw new InvalidWorkspaceError('Every task must belong to a project in this workspace.');
    }
    if (!['Low', 'Medium', 'High', 'Critical'].includes(task.priority)) {
      throw new InvalidWorkspaceError('Choose a valid task priority.');
    }
    if (!['Backlog', 'In Progress', 'Review', 'Done'].includes(task.status)) {
      throw new InvalidWorkspaceError('Choose a valid task status.');
    }
    taskIds.add(id);
    const previousTask = oldTasks.get(id);
    const completedAt = task.status !== 'Done'
      ? null
      : options.importing
        ? task.completedAt
          ? isoDate(task.completedAt, 'completion time')
          : now
        : previousTask?.status === 'Done' && previousTask.completedAt
          ? previousTask.completedAt
          : now;

    return {
      id,
      title,
      description: task.description.trim(),
      projectId: task.projectId,
      priority: task.priority,
      status: task.status,
      dueDate: validCalendarDate(task.dueDate),
      createdAt: options.importing
        ? isoDate(task.createdAt, 'task creation time')
        : previousTask?.createdAt ?? now,
      updatedAt: options.importing ? isoDate(task.updatedAt, 'task update time') : now,
      completedAt,
    };
  });

  return { projects, tasks };
}

function completionRows(
  userId: string,
  workspace: { projects: StoredProject[]; tasks: StoredTask[] },
  previous?: { projects: StoredProject[]; tasks: StoredTask[] },
  options: { importing?: boolean; resetHistory?: boolean } = {},
) {
  const oldTasks = new Map((options.resetHistory || options.importing ? [] : previous?.tasks ?? []).map((task) => [task.id, task]));
  const projectsById = new Map(workspace.projects.map((project) => [project.id, project]));
  return workspace.tasks
    .filter((task) => task.status === 'Done' && (options.importing || options.resetHistory || oldTasks.get(task.id)?.status !== 'Done'))
    .map((task) => ({
      id: randomUUID(),
      userId,
      taskId: task.id,
      title: task.title,
      projectName: projectsById.get(task.projectId)?.name ?? 'Deleted project',
      priority: task.priority,
      completedAt: new Date(task.completedAt ?? new Date().toISOString()),
    }));
}

export async function getWorkspaceSnapshot(userId: string): Promise<WorkspaceSnapshot> {
  const [row] = await db.select().from(devflowWorkspacesTable)
    .where(eq(devflowWorkspacesTable.userId, userId));
  const history = await db.select().from(devflowCompletionHistoryTable)
    .where(eq(devflowCompletionHistoryTable.userId, userId))
    .orderBy(desc(devflowCompletionHistoryTable.completedAt));

  return GetDevflowWorkspaceResponse.parse({
    ...(row?.data ?? { projects: [], tasks: [] }),
    revision: row?.revision ?? 0,
    completionHistory: history.map((entry) => ({
      ...entry,
      completedAt: entry.completedAt.toISOString(),
    })),
  });
}

export async function saveUserWorkspace(
  userId: string,
  incoming: IncomingWorkspace,
  expectedRevision: number,
  resetHistory = false,
): Promise<void> {
  await db.transaction(async (tx) => {
    const [current] = await tx.select().from(devflowWorkspacesTable)
      .where(eq(devflowWorkspacesTable.userId, userId));
    const currentRevision = current?.revision ?? 0;
    if (currentRevision !== expectedRevision) throw new WorkspaceConflictError('This workspace changed in another session.');

    const workspace = normalizeWorkspace(incoming, current?.data, { resetHistory });
    const nextRevision = currentRevision + 1;
    if (current) {
      const [updated] = await tx.update(devflowWorkspacesTable)
        .set({ data: workspace, revision: nextRevision, updatedAt: new Date() })
        .where(and(
          eq(devflowWorkspacesTable.userId, userId),
          eq(devflowWorkspacesTable.revision, expectedRevision),
        ))
        .returning({ userId: devflowWorkspacesTable.userId });
      if (!updated) throw new WorkspaceConflictError('This workspace changed in another session.');
    } else {
      const [inserted] = await tx.insert(devflowWorkspacesTable)
        .values({ userId, data: workspace, revision: nextRevision })
        .onConflictDoNothing()
        .returning({ userId: devflowWorkspacesTable.userId });
      if (!inserted) throw new WorkspaceConflictError('This workspace changed in another session.');
    }

    if (resetHistory) {
      await tx.delete(devflowCompletionHistoryTable)
        .where(eq(devflowCompletionHistoryTable.userId, userId));
    }
    const newCompletions = completionRows(userId, workspace, current?.data, { resetHistory });
    if (newCompletions.length) await tx.insert(devflowCompletionHistoryTable).values(newCompletions);
  });
}

export async function importUserWorkspace(userId: string, incoming: IncomingWorkspace): Promise<void> {
  await db.transaction(async (tx) => {
    const [current] = await tx.select().from(devflowWorkspacesTable)
      .where(eq(devflowWorkspacesTable.userId, userId));
    const history = await tx.select({ id: devflowCompletionHistoryTable.id })
      .from(devflowCompletionHistoryTable)
      .where(eq(devflowCompletionHistoryTable.userId, userId));
    if (current && (current.data.projects.length || current.data.tasks.length || history.length)) {
      throw new WorkspaceConflictError('Your cloud workspace already has data. Local import is only available for an empty cloud workspace.');
    }

    const workspace = normalizeWorkspace(incoming, undefined, { importing: true });
    if (current) {
      const [updated] = await tx.update(devflowWorkspacesTable)
        .set({ data: workspace, revision: current.revision + 1, updatedAt: new Date() })
        .where(and(
          eq(devflowWorkspacesTable.userId, userId),
          eq(devflowWorkspacesTable.revision, current.revision),
        ))
        .returning({ userId: devflowWorkspacesTable.userId });
      if (!updated) throw new WorkspaceConflictError('Your cloud workspace changed during import.');
    } else {
      const [inserted] = await tx.insert(devflowWorkspacesTable)
        .values({ userId, data: workspace, revision: 1 })
        .onConflictDoNothing()
        .returning({ userId: devflowWorkspacesTable.userId });
      if (!inserted) throw new WorkspaceConflictError('Your cloud workspace changed during import.');
    }

    const importedCompletions = completionRows(userId, workspace, undefined, { importing: true });
    if (importedCompletions.length) await tx.insert(devflowCompletionHistoryTable).values(importedCompletions);
  });
}

