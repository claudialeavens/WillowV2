import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { finishTrackingSaves } from './useTrackingRecord';

import { primeSessionTracking } from './sessionTrackingCache';
import { finishConversationSaves } from './conversationStore';
import { finishAccountSync, prepareAccountSession, startAccountSync } from './accountSync';

const GUEST_SESSION_KEY = 'willow_guest_session';

export const useAuth = () => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isGuest, setIsGuest] = useState(
    () => window.localStorage.getItem(GUEST_SESSION_KEY) === 'true',
  );

  useEffect(() => {
    let active = true;

    let generation = 0;
    const restore = async session => {
      const request = ++generation;
      if (!session?.user) {
        if (active) { setUser(null); setLoading(false); }
        return;
      }
      let restored = session.user;
      try { restored = await prepareAccountSession(session); }
      catch (error) { console.warn('Using saved account data while account sync recovers.', error); }
      if (!active || request !== generation) return;
      window.localStorage.removeItem(GUEST_SESSION_KEY);
      setIsGuest(false);
      primeSessionTracking(restored);
      setUser(restored);
      setLoading(false);
    };
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      // Auth callbacks must return before making another asynchronous auth call.
      window.setTimeout(() => { if (active) void restore(session); }, 0);
    });
    supabase.auth.getSession().then(({ data: sessionData, error }) => {
      if (!active) return;
      if (error) console.error('Unable to restore the Willow account session:', error);
      void restore(sessionData?.session);
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => user?.id ? startAccountSync(user.id) : undefined, [user?.id]);

  const signIn = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (!data.session || !data.user) {
      throw new Error('Sign in did not create a session. Please try again.');
    }
    window.localStorage.removeItem(GUEST_SESSION_KEY);
    setIsGuest(false);
    const restored = await prepareAccountSession(data.session);
    primeSessionTracking(restored);
    setUser(restored);
    return restored;
  };

  const signUp = async (email, password) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    });
    if (error) throw error;
    if (!data.session || !data.user) {
      throw new Error('Unable to sign in after creating your account. Please try signing in.');
    }
    window.localStorage.removeItem(GUEST_SESSION_KEY);
    setIsGuest(false);
    const restored = await prepareAccountSession(data.session);
    primeSessionTracking(restored);
    setUser(restored);
    return restored;
  };

  const skipSignIn = () => {
    window.localStorage.setItem(GUEST_SESSION_KEY, 'true');
    setIsGuest(true);
  };

  const signOut = async () => {
    if (user) {
      await Promise.allSettled([finishTrackingSaves(), finishConversationSaves(), finishAccountSync()]);
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    }
    window.localStorage.removeItem(GUEST_SESSION_KEY);
    setIsGuest(false);
    setUser(null);
  };

  return {
    user,
    loading,
    isGuest,
    signIn,
    signUp,
    skipSignIn,
    signOut,
  };
};
