import React, { useEffect, useId, useState } from 'react';
import { ChevronRight, Pin, Sprout } from 'lucide-react';
import { shortPetalActionTitle } from './shortPetalActionTitle';
import { PETAL_NAMES } from './petalRecommendations';
import { petalCompletionDate } from './customPetalActions';
import { FittedPetalLabel } from './FittedPetalLabel';

export const PersonalPetalFlower = ({ petal, items, Icon, pinnedId, pinnedIds = [], multiplePins = false, onOpen, onNotes, onExpand, onExplore, isCompletedOn, onCompleteToday, completionDisabled = false, pinnedOnly = false }) => {
  const gradientId = useId().replace(/:/g, '');
  const [today,setToday]=useState(petalCompletionDate);
  useEffect(()=>{
    let timer;
    const update=()=>{
      setToday(petalCompletionDate());
      const now=new Date(),midnight=new Date(now);
      midnight.setDate(now.getDate()+1);midnight.setHours(0,0,0,0);
      timer=setTimeout(update,midnight-now+50);
    };
    update();return()=>clearTimeout(timer);
  },[]);
  const highlight = [['#f5c47a', '#eba158'], ['#c1e080', '#85b326'], ['#ffe262', '#ebb620'], ['#d9baf2', '#9d62bb'], ['#ffc4a2', '#e79264'], ['#ade0f8', '#4babce']][PETAL_NAMES.indexOf(petal)];
  const visible = items.slice(0, 6);
  const pinnedItem = pinnedOnly ? visible[0] : null;
  const hasPinnedAction = items.some(item => item.id === pinnedId || pinnedIds.includes(item.id));
  const pinnedTitle = pinnedItem ? shortPetalActionTitle(pinnedItem.text).split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ') : '';
  return <div className={`personal-petal-flower${pinnedOnly ? ' pinned-action-flower' : ''}`} role="group" aria-label={`${petal} ${pinnedOnly ? 'pinned action' : 'personalised actions'}`}>
    <svg className="personal-flower-art" viewBox="0 0 500 500" aria-hidden="true">
      <defs>
        <radialGradient id={gradientId} cx="50%" cy="35%" r="75%">
          <stop offset="0" stopColor="#fffdf6" />
          {pinnedOnly && highlight ? <>
            <stop offset=".28" stopColor={highlight[0]} />
            <stop offset=".85" stopColor={highlight[1]} />
          </> : <stop offset="1" className="personal-flower-pigment" />}
        </radialGradient>
      </defs>
      <g className="personal-flower-foliage">
        <path d="M40 335Q125 320 157 223M460 335Q375 320 343 223" fill="none" stroke="#849362" strokeWidth="3" />
        <path d="M88 310Q33 301 32 270Q72 265 88 310ZM113 280Q87 239 107 221Q135 244 113 280ZM412 310Q467 301 468 270Q428 265 412 310ZM387 280Q413 239 393 221Q365 244 387 280Z" fill="#a8b780" stroke="#8b9f69" />
      </g>
      {[0, 60, 120, 180, 240, 300].map((angle, index) => <path key={angle} className={`personal-flower-petal${!pinnedOnly && index >= visible.length ? ' is-growing' : ''}`} fill={`url(#${gradientId})`} transform={`rotate(${angle} 250 250)`} d="M250 250C164 232 134 117 250 22C366 117 336 232 250 250Z" />)}
    </svg>
    {!pinnedOnly && visible.map((item, index) => <button key={item.id} type="button" className="personal-action-petal" style={{ '--petal-angle': `${index * 60}deg`, '--label-angle': `${-index * 60}deg` }} aria-label={`Open action item: ${item.text}`} onClick={() => onOpen(item)}>
      <FittedPetalLabel text={shortPetalActionTitle(item.text)} index={index} badge={item.id === pinnedId || pinnedIds.includes(item.id) ? 'Pinned' : null} />
    </button>)}
    {pinnedItem ? <>
      <div className="pinned-flower-heading"><Pin aria-hidden="true" /><span>{multiplePins ? <>Primary<br />Pin</> : <>Pinned<br />Action</>}</span></div>
      <button type="button" className="personal-flower-center pinned-action-center is-pinned-center" aria-label={`Open action item: ${pinnedItem.text}`} onClick={() => onOpen(pinnedItem)}><Sprout aria-hidden="true" /><strong>{pinnedTitle}</strong></button>
      <button type="button" className="pinned-flower-notes" aria-label={`My Notes: ${pinnedItem.text}`} onClick={() => onNotes(pinnedItem)}><span>My<br />Notes</span></button>
      {onCompleteToday && <label className="pinned-flower-completion"><input type="checkbox" aria-label={`Completed today: ${pinnedItem.text}`} checked={!!isCompletedOn?.(pinnedItem,today)} disabled={completionDisabled} onChange={event=>onCompleteToday(pinnedItem,event.target.checked,today)} /><span>Completed<br />today</span></label>}
      <button type="button" className="pinned-flower-explore" aria-label={`Explore pinned action: ${pinnedItem.text}`} onClick={() => onExplore(pinnedItem)}><ChevronRight aria-hidden="true" /><span>Explore</span></button>
    </> : <button type="button" className={`personal-flower-center${hasPinnedAction ? ' is-pinned-center' : ''}`} aria-label={`Open full ${petal} personalised list, ${items.length} ${items.length === 1 ? 'action' : 'actions'}`} onClick={onExpand}><Icon aria-hidden="true" /><strong>{petal}</strong></button>}
    {items.length > 6 && <button type="button" className="personal-flower-more" onClick={onExpand}>View all {items.length} actions</button>}
  </div>;
};
