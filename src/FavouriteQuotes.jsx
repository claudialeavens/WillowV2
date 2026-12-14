import React, { createContext, useContext, useRef, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Heart, X } from 'lucide-react';
import { useTrackingRecord } from './useTrackingRecord';
import { LANDING_QUOTES, toggleFavouriteQuote } from './dailyLandingQuote';

const FavouriteQuotesContext = createContext(null);
export const FavouriteQuotesProvider = ({ userId, children }) => {
  const { value: favouriteIds, update, loading, status } = useTrackingRecord('favouriteQuotes', userId, [], `willow-favourite-quotes:${userId ?? 'guest'}`);
  const { value: removedIds, update: saveRemoved, loading: historyLoading, status: historyStatus } = useTrackingRecord('removedFavouriteQuotes', userId, [], `willow-removed-favourite-quotes:${userId ?? 'guest'}`);
  const toggle = id => {
    // Remember the removal locally before changing favourites, including offline.
    if (favouriteIds.includes(id)) saveRemoved(current => current.includes(id) ? current : [...current, id]);
    update(current => toggleFavouriteQuote(current, id));
  };
  const previouslyLovedIds = removedIds.filter(id => !favouriteIds.includes(id));
  return <FavouriteQuotesContext.Provider value={{ favouriteIds, previouslyLovedIds, loading: loading || historyLoading, status: status || historyStatus, toggle }}>{children}</FavouriteQuotesContext.Provider>;
};
export const useFavouriteQuotes = () => useContext(FavouriteQuotesContext);
export const QuoteHeart = ({ quote }) => {
  const { favouriteIds, loading, toggle } = useFavouriteQuotes();
  const hearted = favouriteIds.includes(quote.id);
  return <button type="button" className={`quote-heart${hearted ? ' is-hearted' : ''}`} aria-label={`${hearted ? 'Remove quote from' : 'Save quote to'} favourites`} aria-pressed={hearted} title={hearted ? 'Remove from favourites' : 'Save to favourites'} disabled={loading} onClick={() => toggle(quote.id)}><Heart aria-hidden="true" fill={hearted ? 'currentColor' : 'none'} /></button>;
};
export const FavouriteQuotesWindow = ({ onClose }) => {
  const dialog = useRef(null);
  const { favouriteIds, previouslyLovedIds, loading, status } = useFavouriteQuotes();
  const [showPreviouslyLoved, setShowPreviouslyLoved] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const previousQuotes = previouslyLovedIds.map(id => LANDING_QUOTES.find(quote => quote.id === id)).filter(Boolean);
  const displayedIds = [...new Set([...favouriteIds, ...(showPreviouslyLoved ? previouslyLovedIds : [])])];
  const quotes = displayedIds.map(id => LANDING_QUOTES.find(quote => quote.id === id)).filter(Boolean);
  return createPortal(<dialog ref={dialog} className="whole-self-dialog favourite-quotes-dialog" aria-labelledby="favourite-quotes-heading" onClose={onClose} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
    <div className="whole-self-dialog-content">
      <button type="button" className="whole-self-close" aria-label="Close favourite quotes" onClick={() => dialog.current?.close()} autoFocus><X aria-hidden="true" /></button>
      <h2 id="favourite-quotes-heading">Favourite quotes</h2>
      <ul id="favourite-quotes-list" hidden={!quotes.length}>{quotes.map(quote => <li key={quote.id}><figure><blockquote>“{quote.text}”</blockquote><figcaption>— {quote.author}</figcaption></figure><QuoteHeart quote={quote} /></li>)}</ul>
      {!quotes.length && <p>{loading ? 'Loading your favourite quotes…' : 'Heart a daily quote to keep it here, ready to return to whenever you like.'}</p>}
      {status && <p className="favourite-quotes-status" role="status">{status}</p>}
      {previousQuotes.length > 0 && <button type="button" className="previously-loved-quotes" aria-expanded={showPreviouslyLoved} aria-controls="favourite-quotes-list" onClick={() => setShowPreviouslyLoved(current => !current)}><Heart aria-hidden="true" fill="none" /><span>Previously loved</span></button>}
    </div>
  </dialog>, document.body);
};
