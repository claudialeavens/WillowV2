import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { randomUUID } from 'node:crypto';
import { mergeWellbeingReminders } from '../src/wellbeingReminder.js';
import { isFavouritePractice } from '../src/savedPracticeData.js';
import { isNoteDocument } from '../src/richNotes.js';
import { snapshotTracking, trackingChanges, trackingValue, mergeTrackingEntries } from '../src/trackingSyncData.js';

const source = (await readFile(new URL('../src/useTrackingRecord.js', import.meta.url), 'utf8'))
  .replace(/^import .*;\n/gm, '').replaceAll('export const ', 'const ')
  + '\nglobalThis.hook = useTrackingRecord; globalThis.finishSaves = finishTrackingSaves;';
const tick = () => new Promise((resolve) => setImmediate(resolve));
const settle = async () => { for (let i = 0; i < 8; i++) await tick(); };

function device(account, entries = {}) {
  const storage = new Map(Object.entries(entries));
  let slots = [];
  let effects = [];
  const instances = new Map();
  const listeners = new Map();
  let cursor = 0;
  let mounted = false;
  let logicalClock = 0;
  const context = {
    crypto: { randomUUID },
    mergeWellbeingReminders,
    isFavouritePractice,
    isNoteDocument,
    snapshotTracking, trackingChanges,
    accountTrackingClock: (_userId, kind) => (logicalClock = Math.max(Date.now(), logicalClock + 1, ...Object.values(account.entries?.[kind] ?? {}).map(entry => (entry.clock ?? 0) + 1))),
    loadAccountTracking: async (userId, kind) => {
      if (account.offline || account.id !== userId) throw new Error('Account unavailable');
      const value = account.metadata[`willow_tracking_${kind}`];
      return value === undefined ? null : { value: structuredClone(value), version: 1 };
    },
    saveAccountTracking: async (userId, kind, operations, options = {}) => {
      if (account.offline || account.id !== userId) throw new Error('Account unavailable');
      const key = `willow_tracking_${kind}`;
      account.entries ??= {};
      account.entries[kind] ??= snapshotTracking(account.metadata[key] ?? options.seedValue, kind, 0, 'seed');
      account.entries[kind] = mergeTrackingEntries(account.entries[kind], operations);
      account.metadata[key] = trackingValue(account.entries[kind]);
      account.writes++;
      return { value: structuredClone(account.metadata[key]), version: account.writes };
    },
    localStorage: { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    window: { addEventListener: (event, fn) => listeners.set(event, fn), removeEventListener: (event) => listeners.delete(event) },
    useRef: (initial) => { const i = cursor++; return slots[i] ??= { current: initial }; },
    useState: (initial) => { const state = slots, i = cursor++; if (!(i in state)) state[i] = initial; return [state[i], (value) => { state[i] = typeof value === 'function' ? value(state[i]) : value; }]; },
    useCallback: (fn) => fn,
    useEffect: (fn) => { if (!mounted) effects.push(fn); },
    supabase: { auth: {
      getUser: async () => ({ data: { user: account.id ? { id: account.id, user_metadata: structuredClone(account.metadata) } : null }, error: account.offline ? new Error('offline') : null }),
      updateUser: async ({ data }) => {
        if (account.offline) return { error: new Error('offline') };
        Object.assign(account.metadata, structuredClone(data));
        account.writes++;
        return { error: null };
      },
    } },
  };
  vm.runInNewContext(source, context);
  return {
    storage,
    render(kind = 'focus', id = 'user-a', initial = null, legacy = 'legacy', instance = 'default') {
      if (!instances.has(instance)) instances.set(instance, { slots: [], effects: [], mounted: false });
      const component = instances.get(instance);
      slots = component.slots; effects = component.effects; mounted = component.mounted;
      cursor = 0;
      const result = context.hook(kind, id, initial, legacy);
      if (!mounted) { mounted = true; component.mounted = true; effects.forEach((fn) => fn()); }
      return result;
    },
    focus: () => listeners.get('focus')?.(),
    online: () => listeners.get('online')?.(),
    finishSaves: () => context.finishSaves(),
  };
}
const account = () => ({ id: 'user-a', metadata: {}, writes: 0 });

test('saves account data and restores it in a different browser and a fresh sign-in', async () => {
  const user = account();
  const first = device(user);
  first.render(); await settle();
  first.render().update({ text: 'Rest more', reason: 'More energy' }); await settle();
  const second = device(user);
  second.render(); await settle();
  assert.equal(second.render().value.text, 'Rest more');
  const signedInAgain = device(user);
  signedInAgain.render(); await settle();
  assert.equal(signedInAgain.render().value.reason, 'More energy');
});

test('imports old account browser data when no account record exists', async () => {
  const user = account();
  const browser = device(user, { legacy: JSON.stringify({ text: 'Sleep', reason: 'Rest' }) });
  browser.render(); await settle();
  assert.equal(user.metadata.willow_tracking_focus.text, 'Sleep');
});

test('existing account reminder wins over an old browser import', async () => {
  const user = account();
  user.metadata.willow_tracking_focus = { text: 'Current', reason: '' };
  const browser = device(user, { legacy: JSON.stringify({ text: 'Old', reason: '' }) });
  browser.render(); await settle();
  assert.equal(browser.render().value.text, 'Current');
  assert.equal(user.writes, 0);
});

test('offline edits remain pending and retry on reconnect', async () => {
  const user = account();
  const browser = device(user);
  browser.render(); await settle();
  user.offline = true;
  browser.render().update({ text: 'Breathe', reason: '' }); await settle();
  assert.match(browser.render().status, /sync unavailable/);
  user.offline = false;
  await browser.online(); await settle();
  assert.equal(user.metadata.willow_tracking_focus.text, 'Breathe');
  assert.equal(browser.render().status, '');
});

test('guest data stays local and cannot overwrite another account', async () => {
  const user = account();
  const browser = device(user);
  browser.render('focus', null); await settle();
  browser.render('focus', null).update({ text: 'Guest', reason: '' }); await settle();
  assert.equal(user.writes, 0);
  const other = device(user);
  other.render('focus', 'user-b'); await settle();
  other.render('focus', 'user-b').update({ text: 'Wrong account', reason: '' }); await settle();
  assert.equal(user.writes, 0);
});

test('habit check-ins and notes restore on another device', async () => {
  const user = account();
  const habit = { title: 'Walk', intention: 'Fresh air', days: ['2026-11-3'], note: 'Calmer' };
  const browser = device(user);
  browser.render('habit', 'user-a', habit); await settle();
  browser.render('habit', 'user-a', habit).update(habit); await settle();
  const other = device(user);
  other.render('habit', 'user-a', habit); await settle();
  assert.deepEqual(JSON.parse(JSON.stringify(other.render('habit', 'user-a', habit).value)), habit);
});

test('focus refresh picks up changes made on another device', async () => {
  const user = account();
  const browser = device(user);
  browser.render(); await settle();
  user.metadata.willow_tracking_focus = { text: 'New focus', reason: '' };
  await browser.focus(); await settle();
  assert.equal(browser.render().value.text, 'New focus');
});

test('rapid updates retain the final value', async () => {
  const user = account();
  const browser = device(user);
  browser.render(); await settle();
  for (let i = 0; i < 15; i++) browser.render().update({ text: `Update ${i}`, reason: '' });
  await settle();
  assert.equal(user.metadata.willow_tracking_focus.text, 'Update 14');
});

test('sign-out waits for in-flight tracking writes', async () => {
  const user = account();
  const browser = device(user);
  browser.render(); await settle();
  browser.render().update({ text: 'Before sign-out', reason: '' });
  await browser.finishSaves();
  user.id = null;
  assert.equal(user.metadata.willow_tracking_focus.text, 'Before sign-out');
});

test('separate goal names and check-ins sync and restore with the habit', async () => {
  const user = account();
  const habit = { title: 'Movement', intention: 'Feel good', days: ['2026-11-2'], note: '', goals: [{ id: 'meditation', title: 'Meditation', days: ['2026-11-3'] }] };
  const first = device(user);
  first.render('habit', 'user-a', habit); await settle();
  first.render('habit', 'user-a', habit).update(habit); await first.finishSaves();
  const second = device(user);
  second.render('habit', 'user-a', { ...habit, goals: [] }); await settle();
  assert.deepEqual(JSON.parse(JSON.stringify(second.render('habit', 'user-a', habit).value)), habit);
});

test('combined wellbeing intention preserves both earlier account reminders', async () => {
  const user = account();
  user.metadata.willow_tracking_focus = { text: 'Sleep better', reason: 'Feel rested' };
  user.metadata.willow_tracking_intention = { text: 'Pause more', reason: 'Feel calm' };
  const browser = device(user);
  browser.render('wellbeing'); await settle();
  assert.equal(browser.render('wellbeing').value.text, 'Sleep better\n\nPause more');
  assert.equal(user.metadata.willow_tracking_wellbeing.reason, 'Feel rested\n\nFeel calm');
  const second = device(user);
  second.render('wellbeing'); await settle();
  assert.equal(second.render('wellbeing').value.text, 'Sleep better\n\nPause more');
});

test('combined reminder takes priority after being edited', async () => {
  const user = account();
  user.metadata.willow_tracking_focus = { text: 'Old focus', reason: '' };
  user.metadata.willow_tracking_wellbeing = { text: 'My current intention', reason: '' };
  const browser = device(user);
  browser.render('wellbeing'); await settle();
  assert.equal(browser.render('wellbeing').value.text, 'My current intention');
});

test('old guest focus and intention combine locally without account writes', async () => {
  const user = account();
  const browser = device(user, {
    'willow-focus-reminder:guest': JSON.stringify({ text: 'Rest', reason: '' }),
    'willow-intention-reminder:guest': JSON.stringify({ text: 'Breathe', reason: '' }),
  });
  assert.equal(browser.render('wellbeing', null).value.text, 'Rest\n\nBreathe');
  await settle();
  assert.equal(user.writes, 0);
});

test('custom reminders can be added, edited, removed, and restored on another device', async () => {
  const user = account();
  const first = device(user);
  first.render('reminders', 'user-a', []); await settle();
  const saved = [{ id: 'breath', title: 'Take a breath', message: 'Pause. You have time.' }];
  first.render('reminders', 'user-a', []).update(saved); await first.finishSaves();
  const second = device(user);
  second.render('reminders', 'user-a', []); await settle();
  assert.equal(second.render('reminders', 'user-a', []).value[0].message, 'Pause. You have time.');
  second.render('reminders', 'user-a', []).update((current) => current.map((item) => ({ ...item, message: 'One step at a time.' })));
  await second.finishSaves();
  assert.equal(user.metadata.willow_tracking_reminders[0].message, 'One step at a time.');
  second.render('reminders', 'user-a', []).update([]); await second.finishSaves();
  assert.deepEqual(user.metadata.willow_tracking_reminders, []);
});

test('daily quote selection restores from the account with its original date and theme', async () => {
  const user = account();
  const first = device(user);
  first.render('dailyQuote', 'user-a', null); await settle();
  first.render('dailyQuote', 'user-a', null).update({ day: '2026-11-11', theme: 'direction', quoteId: 'trust' });
  await first.finishSaves();
  const second = device(user);
  second.render('dailyQuote', 'user-a', null); await settle();
  assert.equal(second.render('dailyQuote', 'user-a', null).value.quoteId, 'trust');
  assert.equal(second.render('dailyQuote', 'user-a', null).value.day, '2026-11-11');
});

test('hidden petal recommendations sync to another device and can be restored', async () => {
  const user = account();
  const first = device(user);
  first.render('petalRecommendations', 'user-a', { dismissed: [] }); await settle();
  first.render('petalRecommendations', 'user-a', { dismissed: [] }).update({ dismissed: ['conversation:replytoemails'] });
  await first.finishSaves();
  const second = device(user);
  second.render('petalRecommendations', 'user-a', { dismissed: [] }); await settle();
  assert.equal(second.render('petalRecommendations', 'user-a', { dismissed: [] }).value.dismissed[0], 'conversation:replytoemails');
  second.render('petalRecommendations', 'user-a', { dismissed: [] }).update({ dismissed: [] });
  await second.finishSaves();
  assert.deepEqual(user.metadata.willow_tracking_petalRecommendations.dismissed, []);
});

test('custom petal items save across devices and remain intact when items are hidden or restored', async () => {
  const user = account();
  const first = device(user);
  first.render('petalRecommendations', 'user-a', { dismissed: [] }); await settle();
  const custom = [{ id: 'custom:one', petal: 'Meaning & purpose', text: 'Reflect on my priorities' }];
  first.render('petalRecommendations', 'user-a', { dismissed: [] }).update({ dismissed: [], custom });
  await first.finishSaves();
  const second = device(user);
  second.render('petalRecommendations', 'user-a', { dismissed: [] }); await settle();
  assert.equal(second.render('petalRecommendations', 'user-a', { dismissed: [] }).value.custom[0].text, 'Reflect on my priorities');
  second.render('petalRecommendations', 'user-a', { dismissed: [] }).update(current => ({ ...current, dismissed: ['custom:one'] }));
  await second.finishSaves();
  assert.deepEqual(user.metadata.willow_tracking_petalRecommendations.custom, custom);
  second.render('petalRecommendations', 'user-a', { dismissed: [] }).update(current => ({ ...current, dismissed: [] }));
  await second.finishSaves();
  assert.deepEqual(user.metadata.willow_tracking_petalRecommendations.custom, custom);
});

test('action-item text edits restore on another device', async () => {
  const user = account();
  const first = device(user);
  first.render('petalRecommendations', 'user-a', { dismissed: [] }); await settle();
  first.render('petalRecommendations', 'user-a', { dismissed: [] }).update({ dismissed: [], edits: { 'archive:one': 'Reply to important emails' } });
  await first.finishSaves();
  const second = device(user);
  second.render('petalRecommendations', 'user-a', { dismissed: [] }); await settle();
  assert.equal(second.render('petalRecommendations', 'user-a', { dismissed: [] }).value.edits['archive:one'], 'Reply to important emails');
});

test('petal rotation pause and pinned item persist across devices until resumed', async () => {
  const user = account();
  const initial = { paused: false, itemId: null };
  const first = device(user);
  first.render('petalRotation', 'user-a', initial); await settle();
  first.render('petalRotation', 'user-a', initial).update({ paused: true, itemId: 'archive:one' });
  await first.finishSaves();
  const second = device(user);
  second.render('petalRotation', 'user-a', initial); await settle();
  assert.equal(second.render('petalRotation', 'user-a', initial).value.paused, true);
  assert.equal(second.render('petalRotation', 'user-a', initial).value.itemId, 'archive:one');
  second.render('petalRotation', 'user-a', initial).update(initial);
  await second.finishSaves();
  const third = device(user);
  third.render('petalRotation', 'user-a', initial); await settle();
  assert.equal(third.render('petalRotation', 'user-a', initial).value.paused, false);
  assert.equal(third.render('petalRotation', 'user-a', initial).value.itemId, null);
});

test('action completion counts restore on another device and support repeated completions', async () => {
  const user = account();
  const first = device(user);
  first.render('petalRecommendations', 'user-a', { dismissed: [] }); await settle();
  first.render('petalRecommendations', 'user-a', { dismissed: [] }).update({ dismissed: [], completions: { 'archive:one': 3 } });
  await first.finishSaves();
  const second = device(user);
  second.render('petalRecommendations', 'user-a', { dismissed: [] }); await settle();
  assert.equal(second.render('petalRecommendations', 'user-a', { dismissed: [] }).value.completions['archive:one'], 3);
  second.render('petalRecommendations', 'user-a', { dismissed: [] }).update(current => ({ ...current, completions: { ...current.completions, 'archive:one': 4 } }));
  await second.finishSaves();
  assert.equal(user.metadata.willow_tracking_petalRecommendations.completions['archive:one'], 4);
});

test('petal action order restores on another device without losing completions or edits', async () => {
  const user = account();
  const first = device(user);
  first.render('petalRecommendations', 'user-a', { dismissed: [] }); await settle();
  first.render('petalRecommendations', 'user-a', { dismissed: [] }).update({ dismissed: [], order: { 'Feeling connected': ['third', 'first', 'second'] }, completions: { first: 2 }, edits: { second: 'Call Mum' } });
  await first.finishSaves();
  const second = device(user);
  second.render('petalRecommendations', 'user-a', { dismissed: [] }); await settle();
  const saved = second.render('petalRecommendations', 'user-a', { dismissed: [] }).value;
  assert.deepEqual(Array.from(saved.order['Feeling connected']), ['third', 'first', 'second']);
  assert.equal(saved.completions.first, 2);
  assert.equal(saved.edits.second, 'Call Mum');
});

test('petal action notes survive account sync, editing, removal and offline reload', async () => {
  const user = account();
  const first = device(user);
  const render = target => target.render('petalRecommendations', 'user-a', { dismissed: [] });
  render(first); await settle();
  render(first).update(current => ({ ...current, notes: { 'archive:one': 'Imagine a quieter working week.\nTalk it over.' } }));
  await settle();
  const second = device(user);
  render(second); await settle();
  assert.equal(render(second).value.notes['archive:one'], 'Imagine a quieter working week.\nTalk it over.');
  render(second).update(current => ({ ...current, notes: { ...current.notes, 'archive:one': 'Updated reflection' } }));
  await settle();
  assert.equal(user.metadata.willow_tracking_petalRecommendations.notes['archive:one'], 'Updated reflection');
  user.offline = true;
  render(second).update(current => ({ ...current, notes: { ...current.notes, 'archive:one': 'Offline reflection' } }));
  await settle();
  const reloaded = device(user, Object.fromEntries(second.storage));
  render(reloaded); await settle();
  assert.equal(render(reloaded).value.notes['archive:one'], 'Offline reflection');
  user.offline = false;
  reloaded.online(); await settle();
  assert.equal(user.metadata.willow_tracking_petalRecommendations.notes['archive:one'], 'Offline reflection');
  render(reloaded).update(current => ({ ...current, notes: { ...current.notes, 'archive:one': '' } }));
  await settle();
  const third = device(user);
  render(third); await settle();
  assert.equal(render(third).value.notes['archive:one'], '');
});

test('favourite practice links, embeds, and device-file references restore through account sync', async () => {
  const user = account();
  const first = device(user);
  const kind = 'favouritePractices';
  first.render(kind, user.id, []); await settle();
  const saved = [
    { id: 'link', label: 'Evening practice', kind: 'link', url: 'https://example.com/rest' },
    { id: 'embed', label: 'Quiet moments', kind: 'html', html: '<p>A restful practice</p>' },
    { id: 'audio', label: 'My audio', kind: 'file', filename: 'rest.mp3', mediaType: 'audio' },
  ];
  first.render(kind, user.id, []).update(saved); await settle();
  const second = device(user);
  second.render(kind, user.id, []); await settle();
  assert.deepEqual(JSON.parse(JSON.stringify(second.render(kind, user.id, []).value)), saved);
  assert.equal(user.writes, 1);
});

test('formatted note documents and independent note categories survive account sync', async () => {
  const user = account();
  const first = device(user);
  const kind = 'petalRecommendations';
  first.render(kind, user.id, { dismissed: [] }); await settle();
  const document = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'A joyful moment', marks: [{ type: 'bold' }] }] }] };
  first.render(kind, user.id, { dismissed: [] }).update({ dismissed: [], notes: { 'note:1': 'A joyful moment' }, noteTitles: { 'note:1': 'My joyful moments' }, noteDocuments: { 'note:1': document }, noteItems: { 'note:1': { id: 'note:1', text: 'My journal', petal: 'Joy & enjoyment' } } }); await settle();
  const second = device(user);
  second.render(kind, user.id, { dismissed: [] }); await settle();
  const restored = second.render(kind, user.id, { dismissed: [] }).value;
  assert.deepEqual(JSON.parse(JSON.stringify(restored.noteDocuments['note:1'])), document);
  assert.equal(restored.noteItems['note:1'].petal, 'Joy & enjoyment');
  assert.equal(restored.noteTitles['note:1'], 'My joyful moments');
});

