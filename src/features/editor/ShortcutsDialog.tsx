import { useTranslation } from 'react-i18next';
import { Dialog } from '@/ui/dialog';
import { Kbd } from '@/ui/display';

export function ShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const groups = [
    {
      title: t('shortcuts.groups.general'),
      rows: [
        [t('shortcuts.run'), 'Ctrl ↵'],
        [t('shortcuts.save'), 'Ctrl S'],
        [t('shortcuts.search'), '/'],
        [t('shortcuts.help'), '?'],
      ],
    },
    {
      title: t('shortcuts.groups.canvas'),
      rows: [
        [t('shortcuts.fit'), 'F'],
        [t('shortcuts.pan'), t('shortcuts.panKeys')],
        [t('shortcuts.zoom'), t('shortcuts.zoomKeys')],
        [t('shortcuts.multi'), t('shortcuts.multiKeys')],
        [t('shortcuts.move'), t('shortcuts.moveKeys')],
      ],
    },
    {
      title: t('shortcuts.groups.edit'),
      rows: [
        [t('common.undo'), 'Ctrl Z'],
        [t('common.redo'), 'Ctrl Shift Z'],
        [t('editor.context.copy'), 'Ctrl C'],
        [t('editor.context.paste'), 'Ctrl V'],
        [t('common.duplicate'), 'Ctrl D'],
        [t('editor.context.selectAll'), 'Ctrl A'],
        [t('shortcuts.delete'), 'Del'],
      ],
    },
  ];
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={t('shortcuts.title')}>
      <div className="flex flex-col gap-5">
        {groups.map(({ title, rows }) => (
          <section key={title}>
            <h3 className="mb-1 text-xs font-medium text-faint">{title}</h3>
            <dl>
              {rows.map(([label, keys]) => (
                <div
                  key={label}
                  className="flex items-center justify-between gap-4 border-b border-line py-1.5 last:border-b-0"
                >
                  <dt>{label}</dt>
                  <dd>
                    <Kbd>
                      <bdi>{keys}</bdi>
                    </Kbd>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Dialog>
  );
}
