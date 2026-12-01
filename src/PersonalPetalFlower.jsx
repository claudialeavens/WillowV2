import React, { useId } from 'react';
import { ChevronRight, Plus } from 'lucide-react';
import { shortPetalActionTitle } from './shortPetalActionTitle';

export const PersonalPetalFlower = ({ petal, items, Icon, pinnedId, onOpen, onAdd, onExpand, onExplore, pinnedOnly = false, disabled }) => {
  const gradientId = useId().replace(/:/g, '');
  const visible = items.slice(0, 6);
  return <div className="personal-petal-flower" role="group" aria-label={`${petal} ${pinnedOnly ? 'pinned action' : 'personalised actions'}`}>
    <svg className="personal-flower-art" viewBox="0 0 500 500" aria-hidden="true">
      <defs>
        <radialGradient id={gradientId} cx="50%" cy="35%" r="75%">
          <stop offset="0" stopColor="#fffdf6" />
          <stop offset="1" className="personal-flower-pigment" />
        </radialGradient>
      </defs>
      <g className="personal-flower-foliage">
        <path d="M40 335Q125 320 157 223M460 335Q375 320 343 223" fill="none" stroke="#849362" strokeWidth="3" />
        <path d="M88 310Q33 301 32 270Q72 265 88 310ZM113 280Q87 239 107 221Q135 244 113 280ZM412 310Q467 301 468 270Q428 265 412 310ZM387 280Q413 239 393 221Q365 244 387 280Z" fill="#a8b780" stroke="#8b9f69" />
      </g>
      {[0, 60, 120, 180, 240, 300].map((angle, index) => <path key={angle} className={`personal-flower-petal${index > visible.length ? ' is-growing' : ''}`} fill={`url(#${gradientId})`} transform={`rotate(${angle} 250 250)`} d="M250 250C164 232 134 117 250 22C366 117 336 232 250 250Z" />)}
    </svg>
    {visible.map((item, index) => <button key={item.id} type="button" className="personal-action-petal" style={{ '--petal-angle': `${index * 60}deg`, '--label-angle': `${-index * 60}deg` }} aria-label={`Open action item: ${item.text}`} onClick={() => onOpen(item)}>
      <span className="personal-action-label"><span>{shortPetalActionTitle(item.text)}</span>{item.id === pinnedId && <small>Pinned</small>}</span>
    </button>)}
    {pinnedOnly && visible[0] && <button type="button" className="personal-action-petal personal-explore-petal" style={{ '--petal-angle': '60deg', '--label-angle': '-60deg' }} aria-label={`Explore pinned action: ${visible[0].text}`} onClick={() => onExplore(visible[0])}><span className="personal-action-label"><ChevronRight aria-hidden="true" /><span>Explore</span></span></button>}
    {!pinnedOnly && visible.length < 6 && <button type="button" className="personal-action-petal personal-add-petal" style={{ '--petal-angle': `${visible.length * 60}deg`, '--label-angle': `${-visible.length * 60}deg` }} aria-label={`Add action item to ${petal}`} disabled={disabled} onClick={onAdd}><span className="personal-action-label"><Plus aria-hidden="true" /><span>Add action</span></span></button>}
    <button type="button" className="personal-flower-center" aria-label={pinnedOnly ? `Expand pinned ${petal} action` : `Open full ${petal} personalised list, ${items.length} ${items.length === 1 ? 'action' : 'actions'}`} onClick={onExpand}>
      <Icon aria-hidden="true" /><strong>{petal}</strong><small>{pinnedOnly ? 'Pinned action' : `${items.length} ${items.length === 1 ? 'action' : 'actions'}`}</small>
    </button>
    {items.length > 6 && <button type="button" className="personal-flower-more" onClick={onExpand}>View all {items.length} actions</button>}
  </div>;
};
