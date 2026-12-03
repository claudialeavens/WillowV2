import { noteDocument, noteLink } from './richNotes.js';

export function documentText(node) {
  if (node.type === 'text') return node.text;
  if (node.type === 'hardBreak') return '\n';
  return (node.content ?? []).map(documentText).join(['doc', 'bulletList', 'orderedList', 'taskList', 'listItem', 'taskItem', 'blockquote'].includes(node.type) ? '\n' : '');
}

const inlinePdf = node => {
  if (node.type === 'hardBreak') return { text: '\n' };
  const run = { text: node.text ?? '' };
  const decoration = [];
  for (const mark of node.marks ?? []) {
    if (mark.type === 'bold') run.bold = true;
    if (mark.type === 'italic') run.italics = true;
    if (mark.type === 'underline') decoration.push('underline');
    if (mark.type === 'strike') decoration.push('lineThrough');
    if (mark.type === 'code') run.background = '#eceee5';
    if (mark.type === 'link') { run.link = noteLink(mark.attrs?.href); run.color = '#486a92'; decoration.push('underline'); }
  }
  if (decoration.length) run.decoration = [...new Set(decoration)];
  return run;
};

export function notePdfBlocks(document) {
  const blocks = node => {
    const children = node.content ?? [];
    if (['doc', 'listItem', 'taskItem'].includes(node.type)) return children.flatMap(blocks);
    if (['paragraph', 'heading', 'codeBlock'].includes(node.type)) return [{
      text: children.length ? children.map(inlinePdf) : ' ',
      margin: [0, node.type === 'heading' ? 10 : 0, 0, 7],
      ...(node.type === 'heading' ? { fontSize: ({ 1: 22, 2: 18, 3: 15, 4: 13, 5: 12, 6: 11 })[node.attrs?.level ?? 1], bold: true } : {}),
      ...(node.type === 'codeBlock' ? { background: '#eceee5', preserveLeadingSpaces: true } : {}),
      ...(['left', 'center', 'right', 'justify'].includes(node.attrs?.textAlign) ? { alignment: node.attrs.textAlign } : {}),
    }];
    if (node.type === 'blockquote') return [{ table: { widths: ['*'], body: [[{ stack: children.flatMap(blocks), color: '#65715c' }]] }, layout: { hLineWidth: () => 0, vLineWidth: index => index === 0 ? 2 : 0, vLineColor: () => '#afbe9b', paddingLeft: () => 12 }, margin: [0, 4, 0, 8] }];
    if (['bulletList', 'orderedList'].includes(node.type)) return [{ [node.type === 'orderedList' ? 'ol' : 'ul']: children.map(child => ({ stack: blocks(child) })), ...(node.type === 'orderedList' ? { start: node.attrs?.start ?? 1 } : {}), margin: [0, 0, 0, 7] }];
    if (node.type === 'taskList') return children.map(child => ({ columns: [{ width: 25, text: child.attrs?.checked ? '[x]' : '[ ]' }, { width: '*', stack: blocks(child) }], margin: [0, 0, 0, 5] }));
    if (node.type === 'horizontalRule') return [{ canvas: [{ type: 'line', x1: 0, y1: 0, x2: 440, y2: 0, lineWidth: .5, lineColor: '#a1ac94' }], margin: [0, 8, 0, 12] }];
    return children.flatMap(blocks);
  };
  return blocks(document);
}

export function noteDocxParagraphs(document, api) {
  const { Paragraph, TextRun, ExternalHyperlink, HeadingLevel, BorderStyle } = api;
  const inline = node => {
    if (node.type === 'hardBreak') return new TextRun({ break: 1 });
    const marks = new Set((node.marks ?? []).map(mark => mark.type));
    const options = { text: node.text ?? '', bold: marks.has('bold'), italics: marks.has('italic'), strike: marks.has('strike'), ...(marks.has('underline') ? { underline: {} } : {}), ...(marks.has('code') ? { font: 'Courier New', shading: { fill: 'ECEEE5' } } : {}) };
    const link = node.marks?.find(mark => mark.type === 'link');
    const href = noteLink(link?.attrs?.href);
    return href ? new ExternalHyperlink({ link: href, children: [new TextRun({ ...options, color: '486A92', underline: {} })] }) : new TextRun(options);
  };
  const blocks = (node, depth = 0, prefix = '', quote = false) => {
    const children = node.content ?? [];
    if (['paragraph', 'heading', 'codeBlock'].includes(node.type)) return [new Paragraph({
      children: [...(prefix ? [new TextRun(prefix)] : []), ...children.map(inline)],
      spacing: { after: 140 },
      ...(quote ? { border: { left: { color: 'AFBE9B', size: 18, style: BorderStyle.SINGLE, space: 8 } } } : {}),
      ...(depth ? { indent: { left: depth * 360 } } : {}),
      ...(node.type === 'heading' ? { heading: HeadingLevel[`HEADING_${node.attrs?.level ?? 1}`] } : {}),
      ...(node.type === 'codeBlock' ? { style: 'NoteCode' } : {}),
      ...(['left', 'center', 'right', 'justify'].includes(node.attrs?.textAlign) ? { alignment: node.attrs.textAlign === 'justify' ? 'both' : node.attrs.textAlign } : {}),
    })];
    if (['bulletList', 'orderedList', 'taskList'].includes(node.type)) return children.flatMap((child, index) => blocks(child, depth + 1, node.type === 'bulletList' ? '• ' : node.type === 'orderedList' ? `${(node.attrs?.start ?? 1) + index}. ` : child.attrs?.checked ? '[x] ' : '[ ] '));
    if (node.type === 'blockquote') return children.flatMap(child => blocks(child, depth + 1, '', true));
    if (node.type === 'horizontalRule') return [new Paragraph({ border: { bottom: { color: 'A1AC94', size: 6, style: BorderStyle.SINGLE } }, spacing: { after: 180 } })];
    return children.flatMap((child, index) => blocks(child, depth, index === 0 ? prefix : '', quote));
  };
  return blocks(noteDocument('', document));
}
