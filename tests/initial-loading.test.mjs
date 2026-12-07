import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { primeSessionTracking } from '../src/sessionTrackingCache.js';
import { LANDING_QUOTES, localDay, selectDailyQuote } from '../src/dailyLandingQuote.js';

const source = fs.readFileSync(new URL('../src/useDailyLandingQuote.js', import.meta.url), 'utf8').replace(/^import .*;\n/gm, '').replace('export const useDailyLandingQuote', 'const useDailyLandingQuote') + '\nresult = useDailyLandingQuote("account-a", undefined);';
function render(saved, conversation) {
  const context = { useState: fn => [fn(), () => {}], useMemo: fn => fn(), useEffect: () => {}, useFavouriteQuotes: () => ({ favouriteIds: [], loading: true }), useTrackingRecord: () => ({ value: saved, loading: true, update: () => { throw Error('must not save during render'); } }), getLocalLatestConversation: () => conversation, LANDING_QUOTES, localDay, selectDailyQuote };
  vm.createContext(context); vm.runInContext(source, context); return context.result;
}
test('shows today’s saved quote on the first render while cloud requests remain pending', () => {
  const saved = { day: localDay(), quoteId: LANDING_QUOTES[4].id, theme: 'rest' };
  assert.equal(render(saved, null).quote.id, saved.quoteId);
  assert.equal(render(saved, null).pending, false);
});
test('selects a new day quote immediately from owned local history', () => {
  const history = { user_id: 'account-a', messages: [{ role: 'user', content: 'I need rest and sleep.' }] };
  const saved = { day: '2000-01-01', quoteId: LANDING_QUOTES[4].id, theme: 'rest' };
  const result = render(saved, history);
  assert.equal(result.quote.id, selectDailyQuote(history, localDay(), 'account-a', saved, []).quoteId);
  assert.equal(result.pending, false);
});
test('uncached accounts wait without showing a misleading first-time message', () => {
  const result = render(null, null);
  assert.equal(result.quote, null);
  assert.equal(result.pending, true);
});
test('session metadata primes account caches and preserves pending local updates', () => {
  const entries = new Map(); const storage = { getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value) };
  const key = 'willow-tracking-v1:a:dailyQuote';
  primeSessionTracking({ id: 'a', user_metadata: { willow_tracking_dailyQuote: { day: 'today' }, unrelated: 'ignored' } }, storage);
  assert.equal(JSON.parse(entries.get(key)).value.day, 'today');
  storage.setItem(key, JSON.stringify({ value: { day: 'pending' }, pending: true }));
  primeSessionTracking({ id: 'a', user_metadata: { willow_tracking_dailyQuote: { day: 'old' } } }, storage);
  assert.equal(JSON.parse(entries.get(key)).value.day, 'pending');
  assert.equal(entries.size, 1);
});
