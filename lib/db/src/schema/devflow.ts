import { relations } from 'drizzle-orm';
import { index, integer, jsonb, pgTable, timestamp, varchar } from 'drizzle-orm/pg-core';
import { usersTable } from './auth';

export type StoredProject = {
  id: string;
  name: string;
  color: string;
  createdAt: string;
};

export type StoredTask = {
  id: string;
  title: string;
  description: string;
  projectId: string;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  status: 'Backlog' | 'In Progress' | 'Review' | 'Done';
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
};

export const devflowWorkspacesTable = pgTable('devflow_workspaces', {
  userId: varchar('user_id')
    .primaryKey()
    .references(() => usersTable.id, { onDelete: 'cascade' }),
  data: jsonb('data')
    .$type<{ projects: StoredProject[]; tasks: StoredTask[] }>()
    .notNull(),
  revision: integer('revision').notNull().default(0),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const devflowCompletionHistoryTable = pgTable(
  'devflow_completion_history',
  {
    id: varchar('id').primaryKey(),
    userId: varchar('user_id')
      .notNull()
      .references(() => usersTable.id, { onDelete: 'cascade' }),
    taskId: varchar('task_id'),
    title: varchar('title', { length: 120 }).notNull(),
    projectName: varchar('project_name', { length: 48 }).notNull(),
    priority: varchar('priority', { length: 16 }).notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }).notNull(),
  },
  (table) => [index('devflow_history_user_completed_idx').on(table.userId, table.completedAt)],
);

export const devflowWorkspacesRelations = relations(devflowWorkspacesTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [devflowWorkspacesTable.userId],
    references: [usersTable.id],
  }),
}));

export type DevflowWorkspace = typeof devflowWorkspacesTable.$inferSelect;
export type DevflowCompletionHistory = typeof devflowCompletionHistoryTable.$inferSelect;
