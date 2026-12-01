export function fitPetalLabel(text, { width, height, lineHeight, measure }) {
  const fits = value => {
    if (!value || width <= 0 || height < lineHeight) return false;
    let lines = 1;
    let line = '';
    for (const word of value.split(/\s+/)) {
      if (measure(word) > width) return false;
      const next = line ? `${line} ${word}` : word;
      if (line && measure(next) > width) { lines++; line = word; }
      else line = next;
    }
    return lines * lineHeight <= height;
  };
  if (fits(text)) return text;
  const words = text.replace(/\.{3}$/, '').trim().split(/\s+/);
  while (words.length > 1) {
    words.pop();
    const candidate = `${words.join(' ')}...`;
    if (fits(candidate)) return candidate;
  }
  const word = words[0] ?? '';
  for (let length = word.length; length > 0; length--) {
    const candidate = `${word.slice(0, length).replace(/[.,;:]+$/, '')}...`;
    if (fits(candidate)) return candidate;
  }
  return fits('...') ? '...' : '';
}