test('all pinned IDs and the primary pin restore across account sessions', async () => {
  const user = account();
  const first = device(user);
  first.render('petalRotation', user.id, { paused: false, itemId: null }); await settle();
  first.render('petalRotation', user.id, { paused: false, itemId: null }).update({ paused: true, itemId: 'two', pinnedIds: ['one', 'two', 'three'] }); await settle();
  const second = device(user);
  second.render('petalRotation', user.id, { paused: false, itemId: null }); await settle();
  const saved = second.render('petalRotation', user.id, { paused: false, itemId: null }).value;
  assert.equal(saved.itemId, 'two');
  assert.deepEqual(JSON.parse(JSON.stringify(saved.pinnedIds)), ['one', 'two', 'three']);
});

test('hearted quotes restore in another browser and remain isolated by account', async () => {
  const owner = account();
  const first = device(owner);
  first.render('favouriteQuotes', owner.id, []);
  await settle();
  first.render('favouriteQuotes', owner.id, []).update(['wellbeing-calm-power', 'wellbeing-change']);
  await first.finishSaves();
  const second = device(owner);
  second.render('favouriteQuotes', owner.id, []);
  await settle();
  assert.deepEqual(JSON.parse(JSON.stringify(second.render('favouriteQuotes', owner.id, []).value)), ['wellbeing-calm-power', 'wellbeing-change']);
  const stranger = device({ id: 'user-b', metadata: {}, writes: 0 });
  stranger.render('favouriteQuotes', 'user-b', []);
  await settle();
  assert.equal(stranger.render('favouriteQuotes', 'user-b', []).value.length, 0);
});


