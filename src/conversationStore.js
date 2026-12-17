import { supabase } from './supabase';

const STORAGE_KEY = 'willow_conversations_v1';
const archiveLoads = new Map();
const archiveVersions = new Map();
const archiveQueues = new Map();
const journalKey = userId => `willow-conversation-pending-v2:${userId}`;
const readJournal = userId => {
  try { return JSON.parse(window.localStorage.getItem(journalKey(userId)) ?? '{}'); } catch { return {}; }
};
const writeJournal = (userId, journal) => window.localStorage.setItem(journalKey(userId), JSON.stringify(journal));
const notifyArchive = (userId, synced = false) => {
  if (typeof window.dispatchEvent === 'function' && typeof CustomEvent !== 'undefined') window.dispatchEvent(new CustomEvent('willow-archive-updated', { detail: { userId, synced } }));
};
const queueArchive = (userId, id, operation) => {
  const journal = readJournal(userId);
  journal[id] = { ...operation, revision: createConversationId() };
  writeJournal(userId, journal);
};

export const finishConversationSaves = () => Promise.allSettled([...archiveQueues.values()]);
export const flushConversationSaves = userId => {
  if (!userId) return Promise.resolve();
  const next = (archiveQueues.get(userId) ?? Promise.resolve()).catch(() => {}).then(async () => {
    const { data, error } = await supabase.auth.getSession();
    if (error || data.session?.user?.id !== userId) throw error ?? new Error('Account changed');
    for (const [id, operation] of Object.entries(readJournal(userId))) {
      const result = operation.type === 'delete'
        ? await supabase.rpc('willow_delete_conversation', { p_user_id: userId, p_conversation_id: id })
        : await supabase.rpc('willow_store_conversation', { p_record: operation.record });
      if (result.error) throw result.error;
      const journal = readJournal(userId);
      if (journal[id]?.revision === operation.revision) { delete journal[id]; writeJournal(userId, journal); }
    }
    archiveVersions.delete(userId);
  });
  archiveQueues.set(userId, next);
  return next;
};

const readLocalConversations = () => {
  try {
    const value = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
};

const writeLocalConversations = (conversations) => {
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(conversations),
  );
};

const saveLocalConversation = (conversation) => {
  const conversations = readLocalConversations().filter((item) => item.id !== conversation.id);
  writeLocalConversations(
    [conversation, ...conversations].sort(
      (left, right) => new Date(right.updated_at) - new Date(left.updated_at),
    ),
  );
};

export const createConversationId = () =>
  window.crypto?.randomUUID?.() ?? `willow-${Date.now()}-${Math.random().toString(36).slice(2)}`;

export const buildConversationSummary = (messages, phaseAssessment) => {
  const userMessages = messages.filter((message) => message.role === 'user' && message.content.trim());
  const assistantMessages = messages.filter(
    (message) => message.role === 'assistant' && message.content.trim(),
  );
  const opening = userMessages[0]?.content.trim() ?? '';
  const latest = assistantMessages.at(-1)?.content.trim() ?? '';
  const phase = phaseAssessment?.phase
    ? `${phaseAssessment.phase.charAt(0)}${phaseAssessment.phase.slice(1).toLowerCase()}`
    : 'Conversation';
  const focus = opening.length > 120 ? `${opening.slice(0, 117)}…` : opening;
  const whereLeftOff = latest.length > 180 ? `${latest.slice(0, 177)}…` : latest;

  return {
    phase,
    focus: focus || 'You were finding the right place to begin.',
    whereLeftOff: whereLeftOff || 'Willow was listening for what would help next.',
    highlights: userMessages.slice(-3).map((message) => message.content.trim().slice(0, 180)),
  };
};

export const getLocalArchive = (userId) =>
  readLocalConversations().filter((record) => record.user_id === (userId ?? null));

export const getLocalLatestConversation = userId => !userId ? null : getLocalArchive(userId)
  .filter(record=>record.messages?.some(message=>message.role==='user'))
  .sort((a,b)=>String(b.updated_at ?? '').localeCompare(String(a.updated_at ?? '')))[0] ?? null;

