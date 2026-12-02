export function practiceLink(value) {
  const input = value.trim();
  if (!input) return null;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(input) ? input : `https://${input}`);
    return ['https:', 'http:'].includes(url.protocol) && url.hostname && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

export function isFavouritePractice(item) {
  if (!item || typeof item.id !== 'string' || typeof item.label !== 'string' || !item.label.trim()) return false;
  if (item.kind === 'link') return typeof item.url === 'string' && practiceLink(item.url) === item.url;
  if (item.kind === 'html') return typeof item.html === 'string' && !!item.html.trim();
  return item.kind === 'file' && typeof item.filename === 'string' && ['audio', 'video'].includes(item.mediaType);
}

export function practiceFileType(file) {
  if (file.type.startsWith('audio/') || /\.(mp3|m4a|wav|ogg|oga|aac|flac)$/i.test(file.name)) return 'audio';
  if (file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(file.name)) return 'video';
  return null;
}
