import { createContext, useContext } from 'react';
import { useStore } from 'zustand';
import type { Autosave } from './autosave';
import type { EditorState, EditorStore } from './editorStore';

type EditorContextValue = {
  store: EditorStore;
  /** Starts a run, or stops the one in progress. */
  toggleRun: () => void;
  autosave: { current: Autosave | null };
};

export const EditorContext = createContext<EditorContextValue | null>(null);

export function useEditorContext(): EditorContextValue {
  const context = useContext(EditorContext);
  if (!context) throw new Error('EditorContext is missing');
  return context;
}

/** Subscribes to one slice of the store. The component renders again only when that slice changes. */
export const useEditor = <T>(selector: (state: EditorState) => T): T =>
  useStore(useEditorContext().store, selector);
