import { createContext, useContext } from 'react';
import { createStore, useStore, type StoreApi } from 'zustand';
import type { Speed } from '@/data/preferences';
import type { WorkflowDocument } from '@/domain/workflow';
import { compile, createRun, runToEnd, step, stop } from '@/engine/engine';
import { createRecord } from '@/engine/record';
import type { ExecutionRecord, NodeStatus, RunState } from '@/engine/types';

/** Real time between two steps. This is pacing for the eye and has no effect on the result. */
const STEP_DELAY: Record<Exclude<Speed, 'instant'>, number> = { slow: 900, normal: 380, fast: 110 };

/** Just what the screen needs, so a stored record can be shown with the same components. */
type RunView = Pick<RunState, 'clock' | 'nodeStatuses' | 'edgeStates' | 'events'> & {
  status: RunState['status'];
};

export type RunStoreState = {
  run: RunView | null;
  start: (workflow: WorkflowDocument, speed: Speed) => boolean;
  stop: () => void;
  /** Removes the colours from the canvas but keeps the log. Called when the workflow changes. */
  clearMarks: () => void;
};
export type RunStore = StoreApi<RunStoreState>;

/**
 * Kept apart from the editor store on purpose. During a run this one changes several times a
 * second, and only the nodes whose own status changed should render again.
 */
export function createRunStore(onFinish: (record: ExecutionRecord) => void): RunStore {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let finish: ((state: RunState) => void) | undefined;
  let state: RunState | null = null;

  return createStore<RunStoreState>()((set) => {
    const show = (next: RunState) => {
      state = next;
      set({ run: next });
      if (next.status !== 'running') finish?.(next);
    };
    return {
      run: null,
      start: (workflow, speed) => {
        const compiled = compile(workflow);
        if (!compiled.ok) return false;
        const { plan } = compiled;
        const startedAt = new Date();
        clearTimeout(timer);
        finish = (final) => {
          finish = undefined;
          const record = createRecord(workflow, final, startedAt);
          if (record) onFinish(record);
        };
        if (speed === 'instant') {
          show(runToEnd(plan));
          return true;
        }
        const tick = () => {
          if (!state || state.status !== 'running') return;
          show(step(plan, state));
          timer = setTimeout(tick, STEP_DELAY[speed]);
        };
        show(createRun(plan));
        timer = setTimeout(tick, STEP_DELAY[speed] / 2);
        return true;
      },
      stop: () => {
        clearTimeout(timer);
        if (state?.status === 'running') show(stop(state));
      },
      clearMarks: () =>
        set(({ run }) =>
          run && run.status !== 'running'
            ? { run: { ...run, nodeStatuses: {}, edgeStates: {} } }
            : {},
        ),
    };
  });
}

/** Shows a finished run from the history. */
export function createRecordedRunStore(record: ExecutionRecord): RunStore {
  const branches = new Map(
    record.events.flatMap((event) =>
      event.code === 'CONDITION_EVALUATED' ? [[event.nodeId, event.params?.branch] as const] : [],
    ),
  );
  const edgeStates = Object.fromEntries(
    record.snapshot.edges.map((edge) => {
      const isTaken =
        ['succeeded', 'failed'].includes(record.nodeStatuses[edge.source] ?? '') &&
        record.nodeStatuses[edge.target] !== undefined &&
        (edge.sourceHandle === 'out' || branches.get(edge.source) === edge.sourceHandle);
      return [edge.id, isTaken ? ('taken' as const) : ('skipped' as const)];
    }),
  );
  return createStore<RunStoreState>()(() => ({
    run: {
      status: record.status,
      clock: record.virtualDuration,
      nodeStatuses: record.nodeStatuses,
      edgeStates,
      events: record.events,
    },
    start: () => false,
    stop: () => {},
    clearMarks: () => {},
  }));
}

export const RunStoreContext = createContext<RunStore | null>(null);

export function useRunStore(): RunStore {
  const store = useContext(RunStoreContext);
  if (!store) throw new Error('RunStoreContext is missing');
  return store;
}

export const useRun = <T>(selector: (state: RunStoreState) => T): T =>
  useStore(useRunStore(), selector);

export const useNodeStatus = (id: string): NodeStatus | undefined =>
  useRun((state) => state.run?.nodeStatuses[id]);

export const useIsRunning = () => useRun((state) => state.run?.status === 'running');
