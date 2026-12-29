import { ReactFlowProvider, useNodesInitialized, useReactFlow } from '@xyflow/react';
import { FileQuestion, Play, Plus, SlidersHorizontal, TriangleAlert } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams, useSearchParams } from 'react-router';
import { PageFallback } from '@/app/Shell';
import { usePreferences } from '@/data/preferences';
import type { WorkflowDocument } from '@/domain/workflow';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { useShortcuts } from '@/lib/useShortcuts';
import { useTitle } from '@/lib/useTitle';
import { Button, buttonClass } from '@/ui/button';
import { Dialog } from '@/ui/dialog';
import { EmptyState } from '@/ui/display';
import { RunStoreContext, createRunStore, useIsRunning } from '../simulation/runStore';
import { useAddExecution, useSaveWorkflow, useWorkflow } from '../workflows/queries';
import { Canvas } from './Canvas';
import { FIT_OPTIONS } from './CanvasControls';
import { EditorHeader } from './EditorHeader';
import { NodeLibrary } from './NodeLibrary';
import { ResultsPanel, type PanelTab } from './ResultsPanel';
import { ShortcutsDialog } from './ShortcutsDialog';
import { createAutosave, type Autosave } from './autosave';
import { EditorContext, useEditor, useEditorContext } from './editorContext';
import { createEditorStore } from './editorStore';
import { Inspector } from './inspector/Inspector';
import { useEditorCommands } from './useEditorCommands';

export function EditorPage() {
  const { t } = useTranslation();
  const { workflowId = '' } = useParams();
  const { data: workflow, isPending, isError, refetch } = useWorkflow(workflowId);

  if (isPending) return <PageFallback />;
  if (isError) {
    return (
      <EmptyState icon={TriangleAlert} title={t('errors.title')} body={t('errors.storage')}>
        <Button onClick={() => void refetch()}>{t('common.retry')}</Button>
      </EmptyState>
    );
  }
  if (!workflow) {
    return (
      <EmptyState
        icon={FileQuestion}
        title={t('editor.notFound.title')}
        body={t('editor.notFound.body')}
      >
        <Link to="/" className={buttonClass({ variant: 'primary' })}>
          {t('errors.goHome')}
        </Link>
      </EmptyState>
    );
  }
  return (
    <ReactFlowProvider key={workflowId}>
      <Editor workflow={workflow} />
    </ReactFlowProvider>
  );
}

/** Creates the two stores, keeps them saved, and hands them to everything below. */
function Editor({ workflow }: { workflow: WorkflowDocument }) {
  const { mutateAsync: save } = useSaveWorkflow({ handlesErrors: true });
  const { mutate: addExecution } = useAddExecution();
  const [store] = useState(() => createEditorStore(workflow));
  const [runStore] = useState(() => createRunStore(addExecution));
  const autosave = useRef<Autosave | null>(null);
  const [panel, setPanel] = useState<{ tab: PanelTab; isOpen: boolean }>({
    tab: 'problems',
    isOpen: false,
  });

  useEffect(() => {
    const instance = createAutosave(store, save);
    autosave.current = instance;
    const onHide = () => document.visibilityState === 'hidden' && void instance.flush();
    const onLeave = (event: BeforeUnloadEvent) => {
      if (instance.isDirty()) event.preventDefault();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('beforeunload', onLeave);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('beforeunload', onLeave);
      runStore.getState().stop();
      void instance.dispose();
    };
  }, [store, runStore, save]);

  // The colours describe the workflow that ran. Once it changes in substance they would mislead.
  useEffect(
    () =>
      store.subscribe((state, previous) => {
        if (state.issues !== previous.issues) runStore.getState().clearMarks();
      }),
    [store, runStore],
  );

  const toggleRun = useCallback(() => {
    if (runStore.getState().run?.status === 'running') {
      runStore.getState().stop();
      return;
    }
    const started = runStore
      .getState()
      .start(store.getState().toDocument(), usePreferences.getState().speed);
    setPanel({ tab: started ? 'log' : 'problems', isOpen: true });
  }, [store, runStore]);

  const context = useMemo(() => ({ store, toggleRun, autosave }), [store, toggleRun]);
  return (
    <EditorContext value={context}>
      <RunStoreContext value={runStore}>
        <Workspace panel={panel} setPanel={setPanel} />
      </RunStoreContext>
    </EditorContext>
  );
}

type PanelState = { tab: PanelTab; isOpen: boolean };

