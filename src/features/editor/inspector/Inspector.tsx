import { CopyPlus, Trash2, Unlink } from 'lucide-react';
import { useMemo, type ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/shallow';
import { checkConnection } from '@/domain/graph';
import { availablePathsAt } from '@/domain/validation';
import { sourceHandlesOf, type NodeConfig } from '@/domain/workflow';
import { Button, IconButton } from '@/ui/button';
import { Field, Input } from '@/ui/field';
import { Select } from '@/ui/select';
import { useIsRunning } from '../../simulation/runStore';
import { KindIcon } from '../../workflows/KindIcon';
import { useEditor, useEditorContext } from '../editorContext';
import { toGraph, type FlowNode } from '../flow';
import type { useEditorCommands } from '../useEditorCommands';
import { useIssueText } from '../useIssueText';
import type { FormContext } from './fields';
import { CONFIG_FORMS } from './forms';

type Commands = ReturnType<typeof useEditorCommands>;

export function Inspector({ commands }: { commands: Commands }) {
  const { t } = useTranslation();
  const isRunning = useIsRunning();
  // Ids, not nodes: the panel must not render again on every pixel of a drag.
  const selectedIds = useEditor(
    useShallow((state) => state.nodes.flatMap((node) => (node.selected ? [node.id] : []))),
  );

  if (selectedIds.length === 0) return null;
  return (
    <div className="flex flex-col">
      {isRunning && (
        <p className="border-b border-line px-4 py-2 text-xs text-muted">
          {t('inspector.lockedWhileRunning')}
        </p>
      )}
      <fieldset disabled={isRunning} className="min-w-0 disabled:opacity-60">
        {selectedIds.length === 1 ? (
          <NodeForm key={selectedIds[0]} id={selectedIds[0]!} />
        ) : (
          <p className="p-4 font-medium">
            {t('inspector.multiple', { count: selectedIds.length })}
          </p>
        )}
        <div className="flex gap-2 border-t border-line p-4">
          <Button size="sm" icon={CopyPlus} onClick={commands.duplicate}>
            {t('common.duplicate')}
          </Button>
          <Button size="sm" icon={Trash2} onClick={commands.remove} className="hover:text-danger">
            {t('common.delete')}
          </Button>
        </div>
      </fieldset>
    </div>
  );
}

function NodeForm({ id }: { id: string }) {
  const { t } = useTranslation();
  const { store } = useEditorContext();
  const type = useEditor((state) => state.nodes.find((node) => node.id === id)?.type);
  const data = useEditor((state) => state.nodes.find((node) => node.id === id)?.data);
  const issues = useEditor((state) => state.issues);
  const issueText = useIssueText();

  const form = useMemo<FormContext>(() => {
    // `issues` is replaced with every change to the document, so it doubles as its version.
    const { nodes, edges } = store.getState();
    const own = issues.filter((issue) => issue.nodeId === id && issue.field);
    return {
      errorOf: (field) => {
        const issue = own.find((item) => item.field === field);
        return issue && issueText(issue);
      },
      variables: availablePathsAt(toGraph(nodes, edges), id),
    };
  }, [store, issues, id, issueText]);

  if (!type || !data) return null;
  const ConfigForm = CONFIG_FORMS[type] as ComponentType<{
    config: NodeConfig;
    form: FormContext;
    change: (field: string, changes: Partial<NodeConfig>) => void;
  }>;

  return (
    <>
      <div className="flex items-center gap-3 border-b border-line px-4 py-3">
        <KindIcon kind={type} />
        <div className="min-w-0">
          <h2 className="text-sm leading-5 font-semibold">{t(`nodes.${type}.name`)}</h2>
          <p className="text-xs text-faint">{t(`nodes.${type}.description`)}</p>
        </div>
      </div>
      <div className="flex flex-col gap-4 p-4">
        <Field label={t('inspector.name')} error={form.errorOf('name')}>
          {(aria) => (
            <Input
              {...aria}
              dir="auto"
              maxLength={80}
              value={data.name}
              onChange={(event) =>
                store.getState().updateNode(id, 'name', { name: event.target.value })
              }
            />
          )}
        </Field>
        <ConfigForm
          config={data.config}
          form={form}
          change={(field, config) => store.getState().updateNode(id, field, { config })}
        />
      </div>
      <Connections id={id} type={type} />
    </>
  );
}

/** The same connections the canvas shows, for people who cannot or do not want to drag. */
function Connections({ id, type }: { id: string; type: FlowNode['type'] }) {
  const { t } = useTranslation();
  const { store } = useEditorContext();
  const edges = useEditor((state) => state.edges);
  useEditor((state) => state.issues); // Names of other nodes may have changed.
  const handles = sourceHandlesOf(type);
  if (handles.length === 0) return null;

  const { nodes } = store.getState();
  const graph = toGraph(nodes, edges);
  const nameOf = (nodeId: string) => {
    const node = graph.nodes.find((item) => item.id === nodeId);
    return node ? node.name || t(`nodes.${node.kind}.name`) : '';
  };

  return (
    <section className="flex flex-col gap-3 border-t border-line p-4">
      <h3 className="text-xs font-medium text-muted">{t('inspector.connections')}</h3>
      {handles.map((sourceHandle) => {
        const targets = graph.nodes
          .filter((node) => !checkConnection(graph, { source: id, sourceHandle, target: node.id }))
          .map((node) => ({ value: node.id, label: nameOf(node.id) }));
        const label = t(`handles.${sourceHandle}`);
        return (
          <div key={sourceHandle} className="flex flex-col gap-1.5">
            <span className="text-xs text-faint">{label}</span>
            {graph.edges
              .filter((edge) => edge.source === id && edge.sourceHandle === sourceHandle)
              .map((edge) => (
                <div
                  key={edge.id}
                  className="flex items-center justify-between gap-2 rounded-md border border-line ps-2.5"
                >
                  <span className="truncate text-sm">{nameOf(edge.target)}</span>
                  <IconButton
                    icon={Unlink}
                    label={t('inspector.disconnect', { name: nameOf(edge.target) })}
                    onClick={() => store.getState().disconnect(edge.id)}
                  />
                </div>
              ))}
            {targets.length > 0 ? (
              <Select
                aria-label={`${label}: ${t('inspector.connectTo')}`}
                value={undefined}
                placeholder={t('inspector.connectTo')}
                options={targets}
                onChange={(target) =>
                  store.getState().connect({ source: id, sourceHandle, target })
                }
              />
            ) : (
              <p className="text-xs text-faint">{t('inspector.noTargets')}</p>
            )}
          </div>
        );
      })}
    </section>
  );
}
