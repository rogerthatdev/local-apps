import { useCallback, useEffect, useState } from 'react';

// Same storage keys as the single-file planner.
const KEY = 'dayplanner.v1';
const KEYS = { blocks: KEY, vibes: KEY + '.hl', todos: KEY + '.todo' };

const load = (k) => {
  try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; }
};

export function usePlanner(dayKey) {
  const [data, setData] = useState(() => ({
    blocks: load(KEYS.blocks),
    vibes: load(KEYS.vibes),
    todos: load(KEYS.todos),
  }));
  const [undo, setUndo] = useState(null);

  useEffect(() => {
    try {
      for (const [name, k] of Object.entries(KEYS)) localStorage.setItem(k, JSON.stringify(data[name]));
    } catch { /* storage full or blocked */ }
  }, [data]);

  const day = {
    blocks: data.blocks[dayKey] || [],
    vibes: data.vibes[dayKey] || [],
    todos: data.todos[dayKey] || [],
  };

  // update(kind, fn): fn gets today's list for that kind and returns the new list.
  const update = useCallback((kind, fn) => {
    setUndo({
      dayKey,
      blocks: data.blocks[dayKey] || [],
      vibes: data.vibes[dayKey] || [],
      todos: data.todos[dayKey] || [],
    });
    setData((d) => ({ ...d, [kind]: { ...d[kind], [dayKey]: fn(d[kind][dayKey] || []) } }));
  }, [data, dayKey]);

  const applyUndo = useCallback(() => {
    if (!undo) return null;
    setData((d) => ({
      blocks: { ...d.blocks, [undo.dayKey]: undo.blocks },
      vibes: { ...d.vibes, [undo.dayKey]: undo.vibes },
      todos: { ...d.todos, [undo.dayKey]: undo.todos },
    }));
    setUndo(null);
    return undo.dayKey;
  }, [undo]);

  return { day, update, canUndo: !!undo, applyUndo };
}
