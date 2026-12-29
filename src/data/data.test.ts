import { describe, expect, it } from 'vitest';
import { createWorkflow } from '@/domain/factory';
import { validateWorkflow } from '@/domain/validation';
import { execute } from '@/engine/record';
import { edge, node } from '@/test/graph';
import { ConflictError } from './api';
import { createLocalApi } from './localApi';
import { createSamples } from './samples';
import { getTemplates } from './templates';

const newApi = () => createLocalApi(`test-${crypto.randomUUID()}`);
const document = () =>
  createWorkflow('Orders', {
    nodes: [node('start', 'start'), node('end', 'end')],
    edges: [edge('start', 'end')],
  });

describe('workflow storage', () => {
  it('stores a workflow and reads it back', async () => {
    const api = newApi();
    const saved = await api.workflows.save(document());
    expect(saved.revision).toBe(1);
    expect(await api.workflows.get(saved.id)).toEqual(saved);
    expect(await api.workflows.list()).toEqual([saved]);
  });

  it('refuses to overwrite a newer version', async () => {
    const api = newApi();
    const original = await api.workflows.save(document());
    const other = await api.workflows.save({ ...original, name: 'Changed in another tab' });
    const attempt = api.workflows.save({ ...original, name: 'Mine' });
    await expect(attempt).rejects.toBeInstanceOf(ConflictError);
    expect(await api.workflows.get(original.id)).toEqual(other);
  });

  it('returns null for a workflow that does not exist or was removed', async () => {
    const api = newApi();
    const saved = await api.workflows.save(document());
    await api.workflows.remove(saved.id);
    expect(await api.workflows.get(saved.id)).toBeNull();
  });
});

describe('run storage', () => {
  it('stores records, newest first, and clears them', async () => {
    const api = newApi();
    const workflow = document();
    const first = execute(workflow, new Date('2026-01-01'))!;
    const second = execute(workflow, new Date('2026-01-02'))!;
    await api.executions.add(first);
    await api.executions.add(second);
    expect(await api.executions.list()).toEqual([second, first]);
    await api.executions.clear();
    expect(await api.executions.list()).toEqual([]);
  });

  it('keeps only the latest 200', async () => {
    const api = newApi();
    const run = execute(document(), new Date('2026-01-01'))!;
    for (let index = 0; index < 202; index += 1) {
      const startedAt = new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString();
      await api.executions.add({ ...run, id: `run-${index}`, startedAt });
    }
    const ids = (await api.executions.list()).map((item) => item.id);
    expect(ids).toHaveLength(200);
    expect(ids).not.toContain('run-0');
  });
});

describe.each(['en', 'ar'] as const)('templates in %s', (language) => {
  it.each(getTemplates(language).map((template) => [template.id, template] as const))(
    '%s is valid and runs to the end',
    (_, template) => {
      expect(validateWorkflow(template.graph)).toEqual([]);
      expect(execute(createWorkflow(template.name, template.graph))?.status).toBe('succeeded');
    },
  );
});

it('seeds samples once, with records made by the engine', async () => {
  const api = createLocalApi(`test-${crypto.randomUUID()}`, () => createSamples('en'));
  const workflows = await api.workflows.list();
  expect(workflows.map((item) => [item.name, item.isSample])).toEqual([
    ['Order processing', true],
    ['Lead qualification', true],
  ]);
  expect((await api.executions.list()).map((run) => run.status)).toEqual([
    'succeeded',
    'failed',
    'succeeded',
  ]);
});
