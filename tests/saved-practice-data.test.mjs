import test from 'node:test';
import assert from 'node:assert/strict';
import { isFavouritePractice, practiceFileType, practiceLink } from '../src/savedPracticeData.js';

test('practice links accept website addresses and reject executable or credential-bearing URLs', () => {
  assert.equal(practiceLink(' example.com/rest '), 'https://example.com/rest');
  assert.equal(practiceLink('https://example.com/watch?v=rest'), 'https://example.com/watch?v=rest');
  for (const url of ['', 'javascript:alert(1)', 'data:text/html,hello', 'file:///tmp/rest.mp3', 'https://name:password@example.com', '<iframe src="https://example.com">']) assert.equal(practiceLink(url), null);
});

test('saved practices retain their type and reject incomplete or unsafe records', () => {
  const base = { id: 'my-practice', label: 'A restful moment' };
  assert.ok(isFavouritePractice({ ...base, kind: 'link', url: 'https://example.com/' }));
  assert.ok(isFavouritePractice({ ...base, kind: 'file', filename: 'rest.mp3', mediaType: 'audio' }));
  assert.ok(isFavouritePractice({ ...base, kind: 'html', html: '<iframe src="https://example.com"></iframe>' }));
  assert.equal(isFavouritePractice({ ...base, kind: 'link', url: 'javascript:alert(1)' }), false);
  assert.equal(isFavouritePractice({ ...base, kind: 'file', filename: 'rest.pdf', mediaType: 'document' }), false);
  assert.equal(isFavouritePractice({ ...base, label: ' ', kind: 'html', html: 'hello' }), false);
});

test('media uploads recognize common audio/video formats when the browser omits MIME type', () => {
  assert.equal(practiceFileType({ name: 'rest.MP3', type: '' }), 'audio');
  assert.equal(practiceFileType({ name: 'rest', type: 'audio/mpeg' }), 'audio');
  assert.equal(practiceFileType({ name: 'practice.mp4', type: '' }), 'video');
  assert.equal(practiceFileType({ name: 'practice.pdf', type: 'application/pdf' }), null);
});
