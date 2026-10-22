import { useCallback, useEffect, useRef, useState, type SetStateAction } from 'react';
import { makeSampleData } from '../lib/tasks.js';
import { clearLegacyWorkspace, loadLegacyWorkspace, type WorkspaceData } from '../lib/storage';
import type { Priority, Project, Task } from '../types';

export type CompletionRecord = {
  id: string;
  taskId: string | null;
  title: string;
  projectName: string;
  priority: Priority;
  completedAt: string;
};

type CloudTask = Omit<Task, 'dueDate' | 'completedAt'> & {
  dueDate: string | null;
  completedAt: string | null;
};

type CloudSnapshot = {
  projects: Project[];
  tasks: CloudTask[];
  completionHistory: CompletionRecord[];
  revision: number;
};

type SaveStatus = 'loading' | 'saved' | 'pending' | 'saving' | 'error';
type RemoteError = Error & { status?: number };

async function responseError(response: Response, fallback: string): Promise<RemoteError> {
  let message = fallback;
  try {
    const body = await response.json() as { error?: unknown };
    if (typeof body.error === 'string' && body.error.trim()) message = body.error;
  } catch {
    // The fallback is more useful than an HTML or empty proxy response.
  }
  return Object.assign(new Error(message), { status: response.status });
}

async function requestSnapshot(): Promise<CloudSnapshot> {
  const response = await fetch('/api/workspace', {
    credentials: 'same-origin',
    cache: 'no-store',
  });
  if (!response.ok) throw await responseError(response, 'Your cloud workspace could not be loaded.');
  return response.json() as Promise<CloudSnapshot>;
}

function toLocalWorkspace(snapshot: CloudSnapshot): WorkspaceData {
  return {
    projects: snapshot.projects,
    tasks: snapshot.tasks.map((task) => ({
      ...task,
      dueDate: task.dueDate ?? undefined,
      completedAt: task.completedAt ?? undefined,
    })),
  };
}

function toCloudWorkspace(workspace: WorkspaceData) {
  return {
    projects: workspace.projects,
    tasks: workspace.tasks.map((task) => ({
      ...task,
      dueDate: task.dueDate || null,
      completedAt: task.completedAt || null,
    })),
  };
}

