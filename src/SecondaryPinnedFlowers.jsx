import React, { useId } from 'react';
import { Leaf } from 'lucide-react';
import { PETAL_NAMES } from './petalRecommendations';

const pigments = ['#e9c99c', '#b9c78c', '#edce7e', '#cbb4d3', '#e9b898', '#a5cfdc'];
const SmallPin = ({ item, onSelect, disabled }) => {
  const gradient = useId().replace(/:/g, '');
  return <button type="button" className="secondary-pinned-flower" aria-label={`Make primary pin: ${item.text}`} disabled={disabled} onClick={() => onSelect(item)}>
    <svg viewBox="0 0 500 500" aria-hidden="true"><defs><radialGradient id={gradient} cx="50%" cy="35%" r="75%"><stop offset="0" stopColor="#fffdf6" /><stop offset="1" stopColor={pigments[PETAL_NAMES.indexOf(item.petal)] ?? '#e9b898'} /></radialGradient></defs>
      {[0, 60, 120, 180, 240, 300].map(angle => <path key={angle} fill={`url(#${gradient})`} stroke="#fffdf5" strokeWidth="3" transform={`rotate(${angle} 250 250)`} d="M250 250C164 232 134 117 250 22C366 117 336 232 250 250Z" />)}
      <circle cx="250" cy="250" r="100" fill="#fff4c8" stroke="#f0dfac" strokeWidth="2" />
    </svg><Leaf className="secondary-pin-symbol" aria-hidden="true" />
  </button>;
};

export const SecondaryPinnedFlowers = ({ items, onSelect, disabled }) => items.length ? <div className="secondary-pinned-flowers" role="group" aria-label="Other pinned actions — select a flower to make it primary">
  {items.map(item => <SmallPin key={item.id} item={item} onSelect={onSelect} disabled={disabled} />)}
</div> : null;
