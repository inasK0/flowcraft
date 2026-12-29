import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { createWorkflow } from '@/domain/factory';
import { parseDocument, serializeDocument } from '@/domain/migrations';
import type { WorkflowDocument } from '@/domain/workflow';
import { downloadText, toFileName } from '@/lib/download';
import { toast } from '@/ui/toast';
import { useSaveWorkflow } from './queries';

const MAX_FILE_BYTES = 2_000_000;

export function useWorkflowActions() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { mutateAsync: save, isPending } = useSaveWorkflow();

  const open = async (workflow: WorkflowDocument) => {
    const saved = await save(workflow);
    await navigate(`/workflows/${saved.id}`);
  };

  return {
    isPending,
    /** Saves a new workflow and opens it in the editor. */
    open,
    createBlank: () => open(createWorkflow(t('common.untitled'))),

    duplicate: async (workflow: WorkflowDocument) => {
      const name = t('common.copyName', { name: workflow.name }).slice(0, 120);
      await save(createWorkflow(name, structuredClone(workflow)));
      toast(t('dashboard.duplicated', { name }));
    },

    exportFile: (workflow: WorkflowDocument) =>
      downloadText(`${toFileName(workflow.name)}.flowcraft.json`, serializeDocument(workflow)),

    /** A file is untrusted input: it is checked in full, and always becomes a new workflow. */
    importFile: async (file: File) => {
      if (file.size > MAX_FILE_BYTES) {
        toast(t('importErrors.TOO_LARGE'), { tone: 'error' });
        return;
      }
      const result = parseDocument(await file.text());
      if (!result.ok) {
        const path = 'path' in result.error ? result.error.path : '';
        toast(t(`importErrors.${result.error.code}`, { path }), { tone: 'error' });
        return;
      }
      await open(createWorkflow(result.document.name, result.document));
      toast(t('dashboard.imported', { name: result.document.name }));
    },
  };
}
