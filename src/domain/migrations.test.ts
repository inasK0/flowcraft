import { describe, expect, it } from 'vitest';
import { edge, node } from '@/test/graph';
import { cloneGraph, createWorkflow } from './factory';
import { migrateDocument, parseDocument, serializeDocument } from './migrations';

const document = createWorkflow('Orders', {
  nodes: [node('start', 'start'), node('end', 'end')],
  edges: [edge('start', 'end')],
});
const withChanges = (changes: object) => JSON.stringify({ ...document, ...changes });

describe('import and export', () => {
  it('gives back the same workflow after a round trip', () => {
    expect(parseDocument(serializeDocument(document))).toEqual({ ok: true, document });
  });

  it.each([
    ['broken JSON', '{', { code: 'INVALID_JSON' }],
    ['another kind of file', '{"name":"x"}', { code: 'NOT_A_WORKFLOW' }],
    ['a newer schema', withChanges({ schemaVersion: 99 }), { code: 'NEWER_VERSION', version: 99 }],
    ['a wrong type', withChanges({ name: 5 }), { code: 'INVALID_SHAPE', path: 'name' }],
    [
      'an edge to a missing node',
      withChanges({ edges: [edge('start', 'ghost')] }),
      { code: 'INVALID_SHAPE', path: 'edges.0' },
    ],
  ])('rejects %s', (_, text, error) => {
    expect(parseDocument(text)).toEqual({ ok: false, error });
  });
});

it('upgrades old documents one version at a time', () => {
  const upgraded = migrateDocument(
    { schemaVersion: 1, title: 'Old' },
    {
      1: ({ title, ...rest }) => ({ ...rest, name: title ?? '' }),
      2: (doc) => ({ ...doc, tags: [] }),
    },
    3,
  );
  expect(upgraded).toEqual({ schemaVersion: 3, name: 'Old', tags: [] });
});

it('clones nodes with new ids and keeps the connections between them', () => {
  const copy = cloneGraph(document, { x: 40, y: 40 });
  expect(copy.nodes.map((item) => item.id)).not.toContain('start');
  expect(copy.edges[0]).toMatchObject({ source: copy.nodes[0]!.id, target: copy.nodes[1]!.id });
  expect(copy.nodes[0]!.position).toEqual({ x: 40, y: 40 });
});
