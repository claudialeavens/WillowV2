const nodes = new Set(['doc', 'paragraph', 'heading', 'text', 'hardBreak', 'bulletList', 'orderedList', 'listItem', 'taskList', 'taskItem', 'blockquote', 'horizontalRule', 'codeBlock']);
const marks = new Set(['bold', 'italic', 'underline', 'strike', 'code', 'link']);
export function noteLink(input) {
  if (typeof input !== 'string' || !input.trim()) return null;
  try {
    const value = input.trim();
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`);
    return ['https:', 'http:', 'mailto:'].includes(url.protocol) ? url.href : null;
  } catch { return null; }
}
export function isNoteDocument(document) {
  const valid = (node, depth = 0) => !!node && depth < 64 && nodes.has(node.type)
    && (node.type !== 'text' || typeof node.text === 'string')
    && (node.marks === undefined || (Array.isArray(node.marks) && node.marks.every(mark => !!mark && marks.has(mark.type) && (mark.type !== 'link' || !!noteLink(mark.attrs?.href)))))
    && (node.content === undefined || (Array.isArray(node.content) && node.content.every(child => valid(child, depth + 1))));
  return document?.type === 'doc' && Array.isArray(document.content) && valid(document);
}
export function noteDocument(text, richDocument) {
  if (isNoteDocument(richDocument)) return richDocument;
  return { type: 'doc', content: String(text ?? '').split('\n').map(line => ({ type: 'paragraph', ...(line ? { content: [{ type: 'text', text: line }] } : {}) })) };
}
export function saveRichNote(preferences, item, document, text) {
  const plain = text.trim();
  const documents = { ...(preferences?.noteDocuments ?? {}) };
  if (plain && isNoteDocument(document)) documents[item.id] = document;
  else delete documents[item.id];
  return { ...preferences, notes: { ...(preferences?.notes ?? {}), [item.id]: plain }, noteDocuments: documents,
    noteItems: { ...(preferences?.noteItems ?? {}), [item.id]: { id: item.id, text: item.text, petal: item.petal } } };
}
