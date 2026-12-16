import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import { Bold, Italic, Underline, Strikethrough, Heading1, Heading2, List, ListOrdered, ListChecks, Quote, Link, Undo2, Redo2, Maximize2, Minimize2, X } from 'lucide-react';
import { customNoteTitle, noteDocument, noteLink, saveRichNote } from './richNotes';
import { fitNoteWindow, moveNoteWindow, resizeNoteWindow } from './noteWindowSize';

const extensions = [StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: { openOnClick: false, defaultProtocol: 'https', isAllowedUri: value => !!noteLink(value), HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer' } } }), TaskList, TaskItem.configure({ nested: true })];

export default function NoteWorkspace({ item, preferences, onSave, onClose, status }) {
  const dialog = useRef(null);
  const [fullPage, setFullPage] = useState(true);
  const [windowRect, setWindowRect] = useState(null);
  const resizing = useRef(null);
  const moving = useRef(null);
  const [isMoving, setIsMoving] = useState(false);
  const startMove = event => {
    if (fullPage || event.button !== 0 || event.target.closest('button, input, a') || moving.current) return;
    event.preventDefault();
    const rect = dialog.current.getBoundingClientRect();
    moving.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId, rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height } };
    setIsMoving(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = event => {
    const drag = moving.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.preventDefault();
    setWindowRect(moveNoteWindow(drag.rect, event.clientX - drag.x, event.clientY - drag.y, window.innerWidth, window.innerHeight));
  };
  const endMove = event => {
    moving.current = null;
    setIsMoving(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };
  const moveWithKeys = event => {
    if (fullPage || event.target !== event.currentTarget || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const rect = dialog.current.getBoundingClientRect();
    const step = event.shiftKey ? 60 : 20;
    setWindowRect(moveNoteWindow(rect, event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0, event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0, window.innerWidth, window.innerHeight));
  };
  useEffect(() => {
    const fit = () => setWindowRect(rect => rect ? fitNoteWindow(rect, window.innerWidth, window.innerHeight) : null);
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  const startResize = (event, corner) => {
    if (event.button !== 0) return;
    event.preventDefault(); event.stopPropagation();
    const rect = dialog.current.getBoundingClientRect();
    resizing.current = { corner, x: event.clientX, y: event.clientY, rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height } };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const resize = event => {
    const drag = resizing.current;
    if (!drag) return;
    event.preventDefault();
    setFullPage(false);
    setWindowRect(resizeNoteWindow(drag.rect, drag.corner, event.clientX - drag.x, event.clientY - drag.y, window.innerWidth, window.innerHeight));
  };
  const endResize = event => {
    resizing.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };
  const [dirty, setDirty] = useState(false);
  const [title, setTitle] = useState(() => customNoteTitle(preferences, item));
  const [firstLine, setFirstLine] = useState(() => (preferences?.notes?.[item.id] ?? '').trim().split(/\r?\n/)[0]);
  const titleRef = useRef(title);
  const editorRef = useRef(null);
  const [linkDraft, setLinkDraft] = useState(null);
  const [linkError, setLinkError] = useState('');
  const initial = useRef(noteDocument(preferences?.notes?.[item.id], preferences?.noteDocuments?.[item.id]));
  const pending = useRef(null);
  const timer = useRef(null);
  const saveRef = useRef(onSave);
  saveRef.current = onSave;
  const itemRef = useRef(item);
  itemRef.current = item;
  titleRef.current = title;
  const persist = useCallback((updateState = true) => {
    clearTimeout(timer.current);
    const content = pending.current;
    if (!content) return;
    pending.current = null;
    saveRef.current(current => saveRichNote(current, itemRef.current, content.document, content.text, titleRef.current));
    if (updateState) setDirty(false);
  }, []);
  const queueSave = useCallback(editor => {
    const text = editor.getText({ blockSeparator: '\n' });
    pending.current = { document: editor.getJSON(), text };
    setFirstLine(text.trim().split(/\r?\n/)[0]);
    setDirty(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(persist, 700);
  }, [persist]);
  const editor = useEditor({
    extensions, content: initial.current, shouldRerenderOnTransaction: false,
    editorProps: { attributes: { role: 'textbox', 'aria-label': 'Your note', 'aria-multiline': 'true', class: 'note-page-content', spellcheck: 'true' }, handleKeyDown: (_view, event) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey || event.isComposing) return false;
      const key = event.key.toLowerCase();
      if (key === 's') { event.preventDefault(); persist(); return true; }
      const command = { b: 'toggleBold', u: 'toggleUnderline', i: 'toggleItalic' }[key];
      if (!command || !editorRef.current) return false;
      event.preventDefault();
      return editorRef.current.commands[command]();
    } },
    onUpdate: ({ editor }) => queueSave(editor),
  });
  editorRef.current = editor;
  const tools = useEditorState({ editor, selector: ({ editor }) => editor ? {
    bold: editor.isActive('bold'), italic: editor.isActive('italic'), underline: editor.isActive('underline'), strike: editor.isActive('strike'),
    h1: editor.isActive('heading', { level: 1 }), h2: editor.isActive('heading', { level: 2 }), bullet: editor.isActive('bulletList'), ordered: editor.isActive('orderedList'), task: editor.isActive('taskList'), quote: editor.isActive('blockquote'), link: editor.isActive('link'), undo: editor.can().undo(), redo: editor.can().redo(),
  } : {} });
  useEffect(() => {
    const frame = requestAnimationFrame(() => { dialog.current?.showModal(); editor?.commands.focus('start', { scrollIntoView: false }); });
    const flush = () => persist(false);
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('pagehide', flush); window.removeEventListener('beforeunload', flush); persist(false); };
  }, [editor, persist]);
  const close = () => {
    // Both close controls save a fresh editor snapshot, including changes made
    // immediately before closing, without waiting for the autosave debounce.
    if (editor) pending.current = { document: editor.getJSON(), text: editor.getText({ blockSeparator: '\n' }) };
    persist();
    dialog.current?.close();
  };
  const button = (label, Icon, run, active, disabled = false) => <button type="button" key={label} aria-label={label} title={label} aria-pressed={active} disabled={!editor || disabled} onClick={run}><Icon aria-hidden="true" /></button>;
  return createPortal(<dialog ref={dialog} className={`note-workspace${fullPage ? ' is-full-page' : ''}${isMoving ? ' is-moving' : ''}`} style={windowRect ? { ...windowRect, right: 'auto', bottom: 'auto', margin: 0 } : undefined} aria-labelledby="note-workspace-heading" onClose={event => { event.stopPropagation(); persist(); onClose(); }} onCancel={event => { event.stopPropagation(); persist(); }}>
    {['nw', 'ne', 'sw', 'se'].map(corner => <span key={corner} className={`note-resize-corner note-resize-${corner}`} aria-hidden="true" title="Drag to resize notes window" onPointerDown={event => startResize(event, corner)} onPointerMove={resize} onPointerUp={endResize} onPointerCancel={endResize} onLostPointerCapture={() => { resizing.current = null; }} />)}
    <header className="note-workspace-header" tabIndex={fullPage ? undefined : 0} title={fullPage ? undefined : 'Drag to move notes window; arrow keys also move it'} onPointerDown={startMove} onPointerMove={move} onPointerUp={endMove} onPointerCancel={endMove} onLostPointerCapture={() => { moving.current = null; setIsMoving(false); }} onKeyDown={moveWithKeys}><div><p id="note-workspace-heading">My Notes - {item.petal.replace(/\b[a-z]/g, letter => letter.toUpperCase())}</p><h2><input className="note-page-title" aria-label="Note title" value={title} placeholder={firstLine || 'Title'} title={title || firstLine || 'Title'} maxLength={150} onChange={event => { titleRef.current = event.target.value; setTitle(event.target.value); if (editor) queueSave(editor); }} /></h2></div><div className="note-workspace-window-controls"><button type="button" aria-label={fullPage ? 'Reduce note window' : 'Expand note window'} title={fullPage ? 'Reduce window' : 'Expand window'} onClick={() => { setWindowRect(null); setFullPage(value => !value); }}>{fullPage ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}</button><button type="button" aria-label="Close notes editor" onClick={close}><X aria-hidden="true" /></button></div></header>
    <div className="note-editor-toolbar" role="toolbar" aria-label="Note formatting">
      {button('Bold', Bold, () => editor.chain().focus().toggleBold().run(), tools?.bold)}
      {button('Italic', Italic, () => editor.chain().focus().toggleItalic().run(), tools?.italic)}
      {button('Underline', Underline, () => editor.chain().focus().toggleUnderline().run(), tools?.underline)}
      {button('Strikethrough', Strikethrough, () => editor.chain().focus().toggleStrike().run(), tools?.strike)}
      {button('Heading 1', Heading1, () => editor.chain().focus().toggleHeading({ level: 1 }).run(), tools?.h1)}
      {button('Heading 2', Heading2, () => editor.chain().focus().toggleHeading({ level: 2 }).run(), tools?.h2)}
      {button('Bullet list', List, () => editor.chain().focus().toggleBulletList().run(), tools?.bullet)}
      {button('Numbered list', ListOrdered, () => editor.chain().focus().toggleOrderedList().run(), tools?.ordered)}
      {button('Checklist', ListChecks, () => editor.chain().focus().toggleTaskList().run(), tools?.task)}
      {button('Quote', Quote, () => editor.chain().focus().toggleBlockquote().run(), tools?.quote)}
      {button('Add or edit link', Link, () => { setLinkError(''); setLinkDraft(editor.getAttributes('link').href ?? ''); }, tools?.link)}
      {button('Undo', Undo2, () => editor.chain().focus().undo().run(), undefined, !tools?.undo)}
      {button('Redo', Redo2, () => editor.chain().focus().redo().run(), undefined, !tools?.redo)}
    </div>
    {linkDraft !== null && <form className="note-link-form" onSubmit={event => {
      event.preventDefault();
      if (!linkDraft.trim()) { editor.chain().focus().extendMarkRange('link').unsetLink().run(); setLinkDraft(null); return; }
      const url = noteLink(linkDraft);
      if (!url) { setLinkError('Enter a website or email link.'); return; }
      editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run(); setLinkDraft(null);
    }}><label htmlFor="note-link-url">Link</label><input id="note-link-url" autoFocus value={linkDraft} onChange={event => setLinkDraft(event.target.value)} placeholder="https://…" /><button type="submit">Apply link</button><button type="button" onClick={() => setLinkDraft(null)}>Cancel</button>{linkError && <p role="alert">{linkError}</p>}<small>Leave empty to remove the link.</small></form>}
    <div className="note-paper"><EditorContent editor={editor} /></div>
    <footer className="note-workspace-footer"><span role="status">{dirty ? 'Saving…' : status || 'Saved'}</span><button type="button" onClick={close}>Save and close</button></footer>
  </dialog>, document.body);
}
