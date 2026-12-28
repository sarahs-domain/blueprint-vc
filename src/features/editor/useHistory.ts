import { useCallback, useState } from "react";

const LIMIT = 100;

/**
 * Undo/redo history. `set` records a step; `replace` updates without recording
 * (used while dragging, after a single `checkpoint` at drag start).
 */
export function useHistory<T>(initial: T) {
  const [h, setH] = useState({ past: [] as T[], present: initial, future: [] as T[] });

  const set = useCallback((next: (p: T) => T) => {
    setH((s) => {
      const v = next(s.present);
      if (v === s.present) return s;
      return { past: [...s.past, s.present].slice(-LIMIT), present: v, future: [] };
    });
  }, []);

  const replace = useCallback((next: (p: T) => T) => setH((s) => ({ ...s, present: next(s.present) })), []);

  const checkpoint = useCallback(
    () => setH((s) => ({ past: [...s.past, s.present].slice(-LIMIT), present: s.present, future: [] })),
    [],
  );

  const undo = useCallback(
    () =>
      setH((s) =>
        s.past.length ? { past: s.past.slice(0, -1), present: s.past[s.past.length - 1]!, future: [s.present, ...s.future] } : s,
      ),
    [],
  );

  const redo = useCallback(
    () => setH((s) => (s.future.length ? { past: [...s.past, s.present], present: s.future[0]!, future: s.future.slice(1) } : s)),
    [],
  );

  return {
    present: h.present,
    set,
    replace,
    checkpoint,
    undo,
    redo,
    canUndo: h.past.length > 0,
    canRedo: h.future.length > 0,
  };
}
