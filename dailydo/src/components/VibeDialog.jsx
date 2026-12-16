import { useState } from 'react';
import Modal from './Modal.jsx';
import { LATE_END, VIBES, VIBE_LENGTHS, dur, fmt, startOptions } from '../time.js';

export default function VibeDialog({ vibe, start, onSave, onRemove, onClose }) {
  const [kind, setKind] = useState(vibe?.vibe ?? VIBES[0].n);
  const [label, setLabel] = useState(vibe?.label ?? '');
  const [from, setFrom] = useState(vibe?.start ?? start);
  const [len, setLen] = useState(vibe?.len ?? VIBE_LENGTHS[0]);
  // Keep an existing odd length in the menu so editing doesn't silently change it.
  const lengths = VIBE_LENGTHS.includes(len) ? VIBE_LENGTHS : [...VIBE_LENGTHS, len].sort((a, b) => a - b);

  const submit = (e) => {
    e.preventDefault();
    onSave({ vibe: kind, label: label.trim(), start: from, len: Math.min(len, LATE_END - from) });
  };

  return (
    <Modal onClose={onClose}>
      <form onSubmit={submit}>
        <h2>{vibe ? 'Edit vibe' : 'New vibe'}</h2>
        <div className="vibes" role="group" aria-label="Vibe">
          {VIBES.map((v) => (
            <button key={v.n} type="button" style={{ '--c': v.c }} aria-pressed={v.n === kind} onClick={() => setKind(v.n)}>{v.n}</button>
          ))}
        </div>
        <label>Label (optional)
          <input maxLength={30} placeholder="Uses the vibe name" autoComplete="off" value={label} onChange={(e) => setLabel(e.target.value)} />
        </label>
        <div className="two">
          <label>Start
            <select value={from} onChange={(e) => setFrom(+e.target.value)}>
              {startOptions().map((m) => <option key={m} value={m}>{fmt(m)}</option>)}
            </select>
          </label>
          <label>Length
            <select value={len} onChange={(e) => setLen(+e.target.value)}>
              {lengths.map((n) => <option key={n} value={n}>{dur(n)}</option>)}
            </select>
          </label>
        </div>
        <div className="acts">
          {vibe && <button type="button" className="del" onClick={onRemove}>Remove</button>}
          <button type="button" onClick={onClose}>Cancel</button>
          <button type="submit" className="pri">Save</button>
        </div>
      </form>
    </Modal>
  );
}
