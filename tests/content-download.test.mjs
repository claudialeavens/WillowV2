import test from 'node:test';
import assert from 'node:assert/strict';
import { buildContentSummary, summaryText, summaryPdfDefinition } from '../src/contentDownload.js';

test('downloads include today’s goal status, full reminders, edited actions, notes and every pin, restore formerly hidden actions and exclude other accounts', () => {
  const summary = buildContentSummary({ now: new Date(2026, 11, 2), userId: 'me',
    habit: { title: 'Movement', intention: 'Feel grounded', days: ['2026-12-2'], note: 'More energy', goals: [{ id: 'read', title: 'Read', days: [] }] },
    reminders: [{ title: 'Slow down', message: 'Take a quiet breath.' }],
    preferences: { dismissed: ['hidden'], custom: [{ id: 'one', text: 'Original', petal: 'Meaning & purpose' }, { id: 'two', text: 'Listen to music', petal: 'Joy & enjoyment' }, { id: 'hidden', text: 'Hidden content', petal: 'Joy & enjoyment' }], edits: { one: 'Envision each future path in full' }, notes: { one: 'A long personal note\nWith another line' } },
    rotation: { paused: true, itemId: 'one', pinnedIds: ['one', 'two'] },
    records: [{ id: 'other', user_id: 'someone-else', summary: {} }],
    reviewCache: { other: { items: [{ text: 'Private other account action', petal: 'Joy & enjoyment' }] } },
  });
  assert.deepEqual(summary.goals.map(goal => goal.completed), [true, false]);
  const text = summaryText(summary);
  for (const expected of ['Take a quiet breath.', 'Envision each future path in full [PRIMARY PIN]', 'Listen to music [PINNED]', 'A long personal note\nWith another line', '[x] Movement', '[ ] Read']) assert.ok(text.includes(expected), expected);
  assert.ok(text.includes('Hidden content'));
  assert.ok(!text.includes('Private other'));
  const definition = JSON.stringify(summaryPdfDefinition(summary));
  for (const expected of ['PRIMARY PIN', 'PINNED', 'Envision each future path in full', 'More energy']) assert.ok(definition.includes(expected));
});

test('empty summaries and legacy single pins remain downloadable', () => {
  const empty = buildContentSummary({});
  assert.match(summaryText(empty), /No petal actions saved yet/);
  const legacy = buildContentSummary({ preferences: { custom: [{ id: 'a', text: 'Rest', petal: 'Peace of mind' }] }, rotation: { paused: true, itemId: 'a' } });
  assert.match(summaryText(legacy), /Rest \[PRIMARY PIN\]/);
});

test('all notes are included once, including standalone, hidden, orphaned and rich-document-only notes, without truncation', () => {
  const longText = 'A complete long note. '.repeat(3000) + 'FINAL SENTINEL';
  const preferences = { dismissed: ['hidden'], custom: [{ id: 'hidden', text: 'Hidden action', petal: 'Joy & enjoyment' }],
    notes: { hidden: 'Hidden action note', 'note:standalone': longText, orphan: 'Unlinked note' },
    noteItems: { 'note:standalone': { id: 'note:standalone', text: 'Independent journal', petal: 'Peace of mind' } },
    noteDocuments: { 'rich-only': { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Rich document without plain cache' }] }] } },
  };
  const summary = buildContentSummary({ preferences });
  assert.equal(summary.notes.length, 4);
  assert.equal(summary.notes.find(note => note.id === 'note:standalone').note, longText);
  assert.equal(summary.notes.find(note => note.id === 'note:standalone').petal, 'Peace of mind');
  assert.equal(summary.notes.find(note => note.id === 'hidden').text, 'Hidden action');
  assert.equal(summaryText(summary).split('Hidden action note').length, 2);
  assert.ok(JSON.stringify(summaryPdfDefinition(summary)).includes('FINAL SENTINEL'));
});
