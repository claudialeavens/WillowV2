import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, FileText, X } from 'lucide-react';
import { useTrackingRecord } from './useTrackingRecord';
import { getArchive } from './conversationStore';
import { buildContentSummary, downloadPdf, downloadDocument } from './contentDownload';

export const DownloadContent = ({ userId, onClose }) => {
  const dialog = useRef(null);
  const [archive, setArchive] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const habit = useTrackingRecord('habit', userId, null, `willow-daily-habit:${userId ?? 'guest'}`);
  const reminders = useTrackingRecord('reminders', userId, [], `willow-custom-reminders:${userId ?? 'guest'}`);
  const preferences = useTrackingRecord('petalRecommendations', userId, { dismissed: [] }, `willow-petal-recommendations:${userId ?? 'guest'}`);
  const rotation = useTrackingRecord('petalRotation', userId, { paused: false, itemId: null });
  useEffect(() => {
    dialog.current?.showModal();
    let active = true;
    void getArchive(userId).then(result => { if (active) setArchive(result); }).catch(() => { if (active) setError('Could not load your content. Close this window and try again.'); });
    return () => { active = false; };
  }, [userId]);
  const loading = !archive || [habit, reminders, preferences, rotation].some(record => record.loading);
  const exportContent = async format => {
    setBusy(true); setError(''); setStatus('Preparing your download…');
    try {
      let reviewCache = {};
      try { reviewCache = JSON.parse(localStorage.getItem(`willow-petal-review-v1:${userId ?? 'guest'}`) ?? '{}'); } catch { /* Resolve uncached actions from their conversations. */ }
      const summary = buildContentSummary({ habit: habit.value, reminders: reminders.value, preferences: preferences.value, rotation: rotation.value, records: archive.records, reviewCache, userId });
      if (format === 'pdf') await downloadPdf(summary);
      else await downloadDocument(summary);
      setStatus('Your download is ready.');
    } catch { setStatus(''); setError('Could not create your download. Please try again.'); }
    finally { setBusy(false); }
  };
  const syncUnavailable = userId && (archive && !archive.synced || [habit, reminders, preferences, rotation].some(record => record.status.includes('unavailable')));
  return createPortal(<dialog ref={dialog} className="download-content-dialog" aria-labelledby="download-content-heading" onCancel={event => { event.preventDefault(); onClose(); }}>
    <button type="button" className="download-content-close" aria-label="Close download content" onClick={onClose} autoFocus><X aria-hidden="true" /></button>
    <h2 id="download-content-heading">Download content</h2>
    <p>Keep a copy of Today’s check-in, My reminders, and My petals, including every saved note in full and which actions are pinned.</p>
    {syncUnavailable && <p role="status">Account sync is unavailable. This download uses the content saved on this device.</p>}
    <div className="download-content-options">
      <button type="button" disabled={loading || busy} onClick={() => void exportContent('pdf')}><Download aria-hidden="true" /><span><strong>PDF summary</strong><small>A thoughtfully formatted copy to read or print.</small></span></button>
      <button type="button" disabled={loading || busy} onClick={() => void exportContent('text')}><FileText aria-hidden="true" /><span><strong>Editable text document</strong><small>A Word (.docx) document that preserves your note formatting.</small></span></button>
    </div>
    <p role="status">{loading && !error ? 'Loading your content…' : status}</p>
    {error && <p role="alert">{error}</p>}
  </dialog>, document.body);
};
