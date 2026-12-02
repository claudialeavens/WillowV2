import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, NotebookPen, X } from 'lucide-react';
import { getArchive, getLocalArchive } from './conversationStore';
import { useTrackingRecord } from './useTrackingRecord';
import { groupPetalNotes } from './savedPetalNotes';
import { PETAL_NAMES } from './petalRecommendations';
import { PetalActionNote } from './PetalActionNote';

const NoteCategories = ({ userId, onSelect }) => {
  const { value: preferences, loading } = useTrackingRecord('petalRecommendations', userId, { dismissed: [] }, `willow-petal-recommendations:${userId ?? 'guest'}`);
  const [records, setRecords] = useState(() => getLocalArchive(userId));
  useEffect(() => {
    let active = true;
    void getArchive(userId).then(archive => { if (active) setRecords(archive.records); }).catch(() => {});
    return () => { active = false; };
  }, [userId]);
  let cache = {};
  try { cache = JSON.parse(localStorage.getItem(`willow-petal-review-v1:${userId ?? 'guest'}`) ?? '{}'); } catch { /* Notes still resolve from saved action metadata. */ }
  const groups = groupPetalNotes(preferences, records, cache, userId);
  return <div className="menu-note-categories">
    {PETAL_NAMES.map(petal => ({ petal, items: groups.find(group => group.petal === petal)?.items ?? [] })).map(({ petal, items }) => <details className={`menu-note-category${items.length ? ' has-notes' : ''}`} key={petal}>
      <summary>{petal}<ChevronRight aria-hidden="true" /></summary>
      {items.map(item => <button type="button" key={item.id} title={`${item.text}\n${item.note}`} onClick={() => onSelect(item)}>{item.preview}</button>)}
      <button type="button" className="menu-create-note" disabled={loading} onClick={() => onSelect({ id: `note:${crypto.randomUUID()}`, text: 'Personal note', petal })}>+ Add note</button>
    </details>)}
    {!groups.length && <p role="status">{loading ? 'Loading your notes…' : 'No notes yet. Add a note to a petal action to find it here.'}</p>}
  </div>;
};

const NoteContents = ({ item, userId }) => {
  const { value: preferences, update, loading, status } = useTrackingRecord('petalRecommendations', userId, { dismissed: [] }, `willow-petal-recommendations:${userId ?? 'guest'}`);
  return <><h2 id="menu-note-heading">{item.petal}</h2><p>{item.text}</p><PetalActionNote initialOpen item={item} preferences={preferences} onSave={update} disabled={loading} status={status} /></>;
};

export const MenuNotes = ({ userId, onChoose }) => {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const dialog = useRef(null);
  useEffect(() => { if (selected) dialog.current?.showModal(); }, [selected]);
  return <>
    <details className="menu-notes" onToggle={event => { if (event.target === event.currentTarget) setOpen(event.currentTarget.open); }}>
      <summary><NotebookPen aria-hidden="true" />My Notes</summary>
      {open && <NoteCategories userId={userId} onSelect={item => onChoose(() => setSelected(item))} />}
    </details>
    {createPortal(<dialog ref={dialog} className="whole-self-dialog menu-note-dialog" aria-labelledby="menu-note-heading" onClose={() => setSelected(null)} onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      {selected && <div className="whole-self-dialog-content"><button type="button" className="whole-self-close" aria-label="Close note" onClick={() => dialog.current?.close()} autoFocus><X aria-hidden="true" /></button><NoteContents key={selected.id} item={selected} userId={userId} /></div>}
    </dialog>, document.body)}
  </>;
};
