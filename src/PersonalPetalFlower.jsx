import React, { useEffect, useState } from 'react';
import { ChevronRight, Pin, Sprout } from 'lucide-react';
import { shortPetalActionTitle } from './shortPetalActionTitle';
import { PersonalFlowerArtwork } from './PersonalFlowerArtwork';
import { petalCompletionDate } from './customPetalActions';
import { compactPetalActionTitle } from './compactPetalActionTitle';
import { FittedPetalLabel } from './FittedPetalLabel';

export const PersonalPetalFlower = ({ petal, items, Icon, pinnedId, pinnedIds = [], multiplePins = false, onOpen, onNotes, onExpand, onExplore, isCompletedOn, onCompleteToday, completionDisabled = false, shadingCount, pinnedOnly = false }) => {
  const [today,setToday]=useState(petalCompletionDate);
  useEffect(()=>{
    let timer;
    const update=()=>{
      clearTimeout(timer);
      setToday(petalCompletionDate());
      const now=new Date(),midnight=new Date(now);
      midnight.setDate(now.getDate()+1);midnight.setHours(0,0,0,0);
      timer=setTimeout(update,Math.max(1,midnight-now+1));
    };
    const onVisible=()=>{if(!document.hidden)update();};
    // Recheck after sleep, page restoration, or a system-clock change.
    const clockCheck=setInterval(update,60000);
    window.addEventListener('focus',update);
    window.addEventListener('pageshow',update);
    document.addEventListener('visibilitychange',onVisible);
    update();
    return()=>{
      clearTimeout(timer);
      clearInterval(clockCheck);
      window.removeEventListener('focus',update);
      window.removeEventListener('pageshow',update);
      document.removeEventListener('visibilitychange',onVisible);
    };
  },[]);
  const visible = items.slice(0, 6);
  const pinnedItem = pinnedOnly ? visible[0] : null;
  const completedToday=!!pinnedItem && !!isCompletedOn?.(pinnedItem,today);
  const hasPinnedAction = items.some(item => item.id === pinnedId || pinnedIds.includes(item.id));
  const pinnedTitle = pinnedItem?.title || (pinnedItem ? shortPetalActionTitle(pinnedItem.text, { maxWords:8, maxChars:64 }).split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ') : '');
  return <div className={`personal-petal-flower${pinnedOnly ? ' pinned-action-flower' : ''}`} role="group" aria-label={`${petal} ${pinnedOnly ? 'pinned action' : 'personalised actions'}`}>
    <PersonalFlowerArtwork petal={petal} growingFrom={shadingCount ?? visible.length} />
    {!pinnedOnly && visible.map((item, index) => <button key={item.id} type="button" className="personal-action-petal" style={{ '--petal-angle': `${index * 60}deg`, '--label-angle': `${-index * 60}deg` }} aria-label={`Open action item: ${item.text}`} aria-description={item.id === pinnedId || pinnedIds.includes(item.id) ? 'Pinned action' : undefined} onClick={() => onOpen(item)}>
      {(item.id === pinnedId || pinnedIds.includes(item.id)) && <Pin className="personal-action-pin" aria-hidden="true" />}
      <FittedPetalLabel text={compactPetalActionTitle(item.flowerTitle || item.title || item.text)} index={index} />
    </button>)}
    {pinnedItem ? <>
      <div className="pinned-flower-heading"><Pin aria-hidden="true" /><span>{multiplePins ? <>Primary<br />Pin</> : <>Pinned<br />Action</>}</span></div>
      <button type="button" className="personal-flower-center pinned-action-center is-pinned-center" aria-label={`Open action item: ${pinnedItem.text}`} onClick={() => onOpen(pinnedItem)}><Sprout aria-hidden="true" /><strong>{pinnedTitle}</strong></button>
      <button type="button" className="pinned-flower-notes" aria-label={`My Notes: ${pinnedItem.text}`} onClick={() => onNotes(pinnedItem)}><span>My<br />Notes</span></button>
      {onCompleteToday && <label className="pinned-flower-completion"><span className="pinned-completion-check"><svg className="pinned-completion-leaves" viewBox="0 0 32 32" aria-hidden="true"><path d="M8 27C7 17 11 9 17 4C21 13 15 20 8 27ZM10 27C15 17 22 15 30 17C26 25 19 28 10 27ZM12 28C21 24 27 25 31 29C24 33 18 31 12 28Z" fill="currentColor" /></svg><input type="checkbox" aria-label={`Completed today: ${pinnedItem.text}`} checked={completedToday} disabled={completionDisabled} onChange={event=>{
        const date=petalCompletionDate();
        setToday(date);
        onCompleteToday(pinnedItem,event.target.checked,date);
      }} /></span><span>Completed<br />today</span><svg className="pinned-completion-flourish" viewBox="0 0 100 20" aria-hidden="true"><path d="M2 13C23 0 39 26 65 13S88 2 98 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg></label>}
      {completedToday && <span className="pinned-flower-celebration" role="img" aria-label="Completed today — well done!">
        <svg className="pinned-celebration-decor" viewBox="0 0 100 100" aria-hidden="true">
          <path d="M-9 8L-23 3M2 -7L-9 -20M20 -14L15 -29" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          <path d="M-12 94Q0 119 23 126" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M1 112Q-18 108 -16 90Q1 92 1 112ZM11 120Q-6 133 -15 122Q-4 113 11 120ZM18 124Q1 109 8 99Q21 105 18 124Z" fill="currentColor" />
        </svg>
        <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" strokeWidth="2.5" /><ellipse cx="35" cy="37" rx="2.5" ry="3.5" fill="currentColor" /><ellipse cx="65" cy="37" rx="2.5" ry="3.5" fill="currentColor" /><path d="M23 51C23 86 77 86 77 51" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>
      </span>}
      {completedToday && <span className="pinned-flower-starburst" role="img" aria-label="Celebrating today's progress">
        <svg viewBox="0 0 100 110" aria-hidden="true">
          <g fill="none" stroke="#7f9b3c" strokeWidth="3" strokeLinecap="round"><path d="M43 78Q30 43 13 51M51 74Q48 40 62 30M59 78Q72 44 88 48" /><path d="M43 99Q58 103 75 86" strokeWidth="2" /></g>
          <path d="M51 93Q24 100 19 85Q38 76 51 93ZM61 96Q61 76 84 78Q83 95 61 96Z" fill="#97b344" />
          <path d="m49 5 5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2Z" fill="#a6be4e" stroke="#385c32" strokeWidth="2" strokeLinejoin="round" />
          <g fill="#d9b947"><path d="m16 27 2.5 5 5.5 1-4 4 1 5.5-5-2.5-5 2.5 1-5.5-4-4 5.5-1ZM83 26l2.5 5 5.5 1-4 4 1 5.5-5-2.5-5 2.5 1-5.5-4-4 5.5-1ZM5 46l2 4 4 .5-3 3 .5 4-3.5-2-3.5 2 .5-4-3-3 4-.5ZM96 44l2 4 4 .5-3 3 .5 4-3.5-2-3.5 2 .5-4-3-3 4-.5Z" /></g>
        </svg>
      </span>}
      <button type="button" className="pinned-flower-explore" aria-label={`Explore pinned action: ${pinnedItem.text}`} onClick={() => onExplore(pinnedItem)}><ChevronRight aria-hidden="true" /><span>Explore</span></button>
    </> : <button type="button" className={`personal-flower-center${hasPinnedAction ? ' is-pinned-center' : ''}`} aria-label={`Open full ${petal} personalised list, ${items.length} ${items.length === 1 ? 'action' : 'actions'}`} onClick={onExpand}><Icon aria-hidden="true" /><strong>{petal}</strong></button>}
    {items.length > 6 && <button type="button" className="personal-flower-more" onClick={onExpand}>View all {items.length} actions</button>}
  </div>;
};
