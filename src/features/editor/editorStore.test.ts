import { NodeChangeset } from '@xyflow/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConflictError } from '@/data/api';
import { createWorkflow } from '@/domain/factory';
import type { WorkflowDocument } from '@/domain/workflow';
import { edge, node } from '@/test/graph';
import { createAutosave } from './autosave';
import { createEditorStore } from './editorStore';
import type { FlowNode } from './flow';

const document = () =>
  createWorkflow('Orders', {
    nodes: [node('start', 'start'), node('mail', 'notification'), node('end', 'end')],
    edges: [edge('start', 'mail'), edge('mail', 'end')],
  });
const setup = () => {
  const store = createEditorStore(document());
  return { store, state: () => store.getState() };
};
const moveTo = (id: string, x: number, dragging: boolean) =>
  new NodeChangeset<FlowNode>([{ type: 'position', id, position: { x, y: 0 }, dragging }]);

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('nodes and connections', () => {
  it('adds a node, selects it and connects it in one step', () => {
    const { state } = setup();
    state().select(['mail']);
    const from = { source: 'mail', sourceHandle: 'out' } as const;
    const id = state().addNode('delay', 'Wait', { x: 10, y: 20 }, from);
    expect(
      state()
        .selection()
        .nodes.map((item) => item.id),
    ).toEqual([id]);
    expect(state().edges.at(-1)).toMatchObject({ source: 'mail', target: id });
    state().undo();
    expect(state().toDocument()).toMatchObject({ nodes: { length: 3 }, edges: { length: 2 } });
  });

  it('refuses a loop and leaves the history alone', () => {
    const { state } = setup();
    state().disconnect(state().edges[0]!.id);
    const steps = state().past.length;
    expect(state().connect({ source: 'mail', sourceHandle: 'out', target: 'mail' })).toBe('SELF');
    expect(state().past).toHaveLength(steps);
  });

  it('deletes the selection together with its connections', () => {
    const { state } = setup();
    state().select(['mail']);
    expect(state().removeSelection()).toBe(1);
    expect(state().edges).toEqual([]);
    expect(state().issues.map((issue) => issue.code)).toContain('MISSING_OUTPUT');
    state().undo();
    expect(state().edges).toHaveLength(2);
    expect(state().issues).toEqual([]);
  });

  it('pastes a copy with new ids', () => {
    const { state } = setup();
    state().select(['start', 'mail']);
    state().insert(state().selection(), { x: 40, y: 40 });
    expect(state().nodes).toHaveLength(5);
    expect(new Set(state().nodes.map((item) => item.id)).size).toBe(5);
    expect(state().edges).toHaveLength(3);
  });
});

describe('undo and redo', () => {
  it('moves back and forth and drops the redo steps after a new change', () => {
    const { state } = setup();
    state().rename('A');
    vi.advanceTimersByTime(2_000);
    state().rename('B');
    state().undo();
    expect(state().name).toBe('A');
    state().redo();
    expect(state().name).toBe('B');
    state().undo();
    state().addNode('end', 'End', { x: 0, y: 0 });
    expect(state().future).toEqual([]);
  });

  it('merges quick edits of one field, but not of two fields', () => {
    const { state } = setup();
    for (const message of ['H', 'He', 'Hey'])
      state().updateNode('mail', 'message', { config: { message } });
    state().updateNode('mail', 'recipient', { config: { recipient: 'x' } });
    expect(state().past).toHaveLength(2);
  });

  it('records a whole drag as one step', () => {
    const { state } = setup();
    state().beginDrag();
    for (const x of [10, 20, 30]) state().onNodesChange(moveTo('mail', x, true));
    state().onNodesChange(moveTo('mail', 30, false));
    state().endDrag();
    expect(state().past).toHaveLength(1);
    state().undo();
    expect(state().nodes[1]!.position.x).toBe(0);
  });

  it('does not record a click that moved nothing', () => {
    const { state } = setup();
    state().beginDrag();
    state().endDrag();
    expect(state().past).toEqual([]);
    expect(state().changeCount).toBe(0);
  });

  it('leaves untouched nodes identical, so they do not render again', () => {
    const { state } = setup();
    const [before] = state().nodes;
    state().updateNode('mail', 'message', { config: { message: 'New' } });
    expect(state().nodes[0]).toBe(before);
  });
});

describe('auto-save', () => {
  const save = (saved: WorkflowDocument[]) =>
    vi.fn((doc: WorkflowDocument) => {
      const next = { ...doc, revision: doc.revision + 1 };
      saved.push(next);
      return Promise.resolve(next);
    });

  it('waits for a pause, then saves once', async () => {
    const { store, state } = setup();
    const saved: WorkflowDocument[] = [];
    const spy = save(saved);
    createAutosave(store, spy);
    state().rename('One');
    await vi.advanceTimersByTimeAsync(500);
    state().rename('Two');
    expect(state().saveStatus).toBe('dirty');
    await vi.advanceTimersByTimeAsync(799);
    expect(spy).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(saved.map((doc) => doc.name)).toEqual(['Two']);
    expect(state()).toMatchObject({ saveStatus: 'saved', meta: { revision: 1 } });
  });

  it('saves a change made during a save right after it, with the new revision', async () => {
    const { store, state } = setup();
    const seen: number[] = [];
    createAutosave(store, async (doc) => {
      seen.push(doc.revision);
      await new Promise((resolve) => setTimeout(resolve, 2_000));
      return { ...doc, revision: doc.revision + 1 };
    });
    state().rename('One');
    await vi.advanceTimersByTimeAsync(1_000);
    state().rename('Two');
    await vi.advanceTimersByTimeAsync(6_000);
    expect(seen).toEqual([0, 1]);
    expect(state().saveStatus).toBe('saved');
  });

  it('reports a failure and tries again with the next change', async () => {
    const { store, state } = setup();
    const spy = vi.fn((doc: WorkflowDocument) => Promise.resolve(doc));
    spy.mockRejectedValueOnce(new Error('Quota exceeded'));
    createAutosave(store, spy);
    state().rename('One');
    await vi.advanceTimersByTimeAsync(800);
    expect(state().saveStatus).toBe('error');
    state().rename('Two');
    await vi.advanceTimersByTimeAsync(800);
    expect(state().saveStatus).toBe('saved');
  });

  it('stops on a conflict until the user decides', async () => {
    const { store, state } = setup();
    const stored = { ...document(), name: 'Theirs', revision: 7 };
    const spy = vi.fn((doc: WorkflowDocument) =>
      doc.revision === 7
        ? Promise.resolve({ ...doc, revision: 8 })
        : Promise.reject(new ConflictError(stored)),
    );
    const autosave = createAutosave(store, spy);
    state().rename('Mine');
    await vi.advanceTimersByTimeAsync(800);
    expect(state()).toMatchObject({ saveStatus: 'conflict', conflict: { name: 'Theirs' } });
    await autosave.overwriteStored(stored);
    expect(state()).toMatchObject({ name: 'Mine', saveStatus: 'saved', meta: { revision: 8 } });
  });
});
