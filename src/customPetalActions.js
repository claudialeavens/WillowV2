import { PETAL_NAMES } from './petalRecommendations.js';
export function customPetalActions(preferences) {
  return (preferences?.custom ?? []).filter(item => PETAL_NAMES.includes(item.petal)).map(item => ({ ...item, role: 'custom', sourceTitle: 'Your custom action item' }));
}
export function addCustomPetalAction(preferences, petal, text, id) {
  const value = text.trim();
  if (!value || value.length > 500 || !PETAL_NAMES.includes(petal)) return preferences;
  return { ...preferences, dismissed: preferences?.dismissed ?? [], custom: [...(preferences?.custom ?? []), { id, petal, text: value }] };
}
export function editPetalAction(preferences, id, text, title) {
  const value = text.trim();
  if (!value || value.length > (title === undefined ? 500 : 10000)) return preferences;
  if (title !== undefined && (typeof title !== 'string' || !title.trim() || title.trim().length > 160)) return preferences;
  return { ...preferences, dismissed: preferences?.dismissed ?? [], edits: { ...(preferences?.edits ?? {}), [id]: value }, ...(title === undefined ? {} : { titles: { ...(preferences?.titles ?? {}), [id]: title.trim() } }) };
}
export function applyPetalEdits(items, preferences, includeDeleted = false) {
  return items.filter(item => includeDeleted || !(preferences?.deleted ?? []).includes(item.id)).map(item => {
    const text = preferences?.edits?.[item.id];
    const title = preferences?.titles?.[item.id];
    const updated = typeof text === 'string' && text.trim() ? { ...item, originalText: item.text, text } : item;
    return typeof title === 'string' && title.trim() ? { ...updated, title } : updated;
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
// Remember which qualifications existed when an order was saved, so only
// subsequent pin/count changes can override that manual placement.
export function orderedPetalActions(items, preferences, petal, pinnedIds = []) {
  const pinned = new Set(pinnedIds);
  const ranks = new Map((preferences?.order?.[petal] ?? []).map((id,index)=>[id,index]));
  const baseline = preferences?.orderQualifiers?.[petal];
  const pinRank=(a,b)=>Number(pinned.has(b.id))-Number(pinned.has(a.id));
  const count=item=>actionCompletionCount(preferences,item.id);
  const manualRank=(a,b)=>(ranks.get(a.id)??Number.MAX_SAFE_INTEGER)-(ranks.get(b.id)??Number.MAX_SAFE_INTEGER);
  const ordered=items.filter(item=>item.petal===petal).sort((a,b)=>pinRank(a,b) || (baseline ? manualRank(a,b) : count(b)-count(a) || manualRank(a,b)));
  if(!baseline)return ordered;
  for(const item of [...ordered]) {
    const previous=baseline[item.id],isPinned=pinned.has(item.id),completed=count(item);
    if(previous && previous.pinned===isPinned && previous.count===completed)continue;
    const from=ordered.findIndex(value=>value.id===item.id);
    ordered.splice(from,1);
    const peers=ordered.map((value,index)=>({value,index})).filter(({value})=>pinned.has(value.id)===isPinned);
    let to=from;
    if(!previous || previous.pinned!==isPinned) {
      const lastHigher=peers.filter(({value})=>count(value)>completed).at(-1)?.index ?? -1;
      to=peers.find(({value,index})=>index>lastHigher && (count(value)<completed || (count(value)===completed && manualRank(item,value)<0)))?.index ?? (peers.length?peers.at(-1).index+1:isPinned?0:ordered.length);
    } else if(completed>previous.count) {
      const firstLower=peers.find(({value})=>count(value)<completed)?.index;
      if(firstLower!==undefined)to=Math.min(from,firstLower);
    } else {
      const lastHigher=peers.filter(({value})=>count(value)>completed).at(-1)?.index;
      if(lastHigher!==undefined)to=Math.max(from,lastHigher+1);
    }
    ordered.splice(Math.max(0,Math.min(ordered.length,to)),0,item);
  }
  return ordered.sort(pinRank);
}
export function setPetalActionOrder(preferences, petal, ids, pinnedIds = []) {
  if (!PETAL_NAMES.includes(petal) || !Array.isArray(ids) || !ids.every(id => typeof id === 'string')) return preferences;
  const pinned=new Set(pinnedIds),unique=[...new Set(ids)];
  const qualifiers={...(preferences?.orderQualifiers?.[petal] ?? {})};
  for(const id of unique)qualifiers[id]={pinned:pinned.has(id),count:actionCompletionCount(preferences,id)};
  return {...preferences,dismissed:preferences?.dismissed ?? [],order:{...(preferences?.order ?? {}),[petal]:unique},orderQualifiers:{...(preferences?.orderQualifiers ?? {}),[petal]:qualifiers}};
}
export function synchronizePetalActionOrders(preferences, items, pinnedIds = []) {
  let next=preferences;
  const pinned=new Set(pinnedIds);
  for(const petal of PETAL_NAMES) {
    const group=items.filter(item=>item.petal===petal);
    if(!group.length)continue;
    const baseline=next?.orderQualifiers?.[petal];
    if(group.every(item=>baseline?.[item.id]?.pinned===pinned.has(item.id) && baseline[item.id].count===actionCompletionCount(next,item.id)))continue;
    const ids=orderedPetalActions(group,next,petal,pinnedIds).map(item=>item.id);
    next=setPetalActionOrder(next,petal,ids,pinnedIds);
  }
  return next;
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
