import { ADDITIONAL_LANDING_QUOTES } from './additionalLandingQuotes.js';
const WALDEN = 'https://www.gutenberg.org/cache/epub/205/pg205-images.html';
const NATURE = 'https://www.gutenberg.org/cache/epub/29433/pg29433-images.html';
const EMERSON = 'https://www.gutenberg.org/files/2944/2944-h/2944-h.htm';
const ALLEN = 'https://www.gutenberg.org/files/4507/4507-h/4507-h.htm';
const MARCUS = 'https://www.gutenberg.org/files/15877/15877-h/15877-h.htm';
const DHAMMAPADA = 'https://www.gutenberg.org/files/2017/2017-h/2017-h.htm';
// Source-verified quotations/excerpts; excerpt capitalization and final punctuation normalized. Sources are retained for editorial checks,
// but only the quote and author are displayed. Short excerpts omit surrounding text without changing their meaning.
export const LANDING_QUOTES = [
  { id:'wellbeing-dickinson-hope', text:'Hope is the thing with feathers That perches in the soul.', author:'Emily Dickinson', source:'https://poets.org/poem/hope-thing-feathers-254', themes:['growth','confidence'] },
  { id:'wellbeing-wordsworth-rainbow', text:'My heart leaps up when I behold A rainbow in the sky.', author:'William Wordsworth', source:'https://poets.org/poem/my-heart-leaps', themes:['growth','rest','acceptance'] },
  { id:'wellbeing-blake-infinity', text:'Hold Infinity in the palm of your hand And Eternity in an hour.', author:'William Blake', source:'https://poets.org/poem/auguries-innocence', themes:['rest','acceptance'] },
  { id: 'wellbeing-calm-power', text: 'Calmness is power.', author: 'James Allen', source: ALLEN, themes: ['confidence', 'direction', 'growth', 'rest'] },
  { id: 'wellbeing-tranquil-action', text: 'The more tranquil a man becomes, the greater is his success, his influence, his power for good.', author: 'James Allen', source: ALLEN, themes: ['direction', 'growth', 'confidence', 'connection'] },
  { id: 'wellbeing-ordered-mind', text: 'Tranquillity is nothing else than the good ordering of the mind.', author: 'Marcus Aurelius', source: MARCUS, themes: ['direction', 'rest', 'acceptance'] },
  { id: 'wellbeing-renewal', text: 'Constantly then give to thyself this retreat, and renew thyself.', author: 'Marcus Aurelius', source: MARCUS, themes: ['rest', 'growth', 'confidence', 'acceptance'] },
  { id: 'wellbeing-contentment', text: 'Health is the greatest of gifts, contentedness the best riches.', author: 'Gautama Buddha', source: DHAMMAPADA, themes: ['rest', 'acceptance', 'connection', 'growth'] },
  { id: 'wellbeing-rest', text: 'There is no happiness higher than rest.', author: 'Gautama Buddha', source: DHAMMAPADA, themes: ['rest', 'acceptance', 'connection'] },
  { id: 'wellbeing-inner-peace', text: 'Nothing can bring you peace but yourself.', author: 'Ralph Waldo Emerson', source: EMERSON, themes: ['rest', 'confidence', 'acceptance', 'connection'] },
  { id: 'wellbeing-calm-wisdom', text: "Calmness of mind is one of the beautiful jewels of wisdom.", author: 'James Allen', source: ALLEN, themes: ['rest', 'confidence'] },
  { id: 'wellbeing-cherish-visions', text: "Cherish your visions; cherish your ideals; cherish the music that stirs in your heart.", author: 'James Allen', source: ALLEN, themes: ['direction', 'growth'] },
  { id: 'wellbeing-enthusiasm', text: "Nothing great was ever achieved without enthusiasm.", author: 'Ralph Waldo Emerson', source: EMERSON, themes: ['growth', 'direction', 'confidence'] },
  { id: 'wellbeing-woods', text: "In the woods, we return to reason and faith.", author: 'Ralph Waldo Emerson', source: NATURE, themes: ['rest', 'acceptance'] },
  { id: 'wellbeing-steady-rock', text: "As a solid rock is not shaken by the wind, wise people falter not amidst blame and praise.", author: 'Gautama Buddha', source: DHAMMAPADA, themes: ['confidence', 'acceptance'] },
  { id: 'wellbeing-small-drops', text: "Even by the falling of water-drops a water-pot is filled.", author: 'Gautama Buddha', source: DHAMMAPADA, themes: ['growth', 'direction'] },
  { id: 'wellbeing-love', text: "Hatred does not cease by hatred at any time: hatred ceases by love, this is an old rule.", author: 'Gautama Buddha', source: DHAMMAPADA, themes: ['connection', 'acceptance'] },
  { id: 'wellbeing-awake', text: "Only that day dawns to which we are awake.", author: 'Henry David Thoreau', source: WALDEN, themes: ['growth', 'rest'] },
  { id: 'wellbeing-foundations', text: "If you have built castles in the air, your work need not be lost; that is where they should be. Now put the foundations under them.", author: 'Henry David Thoreau', source: WALDEN, themes: ['direction', 'growth'] },
  { id: 'wellbeing-change', text: "Things do not change; we change.", author: 'Henry David Thoreau', source: WALDEN, themes: ['growth', 'acceptance'] },
  { id: 'wellbeing-open-mind', text: "It is never too late to give up our prejudices.", author: 'Henry David Thoreau', source: WALDEN, themes: ['connection', 'growth'] },
  { id: 'wellbeing-conscious-endeavor', text: "I know of no more encouraging fact than the unquestionable ability of man to elevate his life by a conscious endeavor.", author: 'Henry David Thoreau', source: WALDEN, themes: ['confidence', 'growth', 'direction'] },
  { id: 'wellbeing-earth', text: "Heaven is under our feet as well as over our heads.", author: 'Henry David Thoreau', source: WALDEN, themes: ['rest', 'acceptance'] },
  { id: 'wellbeing-sun-today', text: "The sun shines to-day also.", author: 'Ralph Waldo Emerson', source: NATURE, themes: ['rest'] },
  { id: 'wellbeing-new-thoughts', text: "There are new lands, new men, new thoughts.", author: 'Ralph Waldo Emerson', source: NATURE, themes: ['growth'] },
  { id: 'wellbeing-stars', text: "But if a man would be alone, let him look at the stars.", author: 'Ralph Waldo Emerson', source: NATURE, themes: ['rest'] },
  { id: 'wellbeing-curiosity', text: "Neither does the wisest man extort her secret, and lose his curiosity by finding out all her perfection.", author: 'Ralph Waldo Emerson', source: NATURE, themes: ['growth'] },
  { id: 'wellbeing-child-heart', text: "The sun illuminates only the eye of the man, but shines into the eye and the heart of the child.", author: 'Ralph Waldo Emerson', source: NATURE, themes: ['growth'] },
  { id: 'wellbeing-youth', text: "In the woods, is perpetual youth.", author: 'Ralph Waldo Emerson', source: NATURE, themes: ['rest'] },
  { id: 'wellbeing-not-alone', text: "I am not alone and unacknowledged.", author: 'Ralph Waldo Emerson', source: NATURE, themes: ['connection'] },
  { id: 'wellbeing-spirit-colors', text: "Nature always wears the colors of the spirit.", author: 'Ralph Waldo Emerson', source: NATURE, themes: ['acceptance'] },
  { id: 'wellbeing-artist-eye', text: "The eye is the best of artists.", author: 'Ralph Waldo Emerson', source: NATURE, themes: ['confidence'] },
  { id: 'wellbeing-eternal-calm', text: "In their eternal calm, he finds himself.", author: 'Ralph Waldo Emerson', source: NATURE, themes: ['rest'] },
  { id: 'wellbeing-horizon', text: "The health of the eye seems to demand a horizon.", author: 'Ralph Waldo Emerson', source: NATURE, themes: ['rest'] },
  { id: 'wellbeing-see-far', text: "We are never tired, so long as we can see far enough.", author: 'Ralph Waldo Emerson', source: NATURE, themes: ['direction'] },
  { id: 'wellbeing-moment-beauty', text: "To the attentive eye, each moment of the year has its own beauty.", author: 'Ralph Waldo Emerson', source: NATURE, themes: ['acceptance'] },
  { id: 'wellbeing-new-creation', text: "The beauty of nature reforms itself in the mind, and not for barren contemplation, but for new creation.", author: 'Ralph Waldo Emerson', source: NATURE, themes: ['growth'] },
  { id: 'wellbeing-all-good', text: "All good is eternally reproductive.", author: 'Ralph Waldo Emerson', source: NATURE, themes: ['connection'] },
  { id: 'wellbeing-dreams', text: "Dreams are the seedlings of realities.", author: 'James Allen', source: ALLEN, themes: ['growth'] },
  { id: 'wellbeing-first-dream', text: "The greatest achievement was at first and for a time a dream.", author: 'James Allen', source: ALLEN, themes: ['direction'] },
  { id: 'wellbeing-oak', text: "The oak sleeps in the acorn; the bird waits in the egg.", author: 'James Allen', source: ALLEN, themes: ['growth'] },
  { id: 'wellbeing-dream-lofty', text: "Dream lofty dreams, and as you dream, so shall you become.", author: 'James Allen', source: ALLEN, themes: ['confidence'] },
  { id: 'wellbeing-sweet-life', text: "Who does not love a tranquil heart, a sweet-tempered, balanced life?", author: 'James Allen', source: ALLEN, themes: ['rest'] },
  ...ADDITIONAL_LANDING_QUOTES,
];
const THEMES = {
  direction: /\b(goal|goals|purpose|direction|decision|decide|plan|career|priority|priorities|meaning|next step|routine|habit)\b/gi,
  rest: /\b(rest|sleep|calm|peace|overwhelm\w*|stress\w*|anxious|anxiety|breathe|breathing|pause|slow|quiet|balance|burnout)\b/gi,
  connection: /\b(friend\w*|connection|connect|lonel\w*|relationship\w*|family|partner|love|belong\w*|listen|listening|support)\b/gi,
  confidence: /\b(confiden\w*|self.trust|trust myself|courage|self.worth|authentic\w*|boundar\w*|my own|voice|judg\w*)\b/gi,
  acceptance: /\b(accept\w*|control|let\w* go|grief|loss|lost|uncertain\w*|change|forgiv\w*|cannot|can't)\b/gi,
  growth: /\b(grow\w*|learn\w*|progress|resilien\w*|hope\w*|begin\w*|start\w*|small step|try|trying|practice|possib\w*)\b/gi,
};
export const closingTheme = (conversation) => {
  const closing = conversation?.summary?.takeaway?.trim();
  const messages = (conversation?.messages ?? []).filter((message) => ['user', 'assistant'].includes(message.role));
  const text = closing || messages.slice(-4).map((message) => message.content ?? '').join(' ');
  let theme = 'growth';
  let highest = 0;
  for (const [name, pattern] of Object.entries(THEMES)) {
    const score = (text.match(pattern) ?? []).length;
    if (score > highest) { theme = name; highest = score; }
  }
  return theme;
};
export const localDay = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
// Thirty quotes per cycle: retain twenty (including every favourite), refresh ten.
// Above twenty favourites, include them all with at least two unsaved quotes each.
export const quoteCollection = (previous = null, favouriteIds = [], renew = false) => {
  const known = new Set(LANDING_QUOTES.map(quote => quote.id));
  const clean = ids => [...new Set((Array.isArray(ids) ? ids : []).filter(id => known.has(id)))];
  const current = clean(previous?.collectionIds);
  const initial = current.length ? current : LANDING_QUOTES.slice(0, 30).map(quote => quote.id);
  const favourites = clean(favouriteIds);
  const retainedIds = clean([...favourites, ...(previous?.retainedIds ?? initial.slice(0, 20)), ...initial]).slice(0, Math.max(20, favourites.length));
  const retained = new Set(retainedIds);
  const candidates = LANDING_QUOTES.map(quote => quote.id).filter(id => !retained.has(id));
  // Prefer quotes outside the previous cycle, then fill remaining rotating slots.
  const rotating = renew ? [...candidates.filter(id => !initial.includes(id)), ...candidates.filter(id => initial.includes(id))] : [...initial.filter(id => !retained.has(id)), ...candidates.filter(id => !initial.includes(id))];
  const retainedNonFavourites = retainedIds.filter(id => !favourites.includes(id)).length;
  const rotatingCount = Math.max(10, favourites.length * 2 - retainedNonFavourites);
  return { retainedIds, collectionIds: [...retainedIds, ...rotating.slice(0, rotatingCount)] };
};
export const selectDailyQuote = (conversation, day, userId, previous = null, favouriteIds = []) => {
  if (!userId || conversation?.user_id !== userId || !(conversation.messages ?? []).some(message => message.role === 'user')) return null;
  const theme = closingTheme(conversation);
  const knownIds = new Set(LANDING_QUOTES.map(quote => quote.id));
  if (previous?.day === day && knownIds.has(previous.quoteId)) return previous;
  const prior = previous?.day < day ? previous : null;
  let collection = quoteCollection(prior, favouriteIds);
  let seen = [...new Set([...(Array.isArray(prior?.seenQuoteIds) ? prior.seenQuoteIds : []), prior?.quoteId].filter(id => knownIds.has(id)))];
  let unseen = LANDING_QUOTES.filter(quote => collection.collectionIds.includes(quote.id) && !seen.includes(quote.id));
  let cycle = prior?.cycle ?? 0;
  if (!unseen.length) {
    collection = quoteCollection({ ...prior, ...collection }, favouriteIds, true);
    cycle += 1;
    seen = [];
    unseen = LANDING_QUOTES.filter(quote => collection.collectionIds.includes(quote.id) && quote.id !== prior?.quoteId);
  }
  const byId = new Map(LANDING_QUOTES.map(quote => [quote.id, quote]));
  // Persist chronology separately from cycle membership so a new cycle cannot
  // erase the author cooldown. Older records seed it from their displayed IDs.
  const recentIds = (Array.isArray(prior?.recentQuoteIds) ? prior.recentQuoteIds :
    [...(prior?.seenQuoteIds ?? [])].filter(Boolean)).slice(-5);
  const recentAuthors = new Set(recentIds.map(id => byId.get(id)?.author).filter(Boolean));
  let eligible = unseen.filter(quote => !recentAuthors.has(quote.author));
  // Author spacing takes precedence when the active collection has exhausted
  // an author's quotes. Prefer an unused quotation from the full library.
  if (!eligible.length) eligible = LANDING_QUOTES.filter(quote =>
    !recentAuthors.has(quote.author) && !seen.includes(quote.id));
  if (!eligible.length) eligible = LANDING_QUOTES.filter(quote => !recentAuthors.has(quote.author));
  const relevant = eligible.filter(quote => quote.themes.includes(theme));
  const pool = relevant.length ? relevant : eligible;
  const dayNumber = Math.floor(Date.parse(`${day}T00:00:00Z`) / 86400000);
  const offset = [...userId].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const quoteId = pool[(dayNumber + offset) % pool.length].id;
  return { day, theme, quoteId, seenQuoteIds: [...seen, quoteId], cycle, ...collection, recentQuoteIds: [...recentIds, quoteId].slice(-5) };
};

export const toggleFavouriteQuote = (ids, id) => {
  if (!LANDING_QUOTES.some(quote => quote.id === id)) return ids;
  return ids.includes(id) ? ids.filter(value => value !== id) : [...ids, id];
};
