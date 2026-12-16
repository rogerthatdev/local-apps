import { useEffect, useState } from 'react';
import DayView from './components/DayView.jsx';
import TodoList from './components/TodoList.jsx';
import BlockDialog from './components/BlockDialog.jsx';
import VibeDialog from './components/VibeDialog.jsx';
import { usePlanner } from './usePlanner.js';
import { DOW, dur, keyOf, startOfDay, uid } from './time.js';

export default function App() {
  const [date, setDate] = useState(() => startOfDay(new Date()));
  const [vibeMode, setVibeMode] = useState(false);
  const [dialog, setDialog] = useState(null); // { type: 'block'|'vibe', item?, start? }
  const { day, update, canUndo, applyUndo } = usePlanner(keyOf(date));

  const shift = (n) => setDate((d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));

  useEffect(() => {
    const onKey = (e) => {
      if (dialog || e.target.matches('input,select,textarea')) return;
      if (e.key === 'ArrowLeft') shift(-1);
      if (e.key === 'ArrowRight') shift(1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [dialog]);

  const close = () => setDialog(null);
  const saveItem = (kind, prefix) => (fields) => {
    const item = dialog.item;
    update(kind, (list) => (item ? list.map((x) => (x.id === item.id ? { ...x, ...fields } : x)) : [...list, { id: uid(prefix), ...fields }]));
    close();
  };
  const removeItem = (kind) => () => {
    update(kind, (list) => list.filter((x) => x.id !== dialog.item.id));
    close();
  };

  const booked = day.blocks.reduce((s, b) => s + b.len, 0);

  return (
    <div className="wrap">
      <div className="book">
        <div className="coil" aria-hidden="true" />
        <header className="top">
          <h1>{DOW[date.getDay()]} {date.getMonth() + 1}/{date.getDate()}</h1>
          <div className="nav">
            <button aria-label="Previous day" onClick={() => shift(-1)}>‹</button>
            <button onClick={() => setDate(startOfDay(new Date()))}>Today</button>
            <button aria-label="Next day" onClick={() => shift(1)}>›</button>
          </div>
        </header>
        <div className="sub">
          <span>{day.blocks.length ? `${day.blocks.length} block${day.blocks.length > 1 ? 's' : ''} · ${dur(booked)} booked` : 'Nothing planned yet'}</span>
          {canUndo && (
            <button className="undo" onClick={() => {
              const k = applyUndo();
              if (k) { const [y, m, d] = k.split('-').map(Number); setDate(new Date(y, m - 1, d)); }
            }}>Undo</button>
          )}
          <div className="mode" role="group" aria-label="Edit mode">
            <button aria-pressed={!vibeMode} onClick={() => setVibeMode(false)}>Blocks</button>
            <button aria-pressed={vibeMode} onClick={() => setVibeMode(true)}>Vibes</button>
          </div>
        </div>

        <div className="cols">
          <div>
            <DayView date={date} blocks={day.blocks} vibes={day.vibes} vibeMode={vibeMode}
              onSlot={(m) => setDialog({ type: vibeMode ? 'vibe' : 'block', start: m })}
              onBlock={(b) => setDialog({ type: 'block', item: b })}
              onVibe={(v) => setDialog({ type: 'vibe', item: v })} />
            <p className="hint">Tap any time to add a block. Tap a block to edit, mark done or remove it. Switch to Vibes to paint a stretch of the day with a mood, like deep work or recharge. Your days are saved in this browser.</p>
          </div>
          <TodoList groups={day.todos} onChange={(fn) => update('todos', fn)} />
        </div>
      </div>

      {dialog?.type === 'block' && (
        <BlockDialog block={dialog.item} start={dialog.start} onClose={close}
          onSave={saveItem('blocks', 'b')} onRemove={removeItem('blocks')} />
      )}
      {dialog?.type === 'vibe' && (
        <VibeDialog vibe={dialog.item} start={dialog.start} onClose={close}
          onSave={saveItem('vibes', 'h')} onRemove={removeItem('vibes')} />
      )}
    </div>
  );
}
