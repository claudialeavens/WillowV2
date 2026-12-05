import { PETAL_NAMES } from './petalRecommendations.js';
export function customPetalActions(preferences) {
  return (preferences?.custom ?? []).filter(item => PETAL_NAMES.includes(item.petal)).map(item => ({ ...item, role: 'custom', sourceTitle: 'Your custom action item' }));
}
export function addCustomPetalAction(preferences, petal, text, id) {
  const value = text.trim();
  if (!value || value.length > 500 || !PETAL_NAMES.includes(petal)) return preferences;
  return { ...preferences, dismissed: preferences?.dismissed ?? [], custom: [...(preferences?.custom ?? []), { id, petal, text: value }] };
}
export function editPetalAction(preferences, id, text) {
  const value = text.trim();
  if (!value || value.length > 500) return preferences;
  return { ...preferences, dismissed: preferences?.dismissed ?? [], edits: { ...(preferences?.edits ?? {}), [id]: value } };
}
export function applyPetalEdits(items, preferences, includeDeleted = false) {
  return items.filter(item => includeDeleted || !(preferences?.deleted ?? []).includes(item.id)).map(item => {
    const text = preferences?.edits?.[item.id];
    return typeof text === 'string' && text.trim() ? { ...item, originalText: item.text, text } : item;
  });
}
export function actionCompletionCount(preferences, id) {
  const value = preferences?.completions?.[id];
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}
export function changeActionCompletion(preferences, id, delta) {
  if (!Number.isSafeInteger(delta)) return preferences;
  const count = Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, actionCompletionCount(preferences, id) + delta));
  return { ...preferences, dismissed: preferences?.dismissed ?? [], completions: { ...(preferences?.completions ?? {}), [id]: count } };
}
export function orderedPetalActions(items, preferences, petal, pinnedIds = []) {
  const pinned = new Set(pinnedIds);
  const ranks = new Map((preferences?.order?.[petal] ?? []).map((id, index) => [id, index]));
  return items.filter(item => item.petal === petal).sort((a, b) => Number(pinned.has(b.id)) - Number(pinned.has(a.id)) || (ranks.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (ranks.get(b.id) ?? Number.MAX_SAFE_INTEGER) || actionCompletionCount(preferences, b.id) - actionCompletionCount(preferences, a.id));
}
export function setPetalActionOrder(preferences, petal, ids) {
  if (!PETAL_NAMES.includes(petal) || !Array.isArray(ids) || !ids.every(id => typeof id === 'string')) return preferences;
  return { ...preferences, dismissed: preferences?.dismissed ?? [], order: { ...(preferences?.order ?? {}), [petal]: [...new Set(ids)] } };
}

export function hidePetalAction(preferences, petal, id) {
  return { ...preferences, dismissed:[...new Set([...(preferences?.dismissed ?? []),id])], restoredHiddenItems:{...(preferences?.restoredHiddenItems ?? {}),[petal]:(preferences?.restoredHiddenItems?.[petal] ?? []).filter(value=>value!==id)} };
}
export function restoreHiddenPetalActions(preferences, petal, ids) {
  return { ...preferences, dismissed:(preferences?.dismissed ?? []).filter(id=>!ids.includes(id)), restoredHiddenItems:{...(preferences?.restoredHiddenItems ?? {}),[petal]:[...new Set([...(preferences?.restoredHiddenItems?.[petal] ?? []),...ids])]} };
}
export function hidePreviouslyHiddenPetalActions(preferences, petal) {
  return { ...preferences, dismissed:[...new Set([...(preferences?.dismissed ?? []),...(preferences?.restoredHiddenItems?.[petal] ?? [])])], restoredHiddenItems:{...(preferences?.restoredHiddenItems ?? {}),[petal]:[]} };
}

export function petalCompletionDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
export function isPetalCompletedOn(preferences, id, date = petalCompletionDate()) {
  return actionCompletionCount(preferences,id)>0 && (preferences?.completedDays?.[id] ?? []).includes(date);
}
export function setPetalCompletedOn(preferences, id, checked, date = petalCompletionDate()) {
  if(isPetalCompletedOn(preferences,id,date)===checked)return preferences;
  const updated=changeActionCompletion(preferences,id,checked?1:-1);
  const days=preferences?.completedDays?.[id] ?? [];
  return {...updated,completedDays:{...(preferences?.completedDays ?? {}),[id]:checked?[...new Set([...days,date])]:days.filter(day=>day!==date)}};
}

export function deletePetalAction(preferences, petal, id) {
  return {...preferences,deleted:[...new Set([...(preferences?.deleted ?? []),id])],dismissed:(preferences?.dismissed ?? []).filter(value=>value!==id),restoredHiddenItems:{...(preferences?.restoredHiddenItems ?? {}),[petal]:(preferences?.restoredHiddenItems?.[petal] ?? []).filter(value=>value!==id)}};
}
