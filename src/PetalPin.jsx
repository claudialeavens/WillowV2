import React, { createContext, useContext, useMemo, useCallback, useEffect, useState } from 'react';
import { Pin, PinOff } from 'lucide-react';
import { petalCompletionDate } from './customPetalActions';
import { useTrackingRecord } from './useTrackingRecord';
import { togglePetalPin, pinnedPetalIds, primaryPetalPin, makePrimaryPetalPin, activateScheduledPins } from './petalInspiration';

const PetalPinContext = createContext(null);
export const PetalPinProvider = ({ userId, children, onExplore }) => {
  // Retain the saved pause record: an existing held action becomes a pinned action.
  const { value: savedPins, update: saveRotation, loading: rotationLoading, status: rotationStatus } = useTrackingRecord('petalRotation', userId, { paused: false, itemId: null }, `willow-petal-rotation:${userId ?? 'guest'}`);
  const [today,setToday]=useState(petalCompletionDate);
  useEffect(()=>{
    let timer;
    const refresh=()=>{
      setToday(petalCompletionDate());
      clearTimeout(timer);
      const now=new Date(),midnight=new Date(now);
      midnight.setHours(24,0,0,0);
      timer=setTimeout(refresh,Math.max(1,midnight-now+1));
    };
    const interval=setInterval(refresh,60000);
    window.addEventListener('focus',refresh);
    window.addEventListener('pageshow',refresh);
    document.addEventListener('visibilitychange',refresh);
    refresh();
    return()=>{
      clearTimeout(timer);clearInterval(interval);
      window.removeEventListener('focus',refresh);
      window.removeEventListener('pageshow',refresh);
      document.removeEventListener('visibilitychange',refresh);
    };
  },[]);
  const effectivePins=useMemo(()=>activateScheduledPins(savedPins,today),[savedPins,today]);
  useEffect(()=>{
    if(!rotationLoading && effectivePins!==savedPins) saveRotation(current=>activateScheduledPins(current,petalCompletionDate()));
  },[rotationLoading,effectivePins,savedPins,saveRotation]);
  const pinnedIds = useMemo(() => pinnedPetalIds(effectivePins), [effectivePins]);
  const rotation = useMemo(() => ({ ...effectivePins, paused: pinnedIds.length > 0, itemId: primaryPetalPin(effectivePins), pinnedIds }), [effectivePins, pinnedIds]);
  const setPrimaryPin = useCallback(id => saveRotation(current => makePrimaryPetalPin(current, id)), [saveRotation]);
  return <PetalPinContext.Provider value={{ rotation, pinnedIds, setPrimaryPin, saveRotation, rotationLoading, rotationStatus, today, onExplore }}>{children}</PetalPinContext.Provider>;
};
export const usePetalPin = () => useContext(PetalPinContext);
export const PetalPinButton = ({ item, className = '', showLabel = false }) => {
  const { pinnedIds, saveRotation, rotationLoading } = usePetalPin();
  const pinned = !!item && pinnedIds.includes(item.id);
  const label = pinned ? 'Unpin action item' : 'Pin action item';
  return <button type="button" className={`petal-pin-button ${className}`} aria-label={`${label}${showLabel ? '' : `: ${item?.text ?? ''}`}`} aria-pressed={!!pinned} title={pinned ? 'Unpin this action' : 'Pin this action and make it primary'} disabled={!item || rotationLoading} onClick={event => {
    event.preventDefault();
    event.stopPropagation();
    if (item) saveRotation(current => togglePetalPin(current, item.id));
  }}>{pinned ? <PinOff aria-hidden="true" /> : <Pin aria-hidden="true" />}{showLabel && <span>{pinned ? 'Unpin from profile' : 'Pin to profile'}</span>}</button>;
};
