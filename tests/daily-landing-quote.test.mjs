import test from 'node:test';
import assert from 'node:assert/strict';
import { closingTheme, localDay, selectDailyQuote, LANDING_QUOTES, quoteCollection, toggleFavouriteQuote } from '../src/dailyLandingQuote.js';
const conversation = { user_id: 'account-a', messages: [{ role: 'user', content: 'I am overwhelmed and need sleep' }, { role: 'assistant', content: 'Let us rest.' }], summary: { takeaway: 'You chose a clear career goal and next step toward your purpose.' } };
test('closing takeaway outweighs the opening issue', () => assert.equal(closingTheme(conversation), 'direction'));
test('without a takeaway, matching uses closing exchanges instead of opening topic', () => {
  const messages = [{ role: 'user', content: 'stress anxiety sleep rest' }, ...Array.from({ length: 4 }, () => ({ role: 'user', content: 'I want connection with friends and family' }))];
  assert.equal(closingTheme({ messages }), 'connection');
});
test('signed-out, first-time, and other-account history retain the welcome message', () => {
  assert.equal(selectDailyQuote(conversation, '2026-11-11', null), null);
  assert.equal(selectDailyQuote(null, '2026-11-11', 'account-a'), null);
  assert.equal(selectDailyQuote(conversation, '2026-11-11', 'account-b'), null);
});
test('daily selection is deterministic, attributed, and changes on consecutive days', () => {
  const first = selectDailyQuote(conversation, '2026-11-11', 'account-a');
  assert.deepEqual(first, selectDailyQuote(conversation, '2026-11-11', 'account-a'));
  assert.notEqual(first.quoteId, selectDailyQuote(conversation, '2026-11-12', 'account-a').quoteId);
  assert.ok(LANDING_QUOTES.find((quote) => quote.id === first.quoteId)?.source.startsWith('https://www.gutenberg.org/'));
});
test('day boundary uses local calendar fields', () => assert.equal(localDay(new Date(2026, 10, 11, 23, 59)), '2026-11-11'));

test('every daily quote belongs to the calm, clarity, and wellbeing collection', () => {
  const authors = new Set(['James Allen', 'Marcus Aurelius', 'Gautama Buddha', 'Ralph Waldo Emerson', 'Henry David Thoreau', 'Rabindranath Tagore', 'Emily Dickinson', 'William Wordsworth', 'William Blake']);
  for (const quote of LANDING_QUOTES) {
    assert.ok(quote.id.startsWith('wellbeing-'));
    assert.ok(authors.has(quote.author));
    assert.ok(quote.themes.length > 0);
    assert.ok(['www.gutenberg.org','poets.org'].includes(new URL(quote.source).hostname));
  }
  for (const theme of ['direction', 'rest', 'connection', 'confidence', 'acceptance', 'growth']) {
    assert.ok(LANDING_QUOTES.filter((quote) => quote.themes.includes(theme)).length >= 2);
  }
});

test('each new day excludes the last displayed quote across every topic change', () => {
  const topics = ['goal', 'rest', 'family', 'confidence', 'accept', 'grow'];
  for (const before of topics) for (const after of topics) {
    const history = (takeaway) => ({ ...conversation, summary: { takeaway } });
    const previous = selectDailyQuote(history(before), '2026-11-16', 'account-a');
    const next = selectDailyQuote(history(after), '2026-11-17', 'account-a', previous);
    assert.notEqual(next.quoteId, previous.quoteId, `${before} → ${after}`);
    assert.ok(LANDING_QUOTES.find((quote) => quote.id === next.quoteId).themes.includes(next.theme));
  }
});

test('returning after several days still gives a different relevant quote', () => {
  const previous = selectDailyQuote(conversation, '2026-11-11', 'account-a');
  for (let day = 12; day <= 30; day++) {
    const next = selectDailyQuote(conversation, `2026-11-${day}`, 'account-a', previous);
    assert.notEqual(next.quoteId, previous.quoteId);
  }
});

test('author cooldown survives saved history and long rotations', () => {
 let saved=null;
 const authors=[];
 for(let i=0;i<240;i++){
  const day=new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10);
  saved=selectDailyQuote(conversation,day,'account-a',saved);
  const author=LANDING_QUOTES.find(q=>q.id===saved.quoteId).author;
  assert.ok(!authors.slice(-5).includes(author));
  authors.push(author);
  saved=JSON.parse(JSON.stringify(saved));
 }
});
test('same-day quote stays stable after conversation topic changes', () => {
  const saved = selectDailyQuote(conversation, '2026-11-24', 'account-a');
  assert.deepEqual(selectDailyQuote({ ...conversation, summary: { takeaway: 'rest sleep calm' } }, saved.day, 'account-a', saved), saved);
});


test('each cycle retains twenty and replaces ten, protecting favourites', () => {
  let saved = null;
  const ids = [];
  for (let i = 0; i < 30; i++) {
    const day = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
    saved = selectDailyQuote(conversation, day, 'account-a', saved);
    ids.push(saved.quoteId);
  }
  const favourite = saved.collectionIds[25];
  const next = quoteCollection(saved,[favourite],true);
  assert.equal(next.collectionIds.length,30);
  assert.equal(next.collectionIds.filter(id=>saved.collectionIds.includes(id)).length,20);
  assert.ok(next.retainedIds.includes(favourite));
  const renewed = quoteCollection(next, [favourite], true);
  assert.ok(renewed.retainedIds.includes(favourite));
  assert.equal(renewed.collectionIds.filter(id => next.collectionIds.includes(id)).length, 20);
});
test('all favourites survive even when more than twenty quotes are hearted', () => {
  const favourites = LANDING_QUOTES.slice(0, 25).map(quote => quote.id);
  const collection = quoteCollection(null, favourites, true);
  assert.ok(favourites.every(id => collection.retainedIds.includes(id)));
  assert.equal(new Set(collection.collectionIds).size, collection.collectionIds.length);
});
test('heart toggles are reversible and ignore unknown quotes', () => {
  const id = LANDING_QUOTES[0].id;
  const saved = toggleFavouriteQuote([], id);
  assert.deepEqual(saved, [id]);
  assert.deepEqual(toggleFavouriteQuote(saved, id), []);
  assert.equal(toggleFavouriteQuote(saved, 'unknown'), saved);
});

test('large favourite collections include every favourite and at least twice as many non-favourites', () => {
  for (const count of [21, 25, 30, 40, 50, 60]) {
    const favourites = LANDING_QUOTES.slice(0, count).map(quote => quote.id);
    let collection = quoteCollection(null, favourites);
    for (let cycle = 0; cycle < 3; cycle++) {
      assert.ok(favourites.every(id => collection.collectionIds.includes(id)));
      assert.ok(collection.collectionIds.filter(id => !favourites.includes(id)).length >= count * 2);
      assert.equal(new Set(collection.collectionIds).size, collection.collectionIds.length);
      collection = quoteCollection(collection, favourites, true);
    }
  }
});

test('legacy saved quote histories keep the author gap after migration',()=>{
 const history=LANDING_QUOTES.filter((q,i,all)=>all.findIndex(other=>other.author===q.author)===i).slice(0,5);
 const previous={day:'2026-01-01',quoteId:history.at(-1).id,seenQuoteIds:history.map(q=>q.id)};
 const next=selectDailyQuote(conversation,'2026-01-02','account-a',previous);
 assert.ok(!history.some(q=>q.author===LANDING_QUOTES.find(q=>q.id===next.quoteId).author));
 assert.equal(next.recentQuoteIds.length,5);
});
