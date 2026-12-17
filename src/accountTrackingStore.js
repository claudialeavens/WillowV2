import { supabase } from './supabase';
import { snapshotTracking, trackingValue } from './trackingSyncData';

const states = new Map();
const logicalClocks = new Map();
const loads = new Map();
const missingLegacy = new Set();
const resultOf = data => ({ value: trackingValue(data.entries), entries: data.entries, version: data.version, updatedAt: data.updated_at });
const keyFor = (userId, kind) => `${userId}:${kind}`;

async function requireAccount(userId) {
  const { data, error } = await supabase.auth.getSession();
  if (error || data.session?.user?.id !== userId) throw error ?? new Error('Account changed');
}

export function loadAccountTracking(userId, kind) {
  const key = keyFor(userId, kind);
  if (!loads.has(key)) loads.set(key, readAccountTracking(userId, kind).finally(() => loads.delete(key)));
  return loads.get(key);
}

async function readAccountTracking(userId, kind) {
  await requireAccount(userId);
  const { data, error } = await supabase.from('willow_account_state').select('user_id,kind,version,updated_at').eq('user_id', userId).eq('kind', kind).maybeSingle();
  if (error) throw error;
  const key = keyFor(userId, kind);
  if (data?.version > 0) {
    if (states.get(key)?.version === data.version) return resultOf(states.get(key));
    const full = await supabase.from('willow_account_state').select('*').eq('user_id', userId).eq('kind', kind).single();
    if (full.error) throw full.error;
    states.set(key, full.data);
    return resultOf(full.data);
  }
  if (missingLegacy.has(key)) return null;
  const legacy = await supabase.from('willow_legacy_tracking').select('*').eq('user_id', userId).eq('kind', kind).maybeSingle();
  if (legacy.error) throw legacy.error;
  if (!legacy.data) { missingLegacy.add(key); return null; }
  const operations = snapshotTracking(legacy.data.value, kind, Date.parse(legacy.data.captured_at) || Date.now(), crypto.randomUUID());
  return saveAccountTracking(userId, kind, operations, { initialOnly: true });
}

export async function saveAccountTracking(userId, kind, operations, options = {}) {
  const { initialOnly = false, authoritative = false } = options;
  await requireAccount(userId);
  if (!initialOnly && !authoritative && Object.hasOwn(options, 'seedValue') && !states.get(keyFor(userId, kind))?.version) {
    const existing = await loadAccountTracking(userId, kind);
    if (!existing) await saveAccountTracking(userId, kind, snapshotTracking(options.seedValue, kind, 0, crypto.randomUUID()), { initialOnly: true });
  }
  const { data, error } = await supabase.rpc('willow_sync_state', {
    p_user_id: userId, p_kind: kind, p_operations: operations,
    p_initial_only: initialOnly, p_authoritative: authoritative,
  });
  if (error) throw error;
  if (!data || data.user_id !== userId || data.kind !== kind) throw new Error('Account sync returned the wrong record');
  states.set(keyFor(userId, kind), data);
  return resultOf(data);
}

export function accountTrackingClock(userId, kind) {
  const entries = states.get(keyFor(userId, kind))?.entries ?? {};
  const key = keyFor(userId, kind);
  const clock = Math.max(Date.now(), (logicalClocks.get(key) ?? 0) + 1, ...Object.values(entries).map(entry => (entry.clock ?? 0) + 1));
  logicalClocks.set(key, clock);
  return clock;
}

export async function restoreDesktopTracking(userId, localRecords) {
  // Backups remain available before and after recovery. The explicit desktop
  // recovery request is scoped to the signed-in account and this browser.
  const remote = await supabase.from('willow_account_state').select('*').eq('user_id', userId);
  if (remote.error) throw remote.error;
  const backupKey = `willow-account-recovery-backup:${userId}:${Date.now()}`;
  localStorage.setItem(backupKey, JSON.stringify({ local: localRecords, remote: remote.data, capturedAt: new Date().toISOString() }));
  for (const [kind, record] of Object.entries(localRecords)) {
    const previous = remote.data.find(row => row.kind === kind)?.entries ?? {};
    const operations = snapshotTracking(record.value, kind, Date.now(), crypto.randomUUID(), previous);
    const saved = await saveAccountTracking(userId, kind, operations, { authoritative: true });
    localStorage.setItem(`willow-tracking-v1:${userId}:${kind}`, JSON.stringify({ value: saved.value, pending: false, syncVersion: 2, version: saved.version }));
  }
}
