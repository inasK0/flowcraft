import clsx from 'clsx';
import { useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { NODE_KINDS, type NodeKind } from '@/domain/workflow';
import { SearchInput } from '@/ui/field';
import { useIsRunning } from '../simulation/runStore';
import { KindIcon } from '../workflows/KindIcon';
import { DRAG_TYPE } from './Canvas';

type NodeLibraryProps = {
  onAdd: (kind: NodeKind) => void;
  searchRef?: Ref<HTMLInputElement>;
  className?: string;
};

export function NodeLibrary({ onAdd, searchRef, className }: NodeLibraryProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const isRunning = useIsRunning();
  const needle = query.trim().toLocaleLowerCase();
  const kinds = NODE_KINDS.filter((kind) =>
    `${t(`nodes.${kind}.name`)} ${t(`nodes.${kind}.description`)}`
      .toLocaleLowerCase()
      .includes(needle),
  );

  return (
    <div className={clsx('flex flex-col gap-3', className)}>
      <SearchInput
        ref={searchRef}
        label={t('editor.librarySearch')}
        value={query}
        onChange={setQuery}
      />
      <ul className="flex flex-col gap-0.5">
        {kinds.map((kind) => (
          <li key={kind}>
            {/* A button, so a click or Enter works wherever dragging does not. */}
            <button
              type="button"
              draggable={!isRunning}
              disabled={isRunning}
              onDragStart={(event) => {
                event.dataTransfer.setData(DRAG_TYPE, kind);
                event.dataTransfer.effectAllowed = 'copy';
              }}
              onClick={() => onAdd(kind)}
              className="flex w-full items-start gap-2.5 rounded-md p-2 text-start transition-colors duration-120 enabled:cursor-grab enabled:hover:bg-hover enabled:active:cursor-grabbing disabled:opacity-50"
            >
              <KindIcon kind={kind} />
              <span className="min-w-0">
                <span className="block text-sm leading-5 font-medium">
                  {t(`nodes.${kind}.name`)}
                </span>
                <span className="block text-xs text-faint">{t(`nodes.${kind}.description`)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {kinds.length === 0 && <p className="px-2 text-faint">{t('editor.libraryEmpty')}</p>}
      <p className="px-2 text-xs text-faint">{t('editor.libraryHint')}</p>
    </div>
  );
}
