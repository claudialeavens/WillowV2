// A restored session already carries account metadata. Seed only missing caches;
// pending local changes must always survive a slow or stale cloud refresh.
export function primeSessionTracking(user, storage = window.localStorage) {
  if (!user?.id || !user.user_metadata) return;
  for (const [field, value] of Object.entries(user.user_metadata)) {
    if (!field.startsWith('willow_tracking_')) continue;
    const kind = field.slice('willow_tracking_'.length);
    if (!/^[a-zA-Z]+$/.test(kind)) continue;
    const key = `willow-tracking-v1:${user.id}:${kind}`;
    try {
      if (storage.getItem(key) === null) storage.setItem(key, JSON.stringify({ value, pending: false }));
    } catch { /* Tracking still loads from the account when storage is unavailable. */ }
  }
}
