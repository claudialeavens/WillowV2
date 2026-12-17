import test from 'node:test';
import assert from 'node:assert/strict';
import { flattenTracking, mergeTrackingEntries, snapshotTracking, trackingChanges, trackingValue } from '../src/trackingSyncData.js';

const apply = (base, before, after, kind, time, id) => mergeTrackingEntries(base, trackingChanges(before, after, kind, time, id));

test('tracking fields round-trip notes, rich documents, ordered goals, pins, and checkmarks', () => {
 for (const [kind, value] of [
  ['petalRecommendations', { dismissed: [], notes: { one: 'My note' }, noteDocuments: { one: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'My note' }] }] } }, custom: [{ id: 'action', text: 'Walk', petal: 'Joy & enjoyment' }] }],
  ['habit', { title: 'Walk', days: ['2026-12-16'], goals: [{ id: 'a', title: 'Stretch', days: ['2026-12-16'] }] }],
  ['petalRotation', { itemId: 'a', paused: false, pinnedIds: ['a', 'b'] }],
  ['favouriteQuotes', ['one', 'two']], ['reminders', []], ['wellbeing', null],
 ]) assert.deepEqual(trackingValue(flattenTracking(value, kind)), value);
});

test('simultaneous edits to different notes preserve both devices and the newer edit wins on the same note', () => {
 const before = { dismissed: [], notes: { a: 'Original A', b: 'Original B' } };
 const base = snapshotTracking(before, 'petalRecommendations', 1, 'seed');
 const desktop = { ...before, notes: { ...before.notes, a: 'Desktop A' } };
 const mobile = { ...before, notes: { ...before.notes, b: 'Mobile B' } };
 let merged = apply(base, before, desktop, 'petalRecommendations', 3, 'desktop');
 merged = apply(merged, before, mobile, 'petalRecommendations', 2, 'mobile');
 assert.deepEqual(trackingValue(merged).notes, { a: 'Desktop A', b: 'Mobile B' });
 merged = apply(merged, before, { ...before, notes: { ...before.notes, a: 'Older mobile A' } }, 'petalRecommendations', 2, 'mobile-a');
 assert.equal(trackingValue(merged).notes.a, 'Desktop A');
});

test('independent goal checks, pin changes, and note deletions do not overwrite unrelated fields', () => {
 const before = { title: 'Walk', days: [], goals: [{ id: 'a', title: 'Stretch', days: [] }, { id: 'b', title: 'Rest', days: [] }] };
 const base = snapshotTracking(before, 'habit', 1, 'seed');
 const one = structuredClone(before); one.goals[0].days.push('2026-12-16');
 const two = structuredClone(before); two.goals[1].days.push('2026-12-16');
 const merged = apply(apply(base, before, one, 'habit', 2, 'desktop'), before, two, 'habit', 3, 'mobile');
 assert.deepEqual(trackingValue(merged).goals.map(goal => goal.days), [['2026-12-16'], ['2026-12-16']]);
 const pins = { itemId: 'a', paused: false, pinnedIds: ['a'] };
 const pinned = snapshotTracking(pins, 'petalRotation', 1, 'seed');
 const both = apply(apply(pinned, pins, { ...pins, pinnedIds: ['a', 'b'] }, 'petalRotation', 2, 'desktop'), pins, { ...pins, pinnedIds: ['a', 'c'] }, 'petalRotation', 3, 'mobile');
 assert.deepEqual(new Set(trackingValue(both).pinnedIds), new Set(['a', 'b', 'c']));
 const notes = { notes: { a: 'Delete', b: 'Keep' } };
 const deleted = apply(snapshotTracking(notes, 'petalRecommendations', 1, 'seed'), notes, { notes: { b: 'Keep' } }, 'petalRecommendations', 3, 'delete');
 assert.deepEqual(trackingValue(apply(deleted, notes, { notes: { a: 'Stale edit', b: 'Keep' } }, 'petalRecommendations', 2, 'stale')).notes, { b: 'Keep' });
});
