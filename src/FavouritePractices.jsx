import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Leaf, Plus, SquarePen, X } from 'lucide-react';
import { useTrackingRecord } from './useTrackingRecord';
import { practiceFileType, practiceLink } from './savedPracticeData';
import { loadPracticeFile, removePracticeFile, savePracticeFile } from './practiceFiles';

const emptyDraft = () => ({ label: '', kind: 'link', url: '', html: '' });

const PracticePlayback = ({ item, userId }) => {
  const [media, setMedia] = useState({ loading: true });
  useEffect(() => {
    if (item.kind !== 'file') return;
    let active = true;
    let url;
    void loadPracticeFile(userId, item.id).then(file => {
      if (!active) return;
      if (!file) { setMedia({ error: 'This file is not on this device. Edit this practice to upload it here, or use a link.' }); return; }
      url = URL.createObjectURL(file);
      setMedia({ url });
    }).catch(() => { if (active) setMedia({ error: 'We couldn’t open this file. Edit the practice to upload it again.' }); });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [item.id, item.kind, userId]);
  if (item.kind === 'html') return <iframe title={item.label} srcDoc={item.html} sandbox="allow-scripts allow-presentation" allow="autoplay; fullscreen" referrerPolicy="no-referrer" />;
  if (media.error) return <p role="alert">{media.error}</p>;
  if (media.loading) return <p role="status">Opening your practice…</p>;
  const Player = item.mediaType === 'video' ? 'video' : 'audio';
  return <Player controls src={media.url} preload="metadata" onError={() => setMedia({ error: 'This browser couldn’t play that file. Try an MP3 or MP4, or add a link instead.' })} />;
};

export const FavouritePractices = ({ userId, children }) => {
  const { value: practices, update, loading, status } = useTrackingRecord('favouritePractices', userId, [], `willow-favourite-practices:${userId ?? 'guest'}`);
  const [draft, setDraft] = useState(null);
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [playing, setPlaying] = useState(null);
  const editor = useRef(null);
  const player = useRef(null);
  const savingRef = useRef(false);
  const editing = !!draft;
  useEffect(() => { if (editing) editor.current?.showModal(); }, [editing]);
  useEffect(() => { if (playing) player.current?.showModal(); }, [playing]);
  const edit = item => { setError(''); setFile(null); setDraft(item ? { ...item } : emptyDraft()); };
  const closeEditor = () => { if (!savingRef.current) editor.current?.close(); };
  const save = async event => {
    event.preventDefault();
    if (savingRef.current) return;
    const label = draft.label.trim();
    if (!label) { setError('Give your practice a label.'); return; }
    const id = draft.id ?? crypto.randomUUID();
    let item = { id, label, kind: draft.kind };
    if (draft.kind === 'link') {
      const url = practiceLink(draft.url);
      if (!url) { setError('Add a valid website link, starting with https:// or http://.'); return; }
      item.url = url;
    } else if (draft.kind === 'html') {
      if (!draft.html.trim()) { setError('Paste the HTML or embed code for your practice.'); return; }
      item.html = draft.html.trim();
    } else {
      if (!file && !draft.filename) { setError('Choose an audio or video file.'); return; }
      const mediaType = file ? practiceFileType(file) : draft.mediaType;
      if (!mediaType) { setError('Choose an audio or video file, such as MP3, M4A, WAV, or MP4.'); return; }
      if (file && (file.size === 0 || file.size > 100 * 1024 * 1024)) { setError('Choose a file between 1 byte and 100 MB, or use a link for larger files.'); return; }
      item = { ...item, filename: file?.name ?? draft.filename, mediaType };
    }
    savingRef.current = true;
    setSaving(true); setError('');
    try {
      if (file && item.kind === 'file') await savePracticeFile(userId, id, file);
      update(current => [item, ...current.filter(practice => practice.id !== id)]);
      if (draft.id && draft.filename && item.kind !== 'file') void removePracticeFile(userId, id).catch(() => {});
      editor.current?.close();
    } catch { setError('We couldn’t save that file on this device. Try a smaller file or add a link instead.'); }
    finally { savingRef.current = false; setSaving(false); }
  };
  const remove = () => {
    update(current => current.filter(item => item.id !== draft.id));
    if (draft.filename) void removePracticeFile(userId, draft.id).catch(() => {});
    closeEditor();
  };
  return <>
    {practices.map(item => <div className="favourite-practice-row" key={item.id}>
      {item.kind === 'link' ? <a className="favourite-practice-choice" href={item.url} target="_blank" rel="noopener noreferrer"><span className="break-choice-badge chat"><Leaf aria-hidden="true" /></span><span className="break-choice-label"><strong>{item.label}</strong><small>Your favourite practice · Opens in a new tab</small></span><ArrowRight aria-hidden="true" /></a>
        : <button type="button" className="favourite-practice-choice" onClick={() => setPlaying(item)}><span className="break-choice-badge chat"><Leaf aria-hidden="true" /></span><span className="break-choice-label"><strong>{item.label}</strong><small>{item.kind === 'file' ? 'Your practice · File saved on this device' : 'Your favourite practice'}</small></span><ArrowRight aria-hidden="true" /></button>}
      <button type="button" className="favourite-practice-edit" aria-label={`Edit ${item.label}`} onClick={() => edit(item)} disabled={loading}><SquarePen aria-hidden="true" /></button>
    </div>)}
    {children}
    <button type="button" className="favourite-practice-add" onClick={() => edit()} disabled={loading}><Plus aria-hidden="true" /><span>Add a favourite practice</span></button>
    <dialog className="favourite-practice-dialog" ref={editor} onClose={() => setDraft(null)} onCancel={event => { if (savingRef.current) event.preventDefault(); }} aria-labelledby="favourite-practice-editor-heading" onClick={event => { if (event.target === event.currentTarget) closeEditor(); }}>
      {draft && <form onSubmit={save}>
        <button type="button" className="favourite-practice-close" aria-label="Close practice editor" disabled={saving} onClick={closeEditor}><X aria-hidden="true" /></button>
        <h2 id="favourite-practice-editor-heading">{draft.id ? 'Edit your practice' : 'Add a favourite practice'}</h2>
        <label htmlFor="practice-label">Label</label><input id="practice-label" autoFocus required maxLength={100} value={draft.label} onChange={event => setDraft({ ...draft, label: event.target.value })} placeholder="e.g., My evening meditation" disabled={saving} />
        <label htmlFor="practice-kind">Add your practice as</label><select id="practice-kind" value={draft.kind} onChange={event => { setError(''); setFile(null); setDraft({ ...draft, kind: event.target.value }); }} disabled={saving}><option value="link">Website link</option><option value="file">Audio or video file</option><option value="html">HTML / embed code</option></select>
        {draft.kind === 'link' && <><label htmlFor="practice-url">Link</label><input id="practice-url" required maxLength={2048} value={draft.url ?? ''} onChange={event => setDraft({ ...draft, url: event.target.value })} placeholder="https://…" disabled={saving} /></>}
        {draft.kind === 'file' && <><label htmlFor="practice-file">Audio or video file</label><input id="practice-file" type="file" accept="audio/*,video/*,.mp3,.m4a,.wav,.ogg,.aac,.flac,.mp4,.webm,.mov" onChange={event => setFile(event.target.files?.[0] ?? null)} disabled={saving} />{draft.filename && !file && <p>Current file: {draft.filename}</p>}<p className="favourite-practice-hint">MP3, M4A, WAV, MP4, or other audio/video, up to 100 MB. Files stay in this browser on this device.</p></>}
        {draft.kind === 'html' && <><label htmlFor="practice-html">HTML / embed code</label><textarea id="practice-html" required maxLength={20000} rows={6} value={draft.html ?? ''} onChange={event => setDraft({ ...draft, html: event.target.value })} placeholder="Paste the embed code for your practice" disabled={saving} /></>}
        {error && <p role="alert">{error}</p>}
        <div className="favourite-practice-controls"><button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save practice'}</button><button type="button" disabled={saving} onClick={closeEditor}>Cancel</button>{draft.id && <button type="button" disabled={saving} onClick={remove}>Remove practice</button>}</div>
      </form>}
    </dialog>
    <dialog className="favourite-practice-dialog favourite-practice-player" ref={player} onClose={() => setPlaying(null)} aria-labelledby="favourite-practice-player-heading" onClick={event => { if (event.target === event.currentTarget) player.current?.close(); }}>
      {playing && <><button type="button" className="favourite-practice-close" aria-label="Close practice" autoFocus onClick={() => player.current?.close()}><X aria-hidden="true" /></button><h2 id="favourite-practice-player-heading">{playing.label}</h2><PracticePlayback key={playing.id} item={playing} userId={userId} /></>}
    </dialog>
    {!!practices.length && status && <p className="favourite-practice-hint" role="status">{status}</p>}
  </>;
};
