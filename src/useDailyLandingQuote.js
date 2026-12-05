import { useEffect, useState } from 'react';
import { useTrackingRecord } from './useTrackingRecord';
import { useFavouriteQuotes } from './FavouriteQuotes';
import { LANDING_QUOTES, localDay, selectDailyQuote } from './dailyLandingQuote';

export const useDailyLandingQuote = (userId, conversation) => {
  const { favouriteIds, loading: favouritesLoading } = useFavouriteQuotes();
  const [day, setDay] = useState(localDay);
  const { value: saved, update, loading } = useTrackingRecord('dailyQuote', userId, null, `willow-daily-quote:${userId ?? 'guest'}`);
  useEffect(() => {
    const refreshDay = () => setDay(localDay());
    const tomorrow = new Date();
    tomorrow.setHours(24, 0, 0, 0);
    const timer = setTimeout(refreshDay, Math.max(1, tomorrow.getTime() - Date.now()));
    window.addEventListener('focus', refreshDay);
    window.addEventListener('pageshow', refreshDay);
    document.addEventListener('visibilitychange', refreshDay);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', refreshDay);
      window.removeEventListener('pageshow', refreshDay);
      document.removeEventListener('visibilitychange', refreshDay);
    };
  }, [day]);
  useEffect(() => {
    if (!userId || loading || favouritesLoading || (saved?.day === day && LANDING_QUOTES.some((quote) => quote.id === saved.quoteId))) return;
    const selection = selectDailyQuote(conversation, day, userId, saved, favouriteIds);
    if (selection) update(selection);
  }, [userId, conversation, day, saved, loading, update, favouriteIds, favouritesLoading]);
  if (!userId || loading || favouritesLoading || saved?.day !== day || conversation?.user_id !== userId) return null;
  return LANDING_QUOTES.find((quote) => quote.id === saved.quoteId) ?? null;
};
