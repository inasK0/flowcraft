import { useReactFlow, useViewportStore } from '@xyflow/react';
import { Maximize, Minus, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useFormatters } from '@/i18n/format';
import { IconButton } from '@/ui/button';
import { Kbd } from '@/ui/display';

export const FIT_OPTIONS = { padding: '6%', maxZoom: 1, duration: 260 } as const;

export function CanvasControls() {
  const { t } = useTranslation();
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  return (
    <div className="absolute start-3 bottom-3 z-10 flex items-center rounded-md border border-line bg-surface p-0.5 shadow-raised">
      <IconButton
        icon={Minus}
        label={t('editor.zoomOut')}
        tooltipSide="top"
        onClick={() => void zoomOut({ duration: 160 })}
      />
      <ZoomLevel />
      <IconButton
        icon={Plus}
        label={t('editor.zoomIn')}
        tooltipSide="top"
        onClick={() => void zoomIn({ duration: 160 })}
      />
      <IconButton
        icon={Maximize}
        label={t('editor.fitView')}
        shortcut={<Kbd>F</Kbd>}
        tooltipSide="top"
        onClick={() => void fitView(FIT_OPTIONS)}
      />
    </div>
  );
}

/** On its own, because it renders on every zoom step. */
function ZoomLevel() {
  const format = useFormatters();
  const percent = useViewportStore((state) => Math.round(state.transform[2] * 100));
  return (
    <span className="w-11 text-center text-xs text-muted tabular-nums">
      {format.percent(percent / 100)}
    </span>
  );
}
