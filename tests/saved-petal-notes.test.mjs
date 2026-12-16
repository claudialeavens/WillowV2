import test from 'node:test';
import assert from 'node:assert/strict';
import { groupPetalNotes } from '../src/savedPetalNotes.js';
import { reviewedPetalActionId } from '../src/archivePetalReview.js';

test('notes are grouped by category, including hidden actions, with complete note titles', () => {
  const preferences = {
    dismissed: ['meaning'],
    custom: [{ id: 'meaning', text: 'Envision future paths', petal: 'Meaning & purpose' }, { id: 'joy', text: 'Find time for music', petal: 'Joy & enjoyment' }],
    notes: { meaning: 'Compare each possibility with what matters most to me.', joy: 'Music', empty: '  ' },
  };
  const groups = groupPetalNotes(preferences, [], {}, null);
  assert.deepEqual(groups.map(group => group.petal), ['Joy & enjoyment', 'Meaning & purpose']);
  assert.equal(groups[0].items[0].preview, 'Music');
  assert.equal(groups[1].items[0].preview, preferences.notes.meaning);
  assert.equal(groups[1].items[0].id, 'meaning');
});

test('notes resolve earlier reviewed action IDs and saved action metadata across browsers', () => {
  const record = { id: 'conversation', user_id: null, messages: [] };
  const action = { text: 'Try a quiet evening walk', petal: 'Peace of mind' };
  const id = reviewedPetalActionId(record.id, action.text);
  const preferences = { dismissed: [], notes: { [id]: 'A quiet route near home.' } };
  assert.equal(groupPetalNotes(preferences, [record], { conversation: { items: [action] } }, null)[0].petal, 'Peace of mind');
  const metadata = { ...preferences, noteItems: { [id]: { ...action, id } } };
  assert.equal(groupPetalNotes(metadata, [], {}, null)[0].petal, 'Peace of mind');
});

test('legacy notes without cached actions remain available, without using another account’s records', () => {
  const records = [{ id: 'foreign', user_id: 'another-person', title: 'Private title', summary: { selection: 'Joy & enjoyment' } }];
  const groups = groupPetalNotes({ notes: { 'foreign:old': 'Quiet meditation' } }, records, {}, null);
  assert.equal(groups[0].petal, 'Peace of mind');
  assert.equal(groups[0].items[0].text, 'Saved note');
});


test('independent note titles stay complete and action notes use their first line', () => {
  const groups = groupPetalNotes({ notes: { 'note:1': 'Body text', action: 'App to do 4 go live:\nFurther details' }, noteItems: { 'note:1': { id: 'note:1', text: 'A complete title longer than four words', petal: 'Meaning & purpose' }, action: { id: 'action', text: 'An action', petal: 'Meaning & purpose' } } }, [], {}, null);
  assert.equal(groups[0].items[0].preview, 'A complete title longer than four words');
  assert.equal(groups[0].items[1].preview, 'App to do 4 go live:');
});

test('note titles sort numbers first in numeric order, then alphabetically without case differences', () => {
  const titles = ['Zebra', '10. Later', 'App AND "whole" clinic', '2. Movement', 'aApp to do’s 4 go live', '1. Start', 'apple', '2. Breathing'];
  const preferences = { notes: {}, noteItems: {} };
  for (const [index, title] of titles.entries()) {
    const id = `note:${index}`;
    preferences.notes[id] = 'Note body';
    preferences.noteItems[id] = { id, text: title, petal: 'Meaning & purpose' };
  }
  preferences.notes.action = '3. Action note\nFurther details';
  preferences.noteItems.action = { id: 'action', text: 'An action', petal: 'Meaning & purpose' };
  const [group] = groupPetalNotes(preferences, [], {}, null);
  assert.deepEqual(group.items.map(item => item.preview), [
    '1. Start', '2. Breathing', '2. Movement', '3. Action note', '10. Later',
    'aApp to do’s 4 go live', 'App AND "whole" clinic', 'apple', 'Zebra',
  ]);
  assert.deepEqual(Object.keys(preferences.notes), [...titles.map((_, index) => `note:${index}`), 'action']);
});

test('menu notes use and sort custom action-note titles and automatic first-line titles', () => {
  const preferences = { notes: { 'note:1': '2. Document heading\nBody', action: 'Original first line' },
    noteTitles: { action: '1. Custom heading' },
    noteItems: { 'note:1': { id: 'note:1', text: 'Personal note', petal: 'Meaning & purpose' }, action: { id: 'action', text: 'Original action', petal: 'Meaning & purpose' } } };
  const [group] = groupPetalNotes(preferences, [], {}, null);
  assert.deepEqual(group.items.map(item => item.preview), ['1. Custom heading', '2. Document heading']);
  assert.equal(group.items[0].text, 'Original action');
});
