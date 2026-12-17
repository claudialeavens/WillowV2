import React, { useState } from 'react';
import { recoverThisDevice } from './accountSync';
import { finishTrackingSaves } from './useTrackingRecord';

export function DeviceSync({ userId }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const recover = async () => {
    setBusy(true);
    setStatus('Saving this device’s copy to your account…');
    try {
      await finishTrackingSaves();
      await recoverThisDevice(userId);
      setStatus('Saved to your account. Open Willow on your other device and sign in to the same account.');
      setOpen(false);
    } catch (error) { setStatus(error.message || 'Could not sync. Please try again.'); }
    finally { setBusy(false); }
  };
  return <div>
    <button type="button" disabled={busy} onClick={() => setOpen(!open)}>Sync devices</button>
    {open && <div>
      <p>Use this on the desktop browser with the notes and to-do lists you want on your phone. This restores the saved device copy captured before cloud syncing began. It replaces matching account data; backups are kept.</p>
      <button type="button" disabled={busy} onClick={recover}>Use this device’s saved data</button>
    </div>}
    {status && <p role="status">{status}</p>}
  </div>;
}