function Workspace({
  panel,
  setPanel,
}: {
  panel: PanelState;
  setPanel: (panel: PanelState) => void;
}) {
  const { t } = useTranslation();
  const { store, toggleRun, autosave } = useEditorContext();
  const { fitView } = useReactFlow();
  const commands = useEditorCommands();
  const isWide = useMediaQuery('(min-width: 1024px)');
  const isRunning = useIsRunning();
  const isEmpty = useEditor((state) => state.nodes.length === 0);
  const hasSelection = useEditor((state) => state.nodes.some((node) => node.selected));
  const search = useRef<HTMLInputElement>(null);
  const [sheet, setSheet] = useState<'library' | 'inspector' | null>(null);
  const [showShortcuts, setShowShortcuts] = useState(false);
  useTitle(useEditor((state) => state.name));
  useRevealFromUrl(commands.reveal);

  const whenIdle = (run: () => void) => () => {
    if (!isRunning) run();
  };
  useShortcuts([
    { keys: 'mod+enter', run: toggleRun, inFields: true },
    { keys: 'mod+s', run: () => void autosave.current?.flush(), inFields: true },
    { keys: '/', run: () => (isWide ? search.current?.focus() : setSheet('library')) },
    { keys: '?', run: () => setShowShortcuts(true) },
    { keys: 'f', run: () => void fitView(FIT_OPTIONS) },
    { keys: 'mod+z', run: whenIdle(() => store.getState().undo()) },
    { keys: 'mod+shift+z mod+y', run: whenIdle(() => store.getState().redo()) },
    { keys: 'mod+c', run: commands.copy },
    { keys: 'mod+v', run: whenIdle(() => commands.paste()) },
    { keys: 'mod+d', run: whenIdle(commands.duplicate) },
    { keys: 'mod+a', run: commands.selectAll },
    { keys: 'delete backspace', run: whenIdle(commands.remove) },
  ]);

  return (
    <div className="flex h-dvh flex-col">
      <EditorHeader onShowShortcuts={() => setShowShortcuts(true)} />
      <div className="flex min-h-0 flex-1">
        {isWide && (
          <aside
            aria-label={t('editor.library')}
            className="w-64 shrink-0 overflow-y-auto border-e border-line bg-surface p-2.5"
          >
            <NodeLibrary onAdd={commands.add} searchRef={search} />
          </aside>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1">
            <Canvas commands={commands} />
            {isEmpty && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="pointer-events-auto rounded-lg border border-line bg-surface">
                  <EmptyState
                    icon={Play}
                    title={t('editor.empty.title')}
                    body={t('editor.empty.body')}
                    className="py-8!"
                  >
                    <Button variant="primary" icon={Plus} onClick={() => commands.add('start')}>
                      {t('editor.empty.action')}
                    </Button>
                  </EmptyState>
                </div>
              </div>
            )}
            {isWide && hasSelection && (
              // Over the canvas instead of beside it: opening it must not move the workflow.
              <aside
                id="inspector"
                aria-label={t('inspector.title')}
                className="absolute inset-y-0 end-0 z-10 w-80 animate-overlay overflow-y-auto border-s border-line bg-surface"
              >
                <Inspector commands={commands} />
              </aside>
            )}
            {!isWide && (
              <div className="absolute start-3 top-3 z-10 flex gap-2">
                <Button
                  size="sm"
                  icon={Plus}
                  disabled={isRunning}
                  onClick={() => setSheet('library')}
                >
                  {t('editor.addNode')}
                </Button>
                {hasSelection && (
                  <Button size="sm" icon={SlidersHorizontal} onClick={() => setSheet('inspector')}>
                    {t('inspector.title')}
                  </Button>
                )}
              </div>
            )}
          </div>
          <ResultsPanel
            tab={panel.tab}
            isOpen={panel.isOpen}
            onTabChange={(tab) => setPanel({ tab, isOpen: true })}
            onOpenChange={(isOpen) => setPanel({ ...panel, isOpen })}
            onReveal={commands.reveal}
          />
        </div>
      </div>

      <Dialog
        open={!isWide && sheet === 'library'}
        onOpenChange={() => setSheet(null)}
        title={t('editor.addNode')}
      >
        <NodeLibrary
          onAdd={(kind) => {
            commands.add(kind);
            setSheet(null);
          }}
        />
      </Dialog>
      <Dialog
        open={!isWide && sheet === 'inspector' && hasSelection}
        onOpenChange={() => setSheet(null)}
        title={t('inspector.title')}
      >
        <div className="-mx-5 -mb-5 border-t border-line">
          <Inspector commands={commands} />
        </div>
      </Dialog>
      <ShortcutsDialog open={showShortcuts} onOpenChange={setShowShortcuts} />
      <ConflictDialog />
    </div>
  );
}

/** Someone, usually the same person in a second tab, saved this workflow in the meantime. */
function ConflictDialog() {
  const { t } = useTranslation();
  const { autosave } = useEditorContext();
  const conflict = useEditor((state) => state.conflict);
  if (!conflict) return null;
  return (
    <Dialog
      open
      onOpenChange={() => {}}
      title={t('editor.conflictTitle')}
      footer={
        <>
          <Button onClick={() => void autosave.current?.overwriteStored(conflict)}>
            {t('editor.conflictOverwrite')}
          </Button>
          <Button variant="primary" onClick={() => autosave.current?.acceptStored(conflict)}>
            {t('editor.conflictReload')}
          </Button>
        </>
      }
    >
      <p className="text-muted">{t('editor.conflictBody')}</p>
    </Dialog>
  );
}

/** `?node=…` opens the editor at one node. The run history links to failed nodes this way. */
function useRevealFromUrl(reveal: (id: string) => void) {
  const [params, setParams] = useSearchParams();
  const isReady = useNodesInitialized();
  const nodeId = params.get('node');
  useEffect(() => {
    if (!isReady || !nodeId) return;
    reveal(nodeId);
    setParams({}, { replace: true });
  }, [isReady, nodeId, reveal, setParams]);
}
