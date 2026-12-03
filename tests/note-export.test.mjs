import test from 'node:test';
import assert from 'node:assert/strict';
import { notePdfBlocks } from '../src/noteExport.js';

test('formatted note PDF retains headings, text marks, safe links, lists, checked tasks, line breaks and blank paragraphs', () => {
  const blocks = notePdfBlocks({ type: 'doc', content: [
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Heading' }] },
    { type: 'paragraph', attrs: { textAlign: 'center' }, content: [{ type: 'text', text: 'Styled', marks: [{ type: 'bold' }, { type: 'italic' }, { type: 'underline' }, { type: 'strike' }, { type: 'link', attrs: { href: 'https://example.com' } }] }, { type: 'hardBreak' }, { type: 'text', text: 'Next line' }] },
    { type: 'paragraph' },
    { type: 'orderedList', attrs: { start: 3 }, content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Third item' }] }] }] },
    { type: 'taskList', content: [{ type: 'taskItem', attrs: { checked: true }, content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Done' }] }] }] },
    { type: 'blockquote', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Quote' }] }] },
    { type: 'codeBlock', content: [{ type: 'text', text: '  code\n  preserved' }] },
  ] });
  assert.equal(blocks[0].fontSize, 18);
  assert.equal(blocks[1].alignment, 'center');
  assert.deepEqual(blocks[1].text[0], { text: 'Styled', bold: true, italics: true, decoration: ['underline', 'lineThrough'], link: 'https://example.com/', color: '#486a92' });
  assert.equal(blocks[1].text[1].text, '\n');
  assert.equal(blocks[2].text, ' ');
  assert.equal(blocks[3].start, 3);
  assert.equal(blocks[4].columns[0].text, '[x]');
  assert.equal(blocks[5].layout.vLineWidth(0), 2);
  assert.ok(blocks[5].table.body[0][0].stack.length);
  assert.equal(blocks[6].preserveLeadingSpaces, true);
});
