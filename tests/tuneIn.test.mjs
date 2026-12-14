import test from 'node:test';
import assert from 'node:assert/strict';
import { TUNE_IN_OPENING, tuneInInstructions } from '../src/tuneIn.js';

test('tuning in starts with one gentle question and keeps adaptive guidance scoped to its conversation', () => {
  assert.equal((TUNE_IN_OPENING.match(/\?/g) ?? []).length, 1);
  assert.equal(tuneInInstructions(null), '');
  assert.equal(tuneInInstructions({ activity: 'Managing life' }), '');
  const guidance = tuneInInstructions({ activity: 'Help me tune in' });
  assert.match(guidance, /one short, open question at a time/);
  assert.match(guidance, /adapt the next question/);
  assert.match(guidance, /conversation history/);
  assert.match(guidance, /rather than a rigid script/);
});
