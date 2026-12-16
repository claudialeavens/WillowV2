import test from 'node:test';
import assert from 'node:assert/strict';
import { customNoteTitle, isNoteDocument, noteDocument, noteLink, noteTitle, saveRichNote } from '../src/richNotes.js';

test('plain notes migrate as literal text with blank lines and long content intact', () => {
  const text = 'My <script>literal text</script>\n\n' + 'Thoughts '.repeat(500);
  const doc = noteDocument(text);
  assert.ok(isNoteDocument(doc));
  assert.equal(doc.content[0].content[0].text, 'My <script>literal text</script>');
  assert.equal(doc.content[1].content, undefined);
  assert.equal(doc.content[2].content[0].text, 'Thoughts '.repeat(500));
});

test('rich notes keep formatting, plain previews, and action/category metadata together', () => {
  const doc = { type: 'doc', content: [{ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Plans', marks: [{ type: 'bold' }] }] }] };
  const item = { id: 'note:1', text: 'My journal', petal: 'Joy & enjoyment' };
  const saved = saveRichNote({ dismissed: ['hidden'], notes: { other: 'Keep me' } }, item, doc, 'Plans');
  assert.deepEqual(noteDocument(saved.notes[item.id], saved.noteDocuments[item.id]), doc);
  assert.equal(saved.notes.other, 'Keep me');
  assert.equal(saved.noteItems[item.id].petal, 'Joy & enjoyment');
  assert.deepEqual(saved.dismissed, ['hidden']);
  const cleared = saveRichNote(saved, item, { type: 'doc', content: [{ type: 'paragraph' }] }, '\n');
  assert.equal(cleared.notes[item.id], '');
  assert.equal(cleared.noteDocuments[item.id], undefined);
});

test('note links and stored documents reject executable links and unknown node types', () => {
  assert.equal(noteLink('example.com'), 'https://example.com/');
  assert.equal(noteLink('mailto:hello@example.com'), 'mailto:hello@example.com');
  assert.equal(noteLink('javascript:alert(1)'), null);
  assert.equal(noteLink(23), null);
  assert.equal(isNoteDocument({ type: 'doc', content: [{ type: 'script' }] }), false);
  assert.equal(isNoteDocument({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Link', marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }] }] }] }), false);
});

test('note headings use custom titles or the document first line, including legacy and cleared titles', () => {
  const item = { id: 'note:1', text: 'Personal note', petal: 'Meaning & purpose' };
  const preferences = { notes: { [item.id]: '  First line\nDetails' } };
  assert.equal(customNoteTitle(preferences, item), '');
  assert.equal(noteTitle(preferences, item), 'First line');
  const legacy = { ...item, text: 'Existing custom title' };
  assert.equal(noteTitle(preferences, legacy), legacy.text);
  const saved = saveRichNote(preferences, legacy, noteDocument(preferences.notes[item.id]), preferences.notes[item.id], 'My project');
  assert.equal(noteTitle(saved, legacy), 'My project');
  const cleared = saveRichNote(saved, legacy, noteDocument('Updated first line'), 'Updated first line', '');
  assert.equal(noteTitle(cleared, legacy), 'Updated first line');
  assert.equal(cleared.noteTitles[item.id], '');
});

test('an action note title stays separate from its action and retains other saved note titles', () => {
  const item = { id: 'action:1', text: 'Original action', petal: 'Joy & enjoyment' };
  const saved = saveRichNote({ noteTitles: { other: 'Keep this title' } }, item, noteDocument('My ideas'), 'My ideas', 'A note title');
  assert.equal(saved.noteItems[item.id].text, 'Original action');
  assert.equal(noteTitle(saved, item), 'A note title');
  assert.equal(saved.noteTitles.other, 'Keep this title');
});
