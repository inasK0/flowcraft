import { ConflictError } from '@/data/api';
import type { WorkflowDocument } from '@/domain/workflow';
import type { EditorStore } from './editorStore';

/**
 * Saves shortly after the last change. Saves never overlap: a change made while one is running
 * waits for it and is saved next, so an older version can never land on top of a newer one.
 */
export function createAutosave(
  store: EditorStore,
  save: (document: WorkflowDocument) => Promise<WorkflowDocument>,
  delay = 800,
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let savedCount = store.getState().changeCount;
  let current: Promise<void> | null = null;

  const isDirty = () => store.getState().changeCount !== savedCount;

  const attempt = async () => {
    const { changeCount, toDocument } = store.getState();
    store.setState({ saveStatus: 'saving' });
    try {
      const { id, revision, isSample, createdAt, updatedAt } = await save(toDocument());
      savedCount = changeCount;
      store.setState({
        meta: { id, revision, isSample, createdAt, updatedAt },
        saveStatus: isDirty() ? 'dirty' : 'saved',
      });
    } catch (error) {
      store.setState(
        error instanceof ConflictError
          ? { saveStatus: 'conflict', conflict: error.current }
          : { saveStatus: 'error' },
      );
    }
  };

  /** Saves now if there is anything to save. */
  const flush = async (): Promise<void> => {
    clearTimeout(timer);
    if (current) await current;
    if (!isDirty() || store.getState().saveStatus === 'conflict') return;
    current = attempt().finally(() => {
      current = null;
    });
    await current;
  };

  const unsubscribe = store.subscribe((state, previous) => {
    if (state.changeCount === previous.changeCount || state.saveStatus === 'conflict') return;
    if (state.saveStatus !== 'saving') store.setState({ saveStatus: 'dirty' });
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), delay);
  });

  return {
    flush,
    isDirty,
    /** Drops local changes in favour of the version that is in storage. */
    acceptStored(document: WorkflowDocument) {
      store.getState().load(document);
      savedCount = store.getState().changeCount;
    },
    /** Keeps the local version: it is saved as a successor of the one in storage. */
    overwriteStored(document: WorkflowDocument) {
      const { meta } = store.getState();
      store.setState({
        meta: { ...meta, revision: document.revision },
        conflict: null,
        saveStatus: 'dirty',
      });
      return flush();
    },
    dispose() {
      unsubscribe();
      return flush();
    },
  };
}

export type Autosave = ReturnType<typeof createAutosave>;
