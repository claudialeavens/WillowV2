import test from 'node:test';
import assert from 'node:assert/strict';
import { fitNoteWindow, moveNoteWindow, resizeNoteWindow } from '../src/noteWindowSize.js';

test('dragging any corner resizes while keeping the opposite corner anchored', () => {
  const rect = { left: 100, top: 100, width: 900, height: 700 };
  const nw = resizeNoteWindow(rect, 'nw', 150, 100, 1440, 1100);
  assert.deepEqual(nw, { left: 250, top: 200, width: 750, height: 600 });
  const ne = resizeNoteWindow(rect, 'ne', -150, 100, 1440, 1100);
  assert.deepEqual(ne, { left: 100, top: 200, width: 750, height: 600 });
  const sw = resizeNoteWindow(rect, 'sw', 150, -100, 1440, 1100);
  assert.deepEqual(sw, { left: 250, top: 100, width: 750, height: 600 });
  const se = resizeNoteWindow(rect, 'se', -150, -100, 1440, 1100);
  assert.deepEqual(se, { left: 100, top: 100, width: 750, height: 600 });
});

test('resize respects minimum usable size and viewport edges', () => {
  const rect = { left: 100, top: 100, width: 900, height: 700 };
  assert.deepEqual(resizeNoteWindow(rect, 'se', -2000, -2000, 1440, 1100), { left: 100, top: 100, width: 360, height: 420 });
  assert.deepEqual(resizeNoteWindow(rect, 'se', 2000, 2000, 1440, 1100), { left: 100, top: 100, width: 1332, height: 992 });
  assert.deepEqual(resizeNoteWindow(rect, 'nw', -2000, -2000, 1440, 1100), { left: 8, top: 8, width: 992, height: 792 });
});

test('a custom window fits back on screen after changing to a smaller viewport', () => {
  assert.deepEqual(fitNoteWindow({ left: 600, top: 250, width: 900, height: 700 }, 390, 844), { left: 8, top: 136, width: 374, height: 700 });
});


test('moving a note window preserves its size and stays inside all screen edges', () => {
  const rect = { left: 100, top: 100, width: 700, height: 600 };
  assert.deepEqual(moveNoteWindow(rect, 150, 75, 1440, 1100), { left: 250, top: 175, width: 700, height: 600 });
  assert.deepEqual(moveNoteWindow(rect, -2000, -2000, 1440, 1100), { left: 8, top: 8, width: 700, height: 600 });
  assert.deepEqual(moveNoteWindow(rect, 2000, 2000, 1440, 1100), { left: 732, top: 492, width: 700, height: 600 });
});
