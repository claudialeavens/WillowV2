import React, { useId, useState } from 'react';

export const PetalActionNote = ({ item, preferences, onSave, disabled, status, initialOpen = false }) => {
  const note = preferences?.notes?.[item.id] ?? '';
  const [draft, setDraft] = useState(initialOpen && !note ? '' : null);
  const [expanded, setExpanded] = useState(initialOpen);
  const fieldId = useId();
  const noteId = useId();
  return <div className="petal-action-note">
    {draft === null ? <>
      {note ? <>
        <button type="button" className="petal-note-link" aria-expanded={expanded} aria-controls={noteId} onClick={() => { setExpanded(current => !current); }}>My notes</button>
        <div id={noteId} hidden={!expanded}>
          <p className="petal-saved-note">{note}</p>
          <button type="button" className="petal-note-link" disabled={disabled} onClick={() => setDraft(note)}>Edit note</button>
        </div>
      </> : <button type="button" className="petal-note-link" disabled={disabled} aria-label={`Add note: ${item.text}`} onClick={() => setDraft('')}>Add note</button>}
    </> : <form onSubmit={event => {
      event.preventDefault();
      if (disabled) return;
      onSave(current => ({ ...current, notes: { ...(current?.notes ?? {}), [item.id]: draft.trim() }, noteItems: { ...(current?.noteItems ?? {}), [item.id]: { id: item.id, text: item.text, petal: item.petal } } }));
      setDraft(null);
      setExpanded(false);
     
    }}>
      <label htmlFor={fieldId}>Your note</label>
      <textarea id={fieldId} value={draft} onChange={event => setDraft(event.target.value)} maxLength={2000} autoFocus />
      <div className="petal-note-controls"><button type="submit" disabled={disabled}>Save note</button><button type="button" onClick={() => { setDraft(null); }}>Cancel</button></div>
      {note && <small>Clear the text and save to remove this note.</small>}
    </form>}
    {status && <small role="status">{status}</small>}
  </div>;
};
