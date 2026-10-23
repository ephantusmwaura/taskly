export type Priority = 'Low' | 'Medium' | 'High' | 'Critical';

export type TaskStatus = 'Backlog' | 'In Progress' | 'Review' | 'Done';

export type Task = {
  id: string;
  title: string;
  description: string;
  projectId: string;
  priority: Priority;
  status: TaskStatus;
  dueDate?: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
};

export type Project = {
  id: string;
  name: string;
  color: string;
  createdAt: string;
};

export type WorkspaceData = {
  tasks: Task[];
  projects: Project[];
};

export type CompletionRecord = {
  id: string;
  taskId: string | null;
  title: string;
  projectName: string;
  priority: Priority;
  completedAt: string;
};

export type AuthUser = {
  id: string;
  username: string;
  email?: string;
  name?: string;
  profileImageUrl?: string;
  provider?: 'replit' | 'google' | 'guest';
};