export const getArchive = userId => {
  if (!userId) return Promise.resolve({ records: getLocalArchive(userId), synced: false });
  if (!archiveLoads.has(userId)) archiveLoads.set(userId, syncArchive(userId).finally(() => archiveLoads.delete(userId)));
  return archiveLoads.get(userId);
};

const fetchArchiveRows = async (table, userId, columns) => {
  const rows = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await supabase.from(table).select(columns).eq('user_id', userId).order(table === 'willow_conversations' ? 'id' : 'conversation_id').range(offset, offset + 99);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < 100) return rows;
  }
};

async function syncArchive(userId) {
  try {
    const { data: revision, error: revisionError } = await supabase.rpc('willow_archive_version', { p_user_id: userId });
    if (revisionError) throw revisionError;
    if (archiveVersions.get(userId) === revision && !Object.keys(readJournal(userId)).length) return { records: getLocalArchive(userId), synced: true };
    const [rows, tombstones] = await Promise.all([
      fetchArchiveRows('willow_conversations', userId, '*'),
      fetchArchiveRows('willow_conversation_deletions', userId, 'conversation_id'),
    ]);
    const deleted = new Set(tombstones.map(row => row.conversation_id));
    const records = new Map(rows.filter(row => row.user_id === userId && !deleted.has(row.id)).map(row => [row.id, row]));
    for (const local of getLocalArchive(userId)) {
      if (deleted.has(local.id) || readJournal(userId)[local.id]?.type === 'delete') continue;
      const remote = records.get(local.id);
      if (!remote || local.updated_at > remote.updated_at) {
        records.set(local.id, local);
        if (!readJournal(userId)[local.id]) queueArchive(userId, local.id, { type: 'save', record: local });
      }
    }
    const hadPending = Object.keys(readJournal(userId)).length > 0;
    if (hadPending) {
      await flushConversationSaves(userId);
      const fresh = await fetchArchiveRows('willow_conversations', userId, '*');
      for (const remote of fresh) if (remote.user_id === userId && !deleted.has(remote.id)) records.set(remote.id, remote);
    }
    // A save made while the fetch was in flight remains visible and pending.
    for (const [id, operation] of Object.entries(readJournal(userId))) {
      if (operation.type === 'delete') records.delete(id);
      else if (!deleted.has(id)) records.set(id, operation.record);
    }
    for (const id of deleted) records.delete(id);
    const merged = [...records.values()].sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
    writeLocalConversations([...readLocalConversations().filter(record => record.user_id !== userId), ...merged]);
    if (!hadPending) archiveVersions.set(userId, revision);
    notifyArchive(userId, true);
    return { records: merged, synced: true };
  } catch (error) {
    console.warn('Account history will retry when the connection returns.', error);
    return { records: getLocalArchive(userId), synced: false };
  }
}

export const recordActivity = (title, userId) => {
  const now = new Date().toISOString();
  return saveConversation({
    id: createConversationId(), mode: 'break', title, messages: [],
    summary: { kind: 'activity', focus: title, whereLeftOff: 'Started this practice.' },
    created_at: now, updated_at: now,
  }, userId);
};

export const saveConversation = async (conversation, userId) => {
  const record = { ...conversation, user_id: userId ?? null };
  saveLocalConversation(record);
  if (!userId) return record;

  queueArchive(userId, record.id, { type: 'save', record });
  notifyArchive(userId);
  try { await flushConversationSaves(userId); }
  catch (error) { console.warn('Conversation saved locally; account sync will retry.', error); }
  return record;
};

export const getLatestConversation = async userId => {
  if (!userId) return null;
  const archive = await getArchive(userId);
  return archive.records.filter(record => record.user_id === userId && record.messages?.some(message => message.role === 'user'))
    .sort((a, b) => String(b.updated_at ?? '').localeCompare(String(a.updated_at ?? '')))[0] ?? null;
};

export const deleteConversation = async (conversationId, userId) => {
  writeLocalConversations(readLocalConversations().filter(conversation => !(conversation.id === conversationId && conversation.user_id === (userId ?? null))));
  if (!userId) return;
  queueArchive(userId, conversationId, { type: 'delete' });
  notifyArchive(userId);
  try { await flushConversationSaves(userId); }
  catch (error) { console.warn('Conversation deletion saved locally; account sync will retry.', error); }
};
