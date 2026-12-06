import { shortPetalActionTitle } from './shortPetalActionTitle.js';

// Immediate readable labels while a more specific title is being prepared.
export function compactPetalActionTitle(text) {
  const source=String(text ?? '').replace(/\.{3}|…/g,' ').replace(/\s+/g,' ').trim();
  if(validFlowerTitle(source)) return source.charAt(0).toUpperCase()+source.slice(1);
  if (/\b(?:weav\w*|fully present|meaningful|everyday)\b.*\b(?:chat|convers)/i.test(source)) return 'Meaningful chats';
  if (/\bbook\s*(?:club|group)/i.test(source)) return 'Book club';
  if (/\bacupunct\w*\b.*\b(?:mom|mum|dad|parents)\b/i.test(source)) return 'Family acupuncture';
  if (/\bfamily\b.*\b(?:question|reflect|discuss)/i.test(source)) return 'Family questions';
  if (/\bmap\b.*\bwillow\b/i.test(source)) return 'Map Willow';
  if (/\benvision\w*\b.*\bpath/i.test(source)) return 'Future paths';
  const label=shortPetalActionTitle(source,{maxWords:3,maxChars:24}).replace(/\.{3}|…/g,'').trim();
  const first=source.split(/\s+/)[0];
  if(first.length>24 && !label.includes(' ')) return 'Explore this action';
  return label.replace(/[-/&]+$/, '').trim() || 'Explore this action';
}

export const validFlowerTitle = title => typeof title==='string' &&
  title.trim().length>0 && title.trim().length<=24 &&
  title.trim().split(/\s+/).length<=3 && !/\.{3}|…|[\r\n]/.test(title);
