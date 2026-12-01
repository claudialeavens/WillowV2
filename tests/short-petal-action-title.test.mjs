import test from 'node:test';
import assert from 'node:assert/strict';
import { shortPetalActionTitle } from '../src/shortPetalActionTitle.js';

test('makes short display descriptions without changing the source action', () => {
  const text = 'envisioning where each path might lead in a few years';
  assert.equal(shortPetalActionTitle(text), 'Envision future paths');
  assert.equal(text, 'envisioning where each path might lead in a few years');
  assert.equal(shortPetalActionTitle('Need to map out cleanly how to Willow works'), 'Map how Willow works');
  assert.equal(shortPetalActionTitle('Dee’s movie list: Ones I love; Run Lola Run; other films'), 'Dee’s movie list');
  assert.equal(shortPetalActionTitle('keep working on back & leg release'), 'Back & leg release');
});

test('fits long labels into a bounded word and character budget', () => {
  for (const text of ['Start Shelly’s Yin/Yang', 'Writing down the pros and cons of each option before making a decision', 'Multi practitioners to come at the patient issues at a holistic clinic', 'A'.repeat(100), '', null]) {
    const label = shortPetalActionTitle(text);
    assert.ok(label.length > 0 && label.length <= 26);
    assert.ok(label.split(/\s+/).length <= 4);
  }
});

test('marks labels cut at the word budget with three dots', () => {
  assert.ok(shortPetalActionTitle('Explore conversations about different possible futures').endsWith('...'));
});
