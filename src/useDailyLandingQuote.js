import { useEffect, useMemo, useState } from 'react';
import { useTrackingRecord } from './useTrackingRecord';
import { useFavouriteQuotes } from './FavouriteQuotes';
import { getLocalLatestConversation } from './conversationStore';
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
  const source=useMemo(()=>conversation?.user_id===userId ? conversation : getLocalLatestConversation(userId),[userId,conversation]);
  const selection=useMemo(()=>{
    if(!userId) return null;
    if(saved?.day===day && LANDING_QUOTES.some(quote=>quote.id===saved.quoteId)) return saved;
    return selectDailyQuote(source,day,userId,saved,favouriteIds);
  },[userId,source,day,saved,favouriteIds]);
  useEffect(()=>{
    if(!userId || loading || favouritesLoading || !selection || selection===saved) return;
    update(selection);
  },[userId,loading,favouritesLoading,selection,saved,day,update]);
  const quote=selection ? LANDING_QUOTES.find(quote=>quote.id===selection.quoteId) ?? null : null;
  return {quote,pending:!!userId && !quote && (loading || favouritesLoading || conversation===undefined)};
};
