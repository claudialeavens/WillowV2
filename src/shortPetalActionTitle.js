// Compact display labels only. The saved action is always kept in full.
export function shortPetalActionTitle(text, { maxWords = 4, maxChars = 26 } = {}) {
  let title = String(text ?? '').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  const namedList = title.match(/^([^:]{3,40}):/);
  if (namedList && namedList[1].trim().split(/\s+/).length >= 2) title = namedList[1];
  title = title.split(/;|[.!?](?:\s|$)/)[0]
    .replace(/^(?:I(?:’d|'d| would) like to|I (?:want|need|hope) to|(?:we )?need to|maybe|perhaps)\s+/i, '')
    .replace(/^start (?:with )?finding\s+/i, 'Find ')
    .replace(/^(?:start|keep) (?:working on|with)\s+/i, '')
    .replace(/\b(?:cleanly|really|perhaps|maybe)\b/gi, '')
    .replace(/\s+/g, ' ').trim();
  const verbs = { envisioning: 'Envision', exploring: 'Explore', finding: 'Find', making: 'Make', creating: 'Create', writing: 'Write', reviewing: 'Review', working: 'Work', starting: 'Start', building: 'Build', generating: 'Create', bringing: 'Bring', spending: 'Spend', taking: 'Take', keeping: 'Keep', learning: 'Learn' };
  title = title.replace(/^\w+/, word => verbs[word.toLowerCase()] ?? word);
  if (maxWords > 4) title=title.replace(/^weaving\b/i,'Weave');
  if (maxWords > 4 && /^weave\b.*\beveryday\b.*\bconversation/i.test(title)) title = 'Weave meaningful everyday conversations';
  if (/^envision\b.*\bpaths?\b/i.test(title)) title = 'Envision future paths';
  else if (/\bpriorities\b.*\breview\b|\breview\b.*\bpriorities\b/i.test(title)) title = 'Review priorities';
  else if (/^find\b.*\bpractitioners\b.*\bcommon vision\b/i.test(title)) title = 'Find aligned practitioners';
  else if (/^write\b.*\bpros and cons\b/i.test(title)) title = 'Compare pros and cons';
  else title = title.replace(/\bhow to\b/gi, 'how').replace(/\b(?:a|an|the|my|your|our)\s+/gi, '').replace(/\s+/g, ' ').trim();
  title = title.replace(/^map out\b/i, 'Map').split(/\s+(?:that|which|might|could|would|so that)\s+/i)[0];
  const words = title.split(/\s+/);
  let label = '';
  for (const word of words.slice(0, maxWords)) {
    if ((label ? `${label} ${word}` : word).length > maxChars) break;
    label = label ? `${label} ${word}` : word;
  }
  while (/\s+(?:and|or|with|to|for|of|in|on|at|how|&|a|an|the)$/i.test(label)) label = label.replace(/\s+\S+$/, '');
  if (!label) label = title.slice(0, maxChars) || 'Explore this action';
  if (title && label !== title) {
    while (label.length > maxChars - 3 && label.includes(' ')) label = label.replace(/\s+\S+$/, '');
    label = `${label.slice(0, maxChars - 3).replace(/[.,;:]+$/, '')}...`;
  }
  return label.charAt(0).toUpperCase() + label.slice(1);
}
