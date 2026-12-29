import clsx from 'clsx';
import {
  ArrowLeft,
  Check,
  CircleAlert,
  CircleDashed,
  Download,
  EllipsisVertical,
  Keyboard,
  LoaderCircle,
  Play,
  Redo2,
  Square,
  Undo2,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { serializeDocument } from '@/domain/migrations';
import { downloadText, toFileName } from '@/lib/download';
import { Button, IconButton, buttonClass } from '@/ui/button';
import { Kbd } from '@/ui/display';
import { Menu } from '@/ui/menu';
import { Tooltip } from '@/ui/tooltip';
import { useIsRunning } from '../simulation/runStore';
import { useEditor, useEditorContext } from './editorContext';
import type { SaveStatus } from './editorStore';

const SAVE_ICON: Record<SaveStatus, { icon: LucideIcon; className?: string }> = {
  saved: { icon: Check, className: 'text-success' },
  dirty: { icon: CircleDashed },
  saving: { icon: LoaderCircle, className: 'animate-spin' },
  error: { icon: CircleAlert, className: 'text-danger' },
  conflict: { icon: CircleAlert, className: 'text-warning' },
};

export function EditorHeader({ onShowShortcuts }: { onShowShortcuts: () => void }) {
  const { t } = useTranslation();
  const { store, toggleRun } = useEditorContext();
  const isRunning = useIsRunning();
  const name = useEditor((state) => state.name);
  const canUndo = useEditor((state) => state.past.length > 0);
  const canRedo = useEditor((state) => state.future.length > 0);

  const exportJson = () => {
    const document = store.getState().toDocument();
    downloadText(`${toFileName(document.name)}.flowcraft.json`, serializeDocument(document));
  };

  return (
    <header className="flex h-13 shrink-0 items-center gap-1 border-b border-line bg-surface px-2 sm:gap-2 sm:px-3">
      <Tooltip label={t('editor.back')}>
        <Link
          to="/"
          aria-label={t('editor.back')}
          className={clsx(buttonClass({ variant: 'ghost' }), 'size-8 px-0!')}
        >
          <ArrowLeft size={17} aria-hidden className="flip-rtl" />
        </Link>
      </Tooltip>
      <h1 className="sr-only">{name}</h1>
      <input
        dir="auto"
        aria-label={t('editor.nameLabel')}
        value={name}
        maxLength={120}
        disabled={isRunning}
        placeholder={t('common.untitled')}
        onChange={(event) => store.getState().rename(event.target.value)}
        onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
        className="field-sizing-content h-8 min-w-20 shrink truncate rounded-md border border-transparent bg-transparent px-2 font-medium hover:border-line focus:border-line-strong sm:max-w-80"
      />
      <SaveIndicator />

      <div className="ms-auto flex items-center gap-0.5 sm:gap-1">
        <IconButton
          icon={Undo2}
          iconClassName="flip-rtl"
          label={t('common.undo')}
          shortcut={<Kbd>Ctrl Z</Kbd>}
          disabled={!canUndo || isRunning}
          onClick={() => store.getState().undo()}
        />
        <IconButton
          icon={Redo2}
          iconClassName="flip-rtl"
          label={t('common.redo')}
          shortcut={<Kbd>Ctrl Shift Z</Kbd>}
          disabled={!canRedo || isRunning}
          onClick={() => store.getState().redo()}
        />
        <Menu
          trigger={
            <button
              type="button"
              aria-label={t('common.moreActions', { name })}
              className={clsx(buttonClass({ variant: 'ghost' }), 'size-8 px-0!')}
            >
              <EllipsisVertical size={16} aria-hidden />
            </button>
          }
          groups={[
            [{ label: t('common.export'), icon: Download, onSelect: exportJson }],
            [
              {
                label: t('editor.shortcuts'),
                icon: Keyboard,
                shortcut: <Kbd>?</Kbd>,
                onSelect: onShowShortcuts,
              },
            ],
          ]}
        />
        <Tooltip label={t('app.simulatedNote')} shortcut={<Kbd>Ctrl ↵</Kbd>}>
          <Button
            variant={isRunning ? 'secondary' : 'primary'}
            icon={isRunning ? Square : Play}
            onClick={toggleRun}
            className="ms-1 min-w-22"
          >
            {t(isRunning ? 'editor.stop' : 'editor.run')}
          </Button>
        </Tooltip>
      </div>
    </header>
  );
}

function SaveIndicator() {
  const { t } = useTranslation();
  const { autosave } = useEditorContext();
  const status = useEditor((state) => state.saveStatus);
  const { icon: Icon, className } = SAVE_ICON[status];
  return (
    <div className="flex items-center gap-2 text-xs text-faint">
      <span role="status" className="flex items-center gap-1.5 whitespace-nowrap">
        <Icon size={14} aria-hidden className={className} />
        <span className="max-md:sr-only">{t(`editor.saveStatus.${status}`)}</span>
      </span>
      {status === 'error' && (
        <Button
          size="sm"
          title={t('editor.saveErrorBody')}
          onClick={() => void autosave.current?.flush()}
        >
          {t('common.retry')}
        </Button>
      )}
    </div>
  );
}
