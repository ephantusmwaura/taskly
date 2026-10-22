import type { Priority, Task, TaskStatus, Project } from '../types';

export const STATUSES: TaskStatus[];
export const PRIORITIES: Priority[];
export const PROJECT_COLORS: string[];
export function localDateKey(date?: Date): string;
export function isTaskOverdue(task: Task, now?: Date): boolean;
export function createTask(values: Partial<Task> & { title: string; projectId: string }, now?: string): Task;
export function changeTaskStatus(task: Task, status: TaskStatus, now?: string): Task;
export function filterTasks(tasks: Task[], filters?: { search?: string; status?: string; priority?: string; projectId?: string; sort?: string }): Task[];
export function getDashboardStats(tasks: Task[], projects: Project[], now?: Date): { all: number; done: number; activeProjects: number; overdue: number };
export function makeSampleData(): { tasks: Task[]; projects: Project[] };
