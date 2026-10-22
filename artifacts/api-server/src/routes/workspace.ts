import {
  GetDevflowWorkspaceResponse,
  ImportDevflowWorkspaceBody,
  SaveDevflowWorkspaceBody,
} from '@workspace/api-zod';
import { Router, type IRouter, type Request, type Response } from 'express';
import {
  getWorkspaceSnapshot,
  importUserWorkspace,
  type IncomingWorkspace,
  InvalidWorkspaceError,
  saveUserWorkspace,
  WorkspaceConflictError,
} from '../lib/workspace';

const router: IRouter = Router();

function requireUser(req: Request, res: Response): string | null {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: 'Sign in to access your workspace.' });
    return null;
  }
  return req.user.id;
}

router.get('/workspace', async (req: Request, res: Response): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  try {
    res.setHeader('Cache-Control', 'no-store');
    res.json(await getWorkspaceSnapshot(userId));
  } catch (error) {
    req.log.error({ error }, 'Could not load DevFlow workspace');
    res.status(500).json({ error: 'Your workspace could not be loaded. Please try again.' });
  }
});

router.put('/workspace', async (req: Request, res: Response): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const parsed = SaveDevflowWorkspaceBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Workspace data is invalid. Check task dates, titles, projects, and priorities.' });
    return;
  }
  try {
    const data = parsed.data;
    await saveUserWorkspace(
      userId,
      data.workspace as unknown as IncomingWorkspace,
      data.expectedRevision,
      data.resetHistory,
    );
    res.setHeader('Cache-Control', 'no-store');
    res.json(await getWorkspaceSnapshot(userId));
  } catch (error) {
    if (error instanceof WorkspaceConflictError) {
      res.status(409).json({ error: error.message });
      return;
    }
    if (error instanceof InvalidWorkspaceError) {
      res.status(400).json({ error: error.message });
      return;
    }
    req.log.error({ error }, 'Could not save DevFlow workspace');
    res.status(500).json({ error: 'Your changes could not be saved. Check your connection and retry.' });
  }
});

router.post('/workspace/import', async (req: Request, res: Response): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const parsed = ImportDevflowWorkspaceBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'The browser workspace is invalid and could not be imported.' });
    return;
  }
  try {
    await importUserWorkspace(userId, parsed.data.workspace as unknown as IncomingWorkspace);
    res.status(201).json(await getWorkspaceSnapshot(userId));
  } catch (error) {
    if (error instanceof WorkspaceConflictError) {
      res.status(409).json({ error: error.message });
      return;
    }
    if (error instanceof InvalidWorkspaceError) {
      res.status(400).json({ error: error.message });
      return;
    }
    req.log.error({ error }, 'Could not import browser workspace');
    res.status(500).json({ error: 'The browser workspace could not be imported. The original data is still on this device.' });
  }
});

export default router;
