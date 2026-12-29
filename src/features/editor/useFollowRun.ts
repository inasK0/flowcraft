import { useEffect } from 'react';
import { useRunStore } from '../simulation/runStore';

/** Keeps the running node in view. */
export function useFollowRun(ensureVisible: (nodeId: string) => void) {
  const runStore = useRunStore();
  useEffect(
    () =>
      runStore.subscribe(({ run }, previous) => {
        if (run === previous.run || run?.status !== 'running') return;
        const event = run.events.at(-1);
        if (event?.code === 'NODE_STARTED' && event.nodeId) ensureVisible(event.nodeId);
      }),
    [runStore, ensureVisible],
  );
}
