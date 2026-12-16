import { useState } from 'react';
import Modal from './Modal.jsx';
import { BLOCK_LENGTHS, LATE_END, dur, fmt, startOptions } from '../time.js';

export default function BlockDialog({ block, start, onSave, onRemove, onClose }) {
  const [name, setName] = useState(block?.name ?? '');
  const [from, setFrom] = useState(block?.start ?? start);
  const [len, setLen] = useState(block?.len ?? 30);
  const [done, setDone] = useState(!!block?.done);
  const lengths = BLOCK_LENGTHS.includes(len) ? BLOCK_LENGTHS : [...BLOCK_LENGTHS, len].sort((a, b) => a - b);

  const submit = (e) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    onSave({ name: n, start: from, len: Math.min(len, LATE_END - from), ...(block ? { done } : {}) });
  };

  return (
    <Modal onClose={onClose}>
      <form onSubmit={submit}>
        <h2>{block ? 'Edit block' : 'New block'}</h2>
        <label>What
          <input autoFocus required maxLength={40} placeholder="e.g. 1:1, standup" autoComplete="off"
            value={name} onChange={(e) => setName(e.target.value)} />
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
        {block && (
          <label className="chk"><input type="checkbox" checked={done} onChange={(e) => setDone(e.target.checked)} /> Done</label>
        )}
        <div className="acts">
          {block && <button type="button" className="del" onClick={onRemove}>Remove</button>}
          <button type="button" onClick={onClose}>Cancel</button>
          <button type="submit" className="pri">Save</button>
        </div>
      </form>
    </Modal>
  );
}
