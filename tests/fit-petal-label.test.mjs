import test from 'node:test';
import assert from 'node:assert/strict';
import { fitPetalLabel } from '../src/fitPetalLabel.js';

const measure = text => text.length * 5;
test('keeps a label intact when it fits', () => {
  assert.equal(fitPetalLabel('Call Mum', { width: 70, height: 40, lineHeight: 20, measure }), 'Call Mum');
});
test('drops whole words and adds three dots when a label would overflow', () => {
  const text = 'Explore the different future paths';
  const label = fitPetalLabel(text, { width: 75, height: 40, lineHeight: 20, measure });
  assert.notEqual(label, text);
  assert.ok(label.endsWith('...'));
  assert.equal(label, 'Explore the different...');
});
test('shortens an oversized word and handles very small spaces', () => {
  const label = fitPetalLabel('Acupuncture', { width: 40, height: 20, lineHeight: 20, measure });
  assert.ok(label.endsWith('...'));
  assert.ok(measure(label) <= 40);
  assert.equal(fitPetalLabel('Call Mum', { width: 10, height: 10, lineHeight: 20, measure }), '');
});
