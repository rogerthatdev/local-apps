import { useEffect, useState } from 'react';
import { DEFAULT_END, LATE_END, SLOT, START, VIBES, fmt, hourLabel, keyOf } from '../time.js';

const y = (m) => ((m - START) / 30) * SLOT;

function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export default function DayView({ date, blocks, vibes, vibeMode, onSlot, onBlock, onVibe }) {
  const now = useNow();
  const late = [...blocks, ...vibes].some((b) => b.start + b.len > DEFAULT_END);
  const end = late ? LATE_END : DEFAULT_END;

  const rows = [];
  for (let m = START; m < end; m += 30) rows.push(m);

  const nowMins = now.getHours() * 60 + now.getMinutes();
  const showNow = keyOf(now) === keyOf(date) && nowMins >= START && nowMins <= end;

  return (
    <div className={'day' + (vibeMode ? ' hl' : '')}>
      {rows.map((m) => (
        <div className="row" key={m}>
          <span className={'h' + (m % 60 ? ' half' : '')}>{m % 60 ? '' : hourLabel(m)}</span>
          <button className="slot" aria-label={`Add at ${fmt(m)}`} onClick={() => onSlot(m)}>+ {fmt(m)}</button>
        </div>
      ))}
      <div className="row" style={{ height: 20 }}><span className="h">{hourLabel(end)}</span></div>

      <div className="bands">
        {vibes.map((v) => {
          const p = VIBES.find((x) => x.n === v.vibe) || VIBES[0];
          const name = v.label || v.vibe;
          return (
            <button key={v.id} className="band" tabIndex={vibeMode ? 0 : -1}
              style={{ top: y(v.start), height: (v.len / 30) * SLOT, '--c': p.c }}
              aria-label={`${name} ${fmt(v.start)}`} onClick={() => vibeMode && onVibe(v)}>
              <span>{name}</span>
              <em>{fmt(v.start)}–{fmt(v.start + v.len)}</em>
            </button>
          );
        })}
      </div>

      <div className="blocks">
        {[...blocks].sort((a, b) => a.start - b.start).map((b) => (
          <button key={b.id} className={'blk' + (b.done ? ' done' : '')}
            style={{ top: y(b.start) + 1, height: Math.max((b.len / 30) * SLOT, SLOT) - 2 }}
            onClick={() => onBlock(b)}>
            <b>{b.name}</b>
            <small>{fmt(b.start)}–{fmt(b.start + b.len)}</small>
          </button>
        ))}
      </div>

      {showNow && <div className="now" style={{ top: y(nowMins) }} />}
    </div>
  );
}
