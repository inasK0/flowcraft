import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/data';
import type { WorkflowDocument } from '@/domain/workflow';
import type { ExecutionRecord } from '@/engine/types';

const keys = {
  workflows: ['workflows'] as const,
  executions: ['executions'] as const,
};

export const useWorkflows = () =>
  useQuery({ queryKey: keys.workflows, queryFn: () => api.workflows.list() });

/** Never served from cache: an editor that starts from an old copy would hit a save conflict. */
export const useWorkflow = (id: string) =>
  useQuery({
    queryKey: [...keys.workflows, id],
    queryFn: () => api.workflows.get(id),
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

/** Pass `handlesErrors` when the caller shows failures itself, as the editor's save status does. */
export function useSaveWorkflow({ handlesErrors = false } = {}) {
  const client = useQueryClient();
  return useMutation({
    meta: { handlesErrors },
    mutationFn: (document: WorkflowDocument) => api.workflows.save(document),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.workflows, exact: true }),
  });
}

export function useRemoveWorkflow() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.workflows.remove(id),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.workflows, exact: true }),
  });
}

export const useExecutions = () =>
  useQuery({ queryKey: keys.executions, queryFn: () => api.executions.list() });

export const useExecution = (id: string) =>
  useQuery({ queryKey: [...keys.executions, id], queryFn: () => api.executions.get(id) });

export function useAddExecution() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (record: ExecutionRecord) => api.executions.add(record),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.executions }),
  });
}

export function useClearExecutions() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.executions.clear(),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.executions }),
  });
}
