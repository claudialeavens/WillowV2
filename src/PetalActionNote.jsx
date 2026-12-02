import React, { lazy, Suspense, useState } from 'react';

const NoteWorkspace = lazy(() => import('./NoteWorkspace'));

export const PetalActionNote = ({ item, preferences, onSave, disabled, status, initialOpen = false, workspaceOnly = false, onWorkspaceClose }) => {
  const note = preferences?.notes?.[item.id] ?? '';
  const [open, setOpen] = useState(initialOpen);
  return <div className="petal-action-note">
    {!workspaceOnly && <button type="button" className="petal-note-link" disabled={disabled} aria-haspopup="dialog" aria-label={note ? undefined : `Add note: ${item.text}`} onClick={() => setOpen(true)}>{note ? 'My notes' : 'Add note'}</button>}
    {open && !disabled && <Suspense fallback={<p role="status">Opening your notes…</p>}><NoteWorkspace item={item} preferences={preferences} onSave={onSave} status={status} onClose={() => { setOpen(false); onWorkspaceClose?.(); }} /></Suspense>}
    {!workspaceOnly && status && <small role="status">{status}</small>}
  </div>;
};
