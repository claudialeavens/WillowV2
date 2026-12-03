import React, { createContext, useContext, useMemo, useCallback } from 'react';
import { Pin, PinOff } from 'lucide-react';
import { useTrackingRecord } from './useTrackingRecord';
import { togglePetalPin, pinnedPetalIds, primaryPetalPin, makePrimaryPetalPin } from './petalInspiration';

const PetalPinContext = createContext(null);
export const PetalPinProvider = ({ userId, children, onExplore }) => {
  // Retain the saved pause record: an existing held action becomes a pinned action.
  const { value: savedPins, update: saveRotation, loading: rotationLoading, status: rotationStatus } = useTrackingRecord('petalRotation', userId, { paused: false, itemId: null }, `willow-petal-rotation:${userId ?? 'guest'}`);
  const pinnedIds = useMemo(() => pinnedPetalIds(savedPins), [savedPins]);
  const rotation = useMemo(() => ({ ...savedPins, paused: pinnedIds.length > 0, itemId: primaryPetalPin(savedPins), pinnedIds }), [savedPins, pinnedIds]);
  const setPrimaryPin = useCallback(id => saveRotation(current => makePrimaryPetalPin(current, id)), [saveRotation]);
  return <PetalPinContext.Provider value={{ rotation, pinnedIds, setPrimaryPin, saveRotation, rotationLoading, rotationStatus, onExplore }}>{children}</PetalPinContext.Provider>;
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