export function useCloudWorkspace() {
  const [workspace, setWorkspace] = useState<WorkspaceData>({ projects: [], tasks: [] });
  const [completionHistory, setCompletionHistory] = useState<CompletionRecord[]>([]);
  const [revision, setRevision] = useState(0);
  const [bootState, setBootState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadError, setLoadError] = useState('');
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('loading');
  const [saveError, setSaveError] = useState('');
  const [conflict, setConflict] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [legacyWorkspace, setLegacyWorkspace] = useState<WorkspaceData | null>(null);
  const [legacyImportPrompt, setLegacyImportPrompt] = useState(false);
  const [legacyImporting, setLegacyImporting] = useState(false);
  const [legacyImportError, setLegacyImportError] = useState('');
  const [legacyNotice, setLegacyNotice] = useState('');
  const revisionRef = useRef(0);
  const generationRef = useRef(0);
  const dirtyRef = useRef(false);
  const savingRef = useRef(false);
  const resetHistoryRef = useRef(false);
  const syncInFlightRef = useRef(false);

  const applySnapshot = useCallback((snapshot: CloudSnapshot) => {
    generationRef.current += 1;
    revisionRef.current = snapshot.revision;
    dirtyRef.current = false;
    resetHistoryRef.current = false;
    setWorkspace(toLocalWorkspace(snapshot));
    setCompletionHistory(snapshot.completionHistory || []);
    setRevision(snapshot.revision);
    setDirty(false);
    setConflict(false);
    setSaveError('');
    setSaveStatus('saved');
  }, []);

  useEffect(() => {
    let cancelled = false;
    setBootState('loading');
    setLoadError('');
    setSaveStatus('loading');

    void (async () => {
      let localCopy: WorkspaceData | null = null;
      try {
        localCopy = loadLegacyWorkspace();
      } catch (error) {
        if (!cancelled) {
          setLegacyNotice(error instanceof Error
            ? `${error.message} The browser copy has not been changed.`
            : 'The browser copy could not be read and has not been changed.');
        }
      }
      const snapshot = await requestSnapshot();
      if (cancelled) return;
      setLegacyWorkspace(localCopy);
      applySnapshot(snapshot);

      const cloudIsEmpty = snapshot.projects.length === 0
        && snapshot.tasks.length === 0
        && snapshot.completionHistory.length === 0;
      if (cloudIsEmpty && localCopy) {
        setLegacyImportPrompt(true);
      } else if (cloudIsEmpty && snapshot.revision === 0) {
        const starter = makeSampleData() as WorkspaceData;
        generationRef.current += 1;
        dirtyRef.current = true;
        setWorkspace(starter);
        setDirty(true);
        setSaveStatus('pending');
      } else if (localCopy) {
        setLegacyNotice('A browser-only workspace was found on this device. It remains untouched; the signed-in cloud workspace is active.');
      }
      setBootState('ready');
    })().catch((error: unknown) => {
      if (cancelled) return;
      setLoadError(error instanceof Error ? error.message : 'Your cloud workspace could not be loaded.');
      setBootState('error');
      setSaveStatus('error');
    });

    return () => { cancelled = true; };
  }, [loadAttempt, applySnapshot]);

  const updateWorkspace = useCallback((
    update: SetStateAction<WorkspaceData>,
    options: { resetHistory?: boolean } = {},
  ) => {
    generationRef.current += 1;
    dirtyRef.current = true;
    if (options.resetHistory) resetHistoryRef.current = true;
    setSaveError('');
    setSaveStatus('pending');
    setDirty(true);
    setWorkspace(update);
  }, []);

  useEffect(() => {
    if (bootState !== 'ready' || !dirty || conflict) return;
    const timer = window.setTimeout(async () => {
      if (savingRef.current) return;
      const generation = generationRef.current;
      const submittedWorkspace = workspace;
      const resetHistory = resetHistoryRef.current;
      savingRef.current = true;
      setSaveStatus('saving');
      try {
        const response = await fetch('/api/workspace', {
          method: 'PUT',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            workspace: toCloudWorkspace(submittedWorkspace),
            expectedRevision: revisionRef.current,
            resetHistory,
          }),
        });
        if (response.status === 409) {
          const error = await responseError(response, 'This workspace changed in another browser.');
          setSaveError(`${error.message} Your edits remain on this device until you reload or download them.`);
          setConflict(true);
          setSaveStatus('error');
          return;
        }
        if (!response.ok) throw await responseError(response, 'Your changes could not be saved. Check your connection and retry.');
        const snapshot = await response.json() as CloudSnapshot;
        revisionRef.current = snapshot.revision;
        setRevision(snapshot.revision);
        setCompletionHistory(snapshot.completionHistory || []);
        if (generation === generationRef.current) {
          dirtyRef.current = false;
          resetHistoryRef.current = false;
          setWorkspace(toLocalWorkspace(snapshot));
          setDirty(false);
          setSaveError('');
          setSaveStatus('saved');
        } else {
          setDirty(true);
          setSaveStatus('pending');
          setRetryCount((current) => current + 1);
        }
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : 'Your changes could not be saved. Check your connection and retry.');
        setSaveStatus('error');
      } finally {
        savingRef.current = false;
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [workspace, bootState, dirty, conflict, retryCount]);

  const reloadCloud = useCallback(async () => {
    setSaveStatus('loading');
    try {
      const snapshot = await requestSnapshot();
      applySnapshot(snapshot);
      setBootState('ready');
      setLoadError('');
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'The latest cloud workspace could not be loaded.');
      setSaveStatus('error');
    }
  }, [applySnapshot]);

  useEffect(() => {
    if (bootState !== 'ready') return;
    let cancelled = false;
    const checkForChanges = async () => {
      if (cancelled || syncInFlightRef.current || document.visibilityState === 'hidden') return;
      syncInFlightRef.current = true;
      const localGeneration = generationRef.current;
      try {
        const snapshot = await requestSnapshot();
        if (cancelled || snapshot.revision <= revisionRef.current) return;
        if (dirtyRef.current || savingRef.current || localGeneration !== generationRef.current) {
          setSaveError('A newer cloud version exists. Your current edits are still here; reload the cloud version or download your edits.');
          setConflict(true);
          setSaveStatus('error');
          return;
        }
        applySnapshot(snapshot);
      } catch {
        // A background sync check must not interrupt editing; a later focus or poll retries it.
      } finally {
        syncInFlightRef.current = false;
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void checkForChanges();
    };
    window.addEventListener('focus', checkForChanges);
    document.addEventListener('visibilitychange', onVisibility);
    const interval = window.setInterval(() => void checkForChanges(), 30_000);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', checkForChanges);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(interval);
    };
  }, [bootState, applySnapshot]);

  const retrySave = useCallback(() => {
    setSaveError('');
    setSaveStatus('pending');
    setRetryCount((current) => current + 1);
  }, []);

  const importLegacy = useCallback(async () => {
    if (!legacyWorkspace || legacyImporting) return;
    setLegacyImporting(true);
    setLegacyImportError('');
    try {
      const response = await fetch('/api/workspace/import', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace: toCloudWorkspace(legacyWorkspace) }),
      });
      if (!response.ok) throw await responseError(response, 'The browser workspace could not be imported.');
      const snapshot = await response.json() as CloudSnapshot;
      applySnapshot(snapshot);
      setLegacyImportPrompt(false);
      try {
        clearLegacyWorkspace();
        setLegacyWorkspace(null);
        setLegacyNotice('');
      } catch {
        setLegacyNotice('Workspace imported. The local browser backup could not be cleared and is still available on this device.');
      }
    } catch (error) {
      setLegacyImportError(error instanceof Error ? error.message : 'The browser workspace could not be imported.');
    } finally {
      setLegacyImporting(false);
    }
  }, [legacyWorkspace, legacyImporting, applySnapshot]);

  const startWithSamples = useCallback(() => {
    setLegacyImportPrompt(false);
    if (legacyWorkspace) {
      setLegacyNotice('Your previous browser workspace remains on this device and was not imported.');
    }
    updateWorkspace(makeSampleData() as WorkspaceData, { resetHistory: true });
  }, [legacyWorkspace, updateWorkspace]);

  const dismissLegacyNotice = useCallback(() => setLegacyNotice(''), []);

  return {
    workspace,
    completionHistory,
    revision,
    bootState,
    loadError,
    reloadFromCloud: () => setLoadAttempt((current) => current + 1),
    saveStatus,
    saveError,
    conflict,
    dirty,
    retrySave,
    reloadCloud,
    updateWorkspace,
    legacyWorkspace,
    legacyImportPrompt,
    legacyImporting,
    legacyImportError,
    legacyNotice,
    dismissLegacyNotice,
    importLegacy,
    startWithSamples,
  };
}
