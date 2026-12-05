import React, { createContext, useContext, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Heart, X } from 'lucide-react';
import { useTrackingRecord } from './useTrackingRecord';
import { LANDING_QUOTES, toggleFavouriteQuote } from './dailyLandingQuote';

const FavouriteQuotesContext = createContext(null);
export const FavouriteQuotesProvider = ({ userId, children }) => {
  const { value: favouriteIds, update, loading, status } = useTrackingRecord('favouriteQuotes', userId, [], `willow-favourite-quotes:${userId ?? 'guest'}`);
  return <FavouriteQuotesContext.Provider value={{ favouriteIds, loading, status, toggle: id => update(current => toggleFavouriteQuote(current, id)) }}>{children}</FavouriteQuotesContext.Provider>;
};
export const useFavouriteQuotes = () => useContext(FavouriteQuotesContext);
export const QuoteHeart = ({ quote }) => {
  const { favouriteIds, loading, toggle } = useFavouriteQuotes();
  const hearted = favouriteIds.includes(quote.id);
  return <button type="button" className={`quote-heart${hearted ? ' is-hearted' : ''}`} aria-label={`${hearted ? 'Remove quote from' : 'Save quote to'} favourites`} aria-pressed={hearted} title={hearted ? 'Remove from favourites' : 'Save to favourites'} disabled={loading} onClick={() => toggle(quote.id)}><Heart aria-hidden="true" fill={hearted ? 'currentColor' : 'none'} /></button>;
};
export const FavouriteQuotesWindow = ({ onClose }) => {
  const dialog = useRef(null);
  const { favouriteIds, loading, status } = useFavouriteQuotes();
  useEffect(() => { dialog.current?.showModal(); }, []);
  const quotes = favouriteIds.map(id => LANDING_QUOTES.find(quote => quote.id === id)).filter(Boolean);
  return createPortal(<dialog ref={dialog} className="whole-self-dialog favourite-quotes-dialog" aria-labelledby="favourite-quotes-heading" onClose={onClose} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
    <div className="whole-self-dialog-content">
      <button type="button" className="whole-self-close" aria-label="Close favourite quotes" onClick={() => dialog.current?.close()} autoFocus><X aria-hidden="true" /></button>
      <h2 id="favourite-quotes-heading">Favourite quotes</h2>
      {quotes.length ? <ul>{quotes.map(quote => <li key={quote.id}><figure><blockquote>“{quote.text}”</blockquote><figcaption>— {quote.author}</figcaption></figure><QuoteHeart quote={quote} /></li>)}</ul> : <p>{loading ? 'Loading your favourite quotes…' : 'Heart a daily quote to keep it here, ready to return to whenever you like.'}</p>}
      {status && <p className="favourite-quotes-status" role="status">{status}</p>}
    </div>
  </dialog>, document.body);
};
