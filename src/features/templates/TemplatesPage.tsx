import { SearchX } from 'lucide-react';
import { Suspense, lazy, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { TEMPLATE_CATEGORIES, getTemplates, workflowFromTemplate } from '@/data/templates';
import type { Language } from '@/i18n';
import { matches, useSearchState } from '@/lib/useSearchState';
import { useTitle } from '@/lib/useTitle';
import { Button } from '@/ui/button';
import { Dialog } from '@/ui/dialog';
import { EmptyState, PageHeader, Skeleton, Tag } from '@/ui/display';
import { SearchInput } from '@/ui/field';
import { Segmented } from '@/ui/segmented';
import { GraphThumbnail } from '../workflows/GraphThumbnail';
import { useWorkflowActions } from '../workflows/useWorkflowActions';

const TemplatePreview = lazy(() => import('./TemplatePreview'));

export function TemplatesPage() {
  const { t, i18n } = useTranslation();
  const { open, isPending } = useWorkflowActions();
  const { values, set, clear } = useSearchState('q', 'category', 'preview');
  const templates = useMemo(() => getTemplates(i18n.language as Language), [i18n.language]);
  useTitle(t('templates.title'));

  const visible = templates.filter(
    (template) =>
      matches(values.q, template.name, template.description) &&
      (values.category === '' || template.category === values.category),
  );
  const preview = templates.find((template) => template.id === values.preview);

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 p-4 sm:p-8">
      <PageHeader title={t('templates.title')} subtitle={t('templates.subtitle')} />
      <div className="flex flex-wrap gap-3">
        <SearchInput
          label={t('templates.searchPlaceholder')}
          value={values.q}
          onChange={(value) => set('q', value)}
          className="min-w-52 flex-1 sm:max-w-sm"
        />
        <Segmented
          label={t('templates.categoryLabel')}
          value={values.category || 'all'}
          options={[
            { value: 'all', label: t('common.all') },
            ...TEMPLATE_CATEGORIES.map((value) => ({
              value,
              label: t(`templates.categories.${value}`),
            })),
          ]}
          onChange={(value) => set('category', value === 'all' ? '' : value)}
        />
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title={t('templates.noResults.title')}
          body={t('templates.noResults.body')}
        >
          <Button onClick={clear}>{t('common.clearFilters')}</Button>
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((template) => (
            <li
              key={template.id}
              className="flex flex-col rounded-lg border border-line bg-surface"
            >
              <GraphThumbnail
                graph={template.graph}
                className="h-36 w-full rounded-t-lg bg-canvas p-3"
              />
              <div className="flex flex-1 flex-col gap-1.5 border-t border-line p-4">
                <div className="flex items-center gap-2">
                  <h2 className="font-semibold">{template.name}</h2>
                  <Tag>{t(`templates.categories.${template.category}`)}</Tag>
                </div>
                <p className="flex-1 text-muted">{template.description}</p>
                <div className="mt-2 flex gap-2">
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={isPending}
                    aria-label={`${t('templates.use')}: ${template.name}`}
                    onClick={() => void open(workflowFromTemplate(template))}
                  >
                    {t('templates.use')}
                  </Button>
                  <Button
                    size="sm"
                    aria-label={`${t('templates.preview')}: ${template.name}`}
                    onClick={() => set('preview', template.id)}
                  >
                    {t('templates.preview')}
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {preview && (
        <Dialog
          open
          onOpenChange={() => set('preview', '')}
          title={preview.name}
          description={preview.description}
          className="max-w-5xl"
          footer={
            <Button
              variant="primary"
              disabled={isPending}
              onClick={() => void open(workflowFromTemplate(preview))}
            >
              {t('templates.use')}
            </Button>
          }
        >
          <div className="h-[min(26rem,55dvh)] overflow-hidden rounded-md border border-line bg-canvas">
            <Suspense fallback={<Skeleton className="h-full" />}>
              <TemplatePreview graph={preview.graph} label={preview.name} />
            </Suspense>
          </div>
        </Dialog>
      )}
    </div>
  );
}
