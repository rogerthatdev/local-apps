import { useState } from 'react';
import { uid } from '../time.js';

function AddItem({ title, onAdd }) {
  const [text, setText] = useState('');
  return (
    <form className="addi" onSubmit={(e) => { e.preventDefault(); const t = text.trim(); if (t) { onAdd(t); setText(''); } }}>
      <input maxLength={60} placeholder="Add item" autoComplete="off" aria-label={`Add item to ${title}`}
        value={text} onChange={(e) => setText(e.target.value)} />
      <button aria-label="Add">+</button>
    </form>
  );
}

export default function TodoList({ groups, onChange }) {
  const [newGroup, setNewGroup] = useState('');
  const editItem = (gid, iid, patch) =>
    onChange((gs) => gs.map((g) => (g.id !== gid ? g : {
      ...g,
      items: patch === null ? g.items.filter((i) => i.id !== iid) : g.items.map((i) => (i.id === iid ? { ...i, ...patch } : i)),
    })));

  return (
    <section className="todo" aria-label="To do">
      {!groups.length && <p className="empty">No to-dos for this day yet. Start a project or list below.</p>}
      {groups.map((g) => (
        <div className="grp" key={g.id}>
          <h3>
            <span>{g.title}</span>
            <button className="x" aria-label={`Remove ${g.title}`} onClick={() => onChange((gs) => gs.filter((x) => x.id !== g.id))}>×</button>
          </h3>
          <ul>
            {g.items.map((i) => (
              <li key={i.id} className={i.done ? 'done' : ''}>
                <button className={'star' + (i.star ? ' on' : '')} aria-pressed={!!i.star} aria-label={`Star ${i.text}`}
                  onClick={() => editItem(g.id, i.id, { star: !i.star })}>*</button>
                <label>
                  <input type="checkbox" checked={!!i.done} onChange={(e) => editItem(g.id, i.id, { done: e.target.checked })} />
                  <span>{i.text}</span>
                </label>
                <button className="x" aria-label={`Remove ${i.text}`} onClick={() => editItem(g.id, i.id, null)}>×</button>
              </li>
            ))}
          </ul>
          <AddItem title={g.title}
            onAdd={(text) => onChange((gs) => gs.map((x) => (x.id === g.id ? { ...x, items: [...x.items, { id: uid('t'), text }] } : x)))} />
        </div>
      ))}
      <form className="addg" onSubmit={(e) => {
        e.preventDefault();
        const t = newGroup.trim();
        if (!t) return;
        onChange((gs) => [...gs, { id: uid('g'), title: t, items: [] }]);
        setNewGroup('');
      }}>
        <input maxLength={40} placeholder="New project or list" autoComplete="off" aria-label="New project or list"
          value={newGroup} onChange={(e) => setNewGroup(e.target.value)} />
        <button>Add</button>
      </form>
    </section>
  );
}