test('weekly title saves immediately update a mounted dropdown while offline, and later checkbox edits preserve the title', async () => {
  const user = account(); user.offline = true;
  const original = { title: 'Daily walk', intention: 'Feel well', days: [], note: '', goals: [{ id: 'stretch', title: 'Stretch', days: [] }] };
  const browser = device(user, { 'willow-tracking-v1:user-a:habit': JSON.stringify({ value: original, pending: false }) });
  const menu = () => browser.render('habit', 'user-a', null, 'legacy', 'menu');
  const editor = () => browser.render('habit', 'user-a', null, 'legacy', 'editor');
  menu(); editor(); await settle();
  editor().update(current => ({ ...current, title: 'A gentle walk after lunch', goals: current.goals.map(goal => ({ ...goal, title: 'Evening stretch and breathing' })) }));
  assert.equal(menu().value.title, 'A gentle walk after lunch');
  assert.equal(menu().value.goals[0].title, 'Evening stretch and breathing');
  menu().update(current => ({ ...current, days: ['2026-12-07'] }));
  assert.equal(editor().value.title, 'A gentle walk after lunch');
  assert.equal(editor().value.days[0], '2026-12-07');
  await settle();
  assert.equal(JSON.parse(browser.storage.get('willow-tracking-v1:user-a:habit')).pending, true);
});

test('previously loved quotes survive offline removal history saves, reconnect, and a different browser without leaking accounts', async () => {
  const owner = account(); owner.offline = true;
  const first = device(owner);
  first.render('removedFavouriteQuotes', owner.id, []); await settle();
  first.render('removedFavouriteQuotes', owner.id, []).update(['wellbeing-calm-power']);
  await first.finishSaves();
  assert.equal(JSON.parse(first.storage.get(`willow-tracking-v1:${owner.id}:removedFavouriteQuotes`)).pending, true);
  owner.offline = false; first.online(); await settle();
  const second = device(owner);
  second.render('removedFavouriteQuotes', owner.id, []); await settle();
  assert.equal(second.render('removedFavouriteQuotes', owner.id, []).value[0], 'wellbeing-calm-power');
  const stranger = device({ id: 'user-b', metadata: {}, writes: 0 });
  stranger.render('removedFavouriteQuotes', 'user-b', []); await settle();
  assert.equal(stranger.render('removedFavouriteQuotes', 'user-b', []).value.length, 0);
});
