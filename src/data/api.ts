import type { ExecutionRecord } from '@/engine/types';
import type { WorkflowDocument } from '@/domain/workflow';

/**
 * The boundary between the app and wherever its data lives.
 *
 * Everything is asynchronous and `save` uses optimistic concurrency, exactly as it would against
 * a REST API. Moving to a real backend means writing one more implementation of this interface.
 */
export interface Api {
  workflows: {
    list(): Promise<WorkflowDocument[]>;
    get(id: string): Promise<WorkflowDocument | null>;
    /**
     * Stores the document and returns it with its new revision.
     * Throws ConflictError when the stored revision is not the one the caller started from.
     */
    save(document: WorkflowDocument): Promise<WorkflowDocument>;
    remove(id: string): Promise<void>;
  };
  executions: {
    list(): Promise<ExecutionRecord[]>;
    get(id: string): Promise<ExecutionRecord | null>;
    add(record: ExecutionRecord): Promise<void>;
    clear(): Promise<void>;
  };
}

export class ConflictError extends Error {
  override name = 'ConflictError';
  readonly current: WorkflowDocument;

  constructor(current: WorkflowDocument) {
    super('The workflow was changed somewhere else.');
    this.current = current;
  }
}
