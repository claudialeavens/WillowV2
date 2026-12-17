import { supabase } from './supabase';
import { accountTrackingClock, loadAccountTracking, restoreDesktopTracking, saveAccountTracking } from './accountTrackingStore';
import { snapshotTracking } from './trackingSyncData';
import { getArchive } from './conversationStore';

const preparing = new Map();
const activeSyncs = new Map();
const recoveryKey = userId => `willow-desktop-recovery-v2:${userId}`;
const baselineKey = userId => `willow-device-baseline-v2:${userId}`;
const localRecords = userId => {
  const prefix = `willow-tracking-v1:${userId}:`;
  return Object.fromEntries(Object.keys(localStorage).filter(key => key.startsWith(prefix)).flatMap(key => {
    try { const record = JSON.parse(localStorage.getItem(key)); return record && Object.hasOwn(record, 'value') ? [[key.slice(prefix.length), record]] : []; }
    catch { return []; }
  }));
};

export function prepareAccountSession(session) {
  const userId = session?.user?.id;
  if (!userId) return Promise.resolve(null);
  // Capture the original device copy before any cloud refresh can replace it.
  if (!localStorage.getItem(baselineKey(userId))) localStorage.setItem(baselineKey(userId), JSON.stringify(localRecords(userId)));
  if (!preparing.has(userId)) preparing.set(userId, prepare(session).finally(() => preparing.delete(userId)));
  return preparing.get(userId);
}

export async function recoverThisDevice(userId) {
  await finishAccountSync();
  const records = JSON.parse(localStorage.getItem(baselineKey(userId)) ?? '{}');
  if (!Object.keys(records).length) throw new Error('No saved device copy was found. Open Willow in the desktop browser where you saved your notes.');
  await restoreDesktopTracking(userId, records);
  const archive = await getArchive(userId);
  if (!archive.synced) throw new Error('Notes were restored, but archives could not sync. Please try again when connected.');
  window.dispatchEvent(new CustomEvent('willow-account-sync', { detail: { userId } }));
}

async function prepare(session) {
  let user = session.user;
  const userId = user.id;
  // Refresh-token requests use a small request body, so they can recover a
  // cached session whose old access token contains oversized app metadata.
  if (session.access_token?.length > 8000 || Object.keys(user.user_metadata ?? {}).some(key => key.startsWith('willow_tracking_'))) {
    const { data, error } = await supabase.auth.refreshSession();
    if (error || data.user?.id !== userId) throw error ?? new Error('Could not refresh account session');
    user = data.user;
    if (data.session?.access_token?.length > 8000) throw new Error('Account storage migration is not available yet');
  }
  const recovery = localStorage.getItem(recoveryKey(userId));
  if (recovery) {
    const intent = JSON.parse(recovery);
    if (intent.origin === window.location.origin && intent.userId === userId) {
      await restoreDesktopTracking(userId, localRecords(userId));
      const archive = await getArchive(userId);
      if (!archive.synced) throw new Error('Desktop archives are saved locally; recovery will retry');
      localStorage.setItem(`willow-desktop-recovery-complete:${userId}`, JSON.stringify({ completedAt: new Date().toISOString(), archives: archive.records.length }));
      localStorage.removeItem(recoveryKey(userId));
    }
  }
  return user;
}

async function syncLocalTracking(userId) {
  for (const [kind, record] of Object.entries(localRecords(userId))) {
    const key = `willow-tracking-v1:${userId}:${kind}`;
    const before = localStorage.getItem(key);
    let remote = await loadAccountTracking(userId, kind);
    if (record.pending && record.syncVersion === 2 && record.operations) {
      remote = await saveAccountTracking(userId, kind, record.operations, { seedValue: record.value });
    } else if (!remote) {
      remote = await saveAccountTracking(userId, kind, snapshotTracking(record.value, kind, accountTrackingClock(userId, kind), crypto.randomUUID()), { initialOnly: true });
    } else if (record.pending && record.syncVersion !== 2) {
      const backup = `willow-legacy-pending-backup:${userId}:${kind}`;
      if (!localStorage.getItem(backup)) localStorage.setItem(backup, JSON.stringify(record));
    }
    if (remote && localStorage.getItem(key) === before) localStorage.setItem(key, JSON.stringify({ value: remote.value, pending: false, syncVersion: 2, version: remote.version, operations: {} }));
  }
}

export function startAccountSync(userId) {
  let stopped = false, running = false;
  const sync = async () => {
    if (stopped || running || document.hidden) return;
    running = true;
    const work = (async () => {
      try {
        await syncLocalTracking(userId);
        if (!stopped) window.dispatchEvent(new CustomEvent('willow-account-sync', { detail: { userId } }));
        await getArchive(userId);
      } catch (error) { console.warn('Account sync will retry when the connection returns.', error); }
      finally { running = false; }
    })();
    activeSyncs.set(userId, work);
    await work;
  };
  const onVisible = () => { if (!document.hidden) void sync(); };
  window.addEventListener('online', sync);
  window.addEventListener('focus', sync);
  document.addEventListener('visibilitychange', onVisible);
  const timer = window.setInterval(sync, 15000);
  void sync();
  return () => {
    stopped = true;
    window.clearInterval(timer);
    window.removeEventListener('online', sync);
    window.removeEventListener('focus', sync);
    document.removeEventListener('visibilitychange', onVisible);
  };
}

export const finishAccountSync = () => Promise.allSettled([...activeSyncs.values()]);
