import { PETAL_NAMES, archiveRecommendations, classifyPetal } from './petalRecommendations.js';
import { reviewedPetalActionId } from './archivePetalReview.js';
import { applyPetalEdits, customPetalActions } from './customPetalActions.js';
import { noteTitle } from './richNotes.js';

const titleOrder = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
const compareNoteTitles = (a, b) =>
  Number(/^\d/.test(b.preview)) - Number(/^\d/.test(a.preview)) || titleOrder.compare(a.preview, b.preview);

export function groupPetalNotes(preferences, records, reviewCache, userId) {
  const owned = records.filter(record => record.user_id === (userId ?? null));
  const reviewed = owned.flatMap(record => {
    const items = reviewCache?.[record.id]?.items;
    return Array.isArray(items) ? items.filter(item => typeof item?.text === 'string').map(item => ({ ...item, id: reviewedPetalActionId(record.id, item.text) })) : [];
  });
  const actions = applyPetalEdits([
    ...archiveRecommendations(owned, userId), ...reviewed,
    ...customPetalActions(preferences), ...Object.values(preferences?.noteItems ?? {}),
  ], preferences, true);
  const byId = new Map(actions.map(item => [item.id, item]));
  const notes = Object.entries(preferences?.notes ?? {}).filter(([, note]) => typeof note === 'string' && note.trim()).map(([id, note]) => {
    const record = owned.find(record => id.startsWith(`${record.id}:`));
    const selection = record?.summary?.discovery?.need ?? record?.summary?.selection;
    const item = byId.get(id);
    return {
      id, text: item?.text ?? record?.title ?? 'Saved note',
      petal: PETAL_NAMES.includes(item?.petal) ? item.petal : PETAL_NAMES.includes(selection) ? selection : classifyPetal(note),
      note, preview: noteTitle(preferences, { id, text: item?.text }, note),
    };
  });
  return PETAL_NAMES.map(petal => ({ petal, items: notes.filter(item => item.petal === petal).sort(compareNoteTitles) })).filter(group => group.items.length);
}
