import { useEffect, useRef } from 'react';

type Shortcut = {
  /** For example `mod+shift+z`. `mod` is Ctrl, or Cmd on a Mac. */
  keys: string;
  run: () => void;
  /** Also works while typing in a field. */
  inFields?: boolean;
};

/**
 * With an Arabic layout Ctrl+Z arrives as "ئ". When the key is not a Latin character, the physical
 * position is used instead, so shortcuts work in every keyboard layout.
 */
function keyOf(event: KeyboardEvent): string {
  if (/^[\x20-\x7e]$/.test(event.key) || event.key.length > 1) return event.key.toLowerCase();
  return event.code.replace(/^(Key|Digit)/, '').toLowerCase();
}

function combinationOf(event: KeyboardEvent): string {
  const key = keyOf(event);
  // "?" already implies Shift, and so do other symbols. Only letters and named keys spell it out.
  const needsShift = event.shiftKey && (key.length > 1 || /[a-z]/.test(key));
  return [(event.ctrlKey || event.metaKey) && 'mod', needsShift && 'shift', key]
    .filter(Boolean)
    .join('+');
}

export function useShortcuts(shortcuts: Shortcut[]) {
  const latest = useRef(shortcuts);
  useEffect(() => {
    latest.current = shortcuts;
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey) return;
      const target = event.target as HTMLElement;
      if (target.closest('[role=dialog],[role=alertdialog],[role=menu],[role=listbox]')) return;
      const isField = target.closest('input,textarea,select,[contenteditable=true]') !== null;
      const pressed = combinationOf(event);
      const match = latest.current.find(
        ({ keys, inFields }) => keys.split(' ').includes(pressed) && (inFields || !isField),
      );
      if (!match) return;
      event.preventDefault();
      event.stopPropagation();
      match.run();
    };
    // In the capture phase, because the canvas reacts to some of the same keys on its nodes.
    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, []);
}
