import React, { useEffect, useState } from 'react';
import { ChevronRight, NotebookPen } from 'lucide-react';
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
    const onArchive = event => { if (active && event.detail?.userId === userId) setRecords(getLocalArchive(userId)); };
    window.addEventListener('willow-archive-updated', onArchive);
    return () => { active = false; window.removeEventListener('willow-archive-updated', onArchive); };
  }, [userId]);
  let cache = {};
  try { cache = JSON.parse(localStorage.getItem(`willow-petal-review-v1:${userId ?? 'guest'}`) ?? '{}'); } catch { /* Notes still resolve from saved action metadata. */ }
  const groups = groupPetalNotes(preferences, records, cache, userId);
  return <div className="menu-note-categories">
    {PETAL_NAMES.map(petal => ({ petal, items: groups.find(group => group.petal === petal)?.items ?? [] })).map(({ petal, items }) => <details className={`menu-note-category${items.length ? ' has-notes' : ''}`} key={petal}>
      <summary>{petal}<ChevronRight aria-hidden="true" /></summary>
      {items.map(item => <button type="button" key={item.id} title={`${item.text}\n${item.note}`} onClick={() => onSelect(item)}><span className="menu-note-title">{item.preview}</span></button>)}
      <button type="button" className="menu-create-note" disabled={loading} onClick={() => onSelect({ id: `note:${crypto.randomUUID()}`, text: 'Personal note', petal })}>+ Add note</button>
    </details>)}
    {!groups.length && <p role="status">{loading ? 'Loading your notes…' : 'No notes yet. Add a note to a petal action to find it here.'}</p>}
  </div>;
};

const NoteContents = ({ item, userId, onClose }) => {
  const { value: preferences, update, loading, status } = useTrackingRecord('petalRecommendations', userId, { dismissed: [] }, `willow-petal-recommendations:${userId ?? 'guest'}`);
  return <PetalActionNote initialOpen workspaceOnly item={item} preferences={preferences} onSave={update} disabled={loading} status={status} onWorkspaceClose={onClose} />;
};

export const MenuNotes = ({ userId, onChoose }) => {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  return <>
    <details className="menu-notes" onToggle={event => { if (event.target === event.currentTarget) setOpen(event.currentTarget.open); }}>
      <summary><NotebookPen aria-hidden="true" />My Notes</summary>
      {open && <NoteCategories userId={userId} onSelect={item => onChoose(() => setSelected(item))} />}
    </details>
    {selected && <NoteContents key={selected.id} item={selected} userId={userId} onClose={() => setSelected(null)} />}
  </>;
};
