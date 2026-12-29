import { useState } from 'react';
import type { WorkflowGraph } from '@/domain/workflow';
import { ReadonlyCanvas } from '../editor/ReadonlyCanvas';
import { RunStoreContext, createRunStore } from '../simulation/runStore';

export default function TemplatePreview(props: { graph: WorkflowGraph; label: string }) {
  const [idle] = useState(() => createRunStore(() => {}));
  return (
    <RunStoreContext value={idle}>
      <ReadonlyCanvas {...props} />
    </RunStoreContext>
  );
}
