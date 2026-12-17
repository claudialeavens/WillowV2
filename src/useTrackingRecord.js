import { useCallback, useEffect, useRef, useState } from 'react';
import { mergeWellbeingReminders } from './wellbeingReminder';
import { isFavouritePractice } from './savedPracticeData';
import { isNoteDocument } from './richNotes';
import { accountTrackingClock, loadAccountTracking, saveAccountTracking } from './accountTrackingStore';
import { snapshotTracking, trackingChanges } from './trackingSyncData';

const queues = new Map();
const subscribers = new Map();
export const finishTrackingSaves = () => Promise.allSettled([...queues.values()]);
const enqueue = (key, task) => {
  const next = (queues.get(key) ?? Promise.resolve()).catch(() => {}).then(task);
  queues.set(key, next);
  return next;
};

export const useTrackingRecord = (kind, userId, initialValue, legacyKey) => {
  const key = `willow-tracking-v1:${userId ?? 'guest'}:${kind}`;
  const valid = (value) => kind === 'habit'
    ? (value?.primaryGoalDeleted === undefined || typeof value.primaryGoalDeleted === 'boolean') && typeof value?.title === 'string' && typeof value?.intention === 'string' && Array.isArray(value?.days) && value.days.every((day) => typeof day === 'string') && typeof value?.note === 'string' && (value.goals === undefined || (Array.isArray(value.goals) && value.goals.every((goal) => typeof goal?.id === 'string' && typeof goal?.title === 'string' && Array.isArray(goal?.days) && goal.days.every((day) => typeof day === 'string'))))
    : kind === 'reminders'
      ? Array.isArray(value) && value.every((item) => typeof item?.id === 'string' && typeof item?.title === 'string' && typeof item?.message === 'string')
      : kind === 'petalRecommendations'
        ? (value?.notes === undefined || (value.notes !== null && typeof value.notes === 'object' && !Array.isArray(value.notes) && Object.values(value.notes).every(note => typeof note === 'string'))) && (value.noteTitles === undefined || (value.noteTitles !== null && typeof value.noteTitles === 'object' && !Array.isArray(value.noteTitles) && Object.values(value.noteTitles).every(title => typeof title === 'string'))) && (value.noteDocuments === undefined || (value.noteDocuments !== null && typeof value.noteDocuments === 'object' && !Array.isArray(value.noteDocuments) && Object.values(value.noteDocuments).every(isNoteDocument))) && (value.noteItems === undefined || (value.noteItems !== null && typeof value.noteItems === 'object' && !Array.isArray(value.noteItems) && Object.values(value.noteItems).every(item => typeof item?.id === 'string' && typeof item?.text === 'string' && typeof item?.petal === 'string'))) && Array.isArray(value?.dismissed) && value.dismissed.every(id => typeof id === 'string') && (value.custom === undefined || (Array.isArray(value.custom) && value.custom.every(item => typeof item?.id === 'string' && typeof item?.text === 'string' && typeof item?.petal === 'string'))) && (value.edits === undefined || (value.edits !== null && typeof value.edits === 'object' && !Array.isArray(value.edits) && Object.values(value.edits).every(text => typeof text === 'string'))) && (value.completions === undefined || (value.completions !== null && typeof value.completions === 'object' && !Array.isArray(value.completions) && Object.values(value.completions).every(count => Number.isSafeInteger(count) && count >= 0))) && (value.order === undefined || (value.order !== null && typeof value.order === 'object' && !Array.isArray(value.order) && Object.values(value.order).every(ids => Array.isArray(ids) && ids.every(id => typeof id === 'string'))))
      : kind === 'petalRotation'
        ? typeof value?.paused === 'boolean' && (value.itemId === null || typeof value.itemId === 'string') && (value.pinnedIds === undefined || (Array.isArray(value.pinnedIds) && value.pinnedIds.every(id => typeof id === 'string')))
      : kind === 'favouritePractices'
        ? Array.isArray(value) && value.every(isFavouritePractice)
      : (kind === 'favouriteQuotes' || kind === 'removedFavouriteQuotes')
        ? Array.isArray(value) && value.every(id => typeof id === 'string')
      : kind === 'dailyQuote'
        ? value === null || (typeof value?.day === 'string' && typeof value?.quoteId === 'string' && typeof value?.theme === 'string')
        : value === null || (typeof value?.text === 'string' && typeof value?.reason === 'string');
  const read = () => {
    try {
      const cached = JSON.parse(localStorage.getItem(key));
      if (cached && valid(cached.value)) return cached;
      const previous = (oldKind) => JSON.parse(localStorage.getItem(`willow-tracking-v1:${userId ?? 'guest'}:${oldKind}`))?.value
        ?? JSON.parse(localStorage.getItem(`willow-${oldKind}-reminder:${userId ?? 'guest'}`));
      const legacy = kind === 'wellbeing'
        ? mergeWellbeingReminders(previous('focus'), previous('intention'))
        : JSON.parse(localStorage.getItem(legacyKey));
      return { value: valid(legacy) ? legacy ?? initialValue : initialValue, pending: !!legacy && valid(legacy), legacy: !!legacy && valid(legacy) };
    } catch { return { value: initialValue, pending: false }; }
  };
  const cached = useRef(null);
  if (!cached.current) cached.current = read();
  const valueRef = useRef(cached.current.value);
  const [value, setValue] = useState(valueRef.current);
  const [loading, setLoading] = useState(!!userId);
  const [status, setStatus] = useState(userId ? 'Loading your saved updates…' : 'Saved in this browser on this device.');
  const alive = useRef(true);
  const cache = (record) => {
    cached.current = record;
    try { localStorage.setItem(key, JSON.stringify(record)); } catch { /* Cloud saving can still succeed. */ }
    for (const listener of subscribers.get(key) ?? []) listener(record);
  };
  const saveCloud = (record) => enqueue(key, async () => {
    // Coalesce rapid reflection edits while retaining the latest pending value.
    if (cached.current !== record) return;
    let operations = record.operations;
    if (!operations) {
      const remote = await loadAccountTracking(userId, kind);
      if (remote) {
        // Older app versions did not date their pending edits. Keep a backup;
        // never let an old phone cache replace the recovered desktop baseline.
        localStorage.setItem(`willow-legacy-pending-backup:${userId}:${kind}:${Date.now()}`, JSON.stringify(record));
        if (cached.current === record) cache({ value: remote.value, pending: false, syncVersion: 2, version: remote.version });
        return;
      }
      operations = snapshotTracking(record.value, kind, accountTrackingClock(userId, kind), record.revision ?? crypto.randomUUID());
    }
    const saved = await saveAccountTracking(userId, kind, operations, { seedValue: record.value });
    if (cached.current === record) {
      cache({ value: saved.value, pending: false, syncVersion: 2, version: saved.version, operations: {} });
    }
  });

  useEffect(() => {
    alive.current = true;
    const receive = record => {
      cached.current = record;
      valueRef.current = record.value;
      setValue(record.value);
      if (alive.current && !record.pending) setStatus(userId ? '' : 'Saved in this browser on this device.');
    };
    if (!subscribers.has(key)) subscribers.set(key, new Set());
    subscribers.get(key).add(receive);
    let refreshing = false;
    const refresh = async () => {
      if (!userId || refreshing) return;
      refreshing = true;
      try {
        await (queues.get(key) ?? Promise.resolve()).catch(() => {});
        const beforeRead = cached.current;
        let remote = await loadAccountTracking(userId, kind);
        if (cached.current !== beforeRead) return;
        if (kind === 'wellbeing' && !remote && (!cached.current.pending || cached.current.legacy)) {
          const [focus, intention] = await Promise.all([loadAccountTracking(userId, 'focus'), loadAccountTracking(userId, 'intention')]);
          const merged = mergeWellbeingReminders(focus?.value, intention?.value);
          if (merged) {
            cache({ value: merged, pending: true });
          }
        }
        if (remote?.value != null && !valid(remote.value)) throw new Error('Invalid tracking data');
        if (cached.current.pending && (!cached.current.legacy || !remote)) {
          await saveCloud(cached.current);
        } else if (remote && (!cached.current.pending || cached.current.legacy)) {
          cache({ value: remote.value, pending: false, syncVersion: 2, version: remote.version, operations: {} });
        }
        if (!alive.current) return;
        setStatus('');
      } catch {
        if (alive.current) setStatus('Account sync unavailable. Your updates stay on this device and will retry when you return or reconnect.');
      } finally {
        refreshing = false;
        if (alive.current) setLoading(false);
      }
    };
    void refresh();
    window.addEventListener('online', refresh);
    window.addEventListener('focus', refresh);
    window.addEventListener('willow-account-sync', refresh);
    const onVisibility = () => { if (!document.hidden) void refresh(); };
    const onStorage = event => {
      if (event.key !== key || !event.newValue) return;
      try { const record = JSON.parse(event.newValue); if (valid(record.value)) receive(record); } catch { /* Ignore unrelated or invalid browser data. */ }
      void refresh();
    };
    window.addEventListener('storage', onStorage);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility);
    const poll = typeof window.setInterval === 'function' ? window.setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) void refresh();
    }, 15000) : null;
    return () => {
      alive.current = false;
      const listeners = subscribers.get(key);
      listeners?.delete(receive);
      if (!listeners?.size) subscribers.delete(key);
      window.removeEventListener('online', refresh);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('willow-account-sync', refresh);
      window.removeEventListener('storage', onStorage);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility);
      if (poll !== null) window.clearInterval(poll);
    };
  }, [key, userId, kind]);

  const update = useCallback((next) => {
    const previousValue = valueRef.current;
    const nextValue = typeof next === 'function' ? next(previousValue) : next;
    const revision = crypto.randomUUID();
    const operations = { ...(cached.current.operations ?? {}), ...trackingChanges(previousValue, nextValue, kind, userId ? accountTrackingClock(userId, kind) : Date.now(), revision) };
    valueRef.current = nextValue;
    setValue(nextValue);
    const record = { value: nextValue, pending: !!userId, revision, syncVersion: 2, operations };
    cache(record);
    if (!userId) return;
    setStatus('Saving to your account…');
    void saveCloud(record).then(() => {
      if (alive.current && !cached.current.pending) setStatus('');
    }).catch(() => {
      if (alive.current) setStatus('Account sync unavailable. Your updates stay on this device and will retry when you return or reconnect.');
    });
  }, [key, userId, kind]);
  return { value, update, loading, status };
};
