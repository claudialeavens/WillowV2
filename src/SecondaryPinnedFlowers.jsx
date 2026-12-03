import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { Leaf } from 'lucide-react';
import { PETAL_NAMES } from './petalRecommendations';
import { layoutSecondaryPins } from './secondaryPinLayout';

const pigments = ['#e9c99c', '#b9c78c', '#edce7e', '#cbb4d3', '#e9b898', '#a5cfdc'];
export const SmallPin = ({ item, onSelect, disabled }) => {
  const gradient = useId().replace(/:/g, '');
  return <button type="button" className="secondary-pinned-flower" data-petal-index={PETAL_NAMES.indexOf(item.petal)} data-pin-id={item.id} aria-label={`Make primary pin: ${item.text}`} disabled={disabled} onClick={() => onSelect(item)}>
    <svg viewBox="0 0 500 500" aria-hidden="true"><defs><radialGradient id={gradient} cx="50%" cy="35%" r="75%"><stop offset="0" stopColor="#fffdf6" /><stop offset=".4" stopColor={pigments[PETAL_NAMES.indexOf(item.petal)] ?? '#e9b898'} /><stop offset="1" stopColor={pigments[PETAL_NAMES.indexOf(item.petal)] ?? '#e9b898'} /></radialGradient></defs>
      {[0, 60, 120, 180, 240, 300].map(angle => <path key={angle} fill={`url(#${gradient})`} stroke="#fffdf5" strokeWidth="3" transform={`rotate(${angle} 250 250)`} d="M250 250C164 232 134 117 250 22C366 117 336 232 250 250Z" />)}
      <circle cx="250" cy="250" r="100" fill="#fff4c8" stroke="#f0dfac" strokeWidth="2" />
    </svg><Leaf className="secondary-pin-symbol" aria-hidden="true" />
  </button>;
};

export const SecondaryPinnedFlowers = ({ items, onSelect, disabled, layoutKey, anchors }) => {
  const layer = useRef(null);
  const [positions, setPositions] = useState({});
  const itemsKey = items.map(item => `${item.id}:${item.petal}`).join('|');
  useLayoutEffect(() => {
    if (anchors) return;
    const garden = layer.current?.parentElement;
    if (!garden) return;
    let frame;
    const measure = () => {
      if (getComputedStyle(layer.current).position !== 'absolute') {
        garden.style.removeProperty('--secondary-pin-height');
        const next = Object.fromEntries([...layer.current.querySelectorAll('.secondary-pin-cluster')].map(node => [node.dataset.pinSlotId, { left: 0, top: 0 }]));
        setPositions(current => JSON.stringify(current) === JSON.stringify(next) ? current : next);
        return;
      }
      const primary = garden.querySelector('.pinned-flower-section .personal-petal-flower');
      const slotSize = primary?.getBoundingClientRect().width ?? 416;
      layer.current.style.setProperty('--pin-slot-size', `${slotSize}px`);
      const bounds = garden.getBoundingClientRect();
      const main = garden.querySelector('.my-petals-flower .matters-wheel')?.getBoundingClientRect();
      if (!main) return;
      const relative = rect => ({ left: rect.left - bounds.left, top: rect.top - bounds.top, width: rect.width, height: rect.height });
      const clusters = [...layer.current.querySelectorAll('.secondary-pin-cluster')].map(node => ({ ...relative(node.getBoundingClientRect()), index: Number(node.dataset.petalIndex), key: node.dataset.pinSlotId }));
      const obstacles = [...garden.querySelectorAll('.pinned-flower-section, .petal-exploration-panel')].map(node => relative(node.getBoundingClientRect()));
      const next = layoutSecondaryPins(relative(main), bounds, clusters, obstacles);
      const neededHeight = Math.max(bounds.height, ...clusters.map(cluster => next[cluster.key].top + cluster.height + 24));
      if (neededHeight > bounds.height + 1) garden.style.setProperty('--secondary-pin-height', `${neededHeight}px`);
      setPositions(current => JSON.stringify(current) === JSON.stringify(next) ? current : next);
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    const observer = new ResizeObserver(schedule);
    [garden, ...garden.querySelectorAll('.my-petals-flower, .pinned-flower-section, .petal-exploration-panel, .secondary-pin-cluster')].forEach(node => observer.observe(node));
    window.addEventListener('resize', schedule);
    garden.addEventListener('willow-pin-layout', schedule);
    schedule();
    return () => { observer.disconnect(); cancelAnimationFrame(frame); window.removeEventListener('resize', schedule); garden.removeEventListener('willow-pin-layout', schedule); garden.style.removeProperty('--secondary-pin-height'); };
  }, [itemsKey, layoutKey, anchors]);
  useLayoutEffect(() => { layer.current?.parentElement?.dispatchEvent(new Event('willow-pin-layout')); }, [positions]);
  return items.length ? <div ref={layer} className="secondary-pinned-flowers" role="group" aria-label="Other pinned actions — select a flower to make it primary">
    {anchors ? items.map(item => {
      const center = anchors[item.id];
      return <div key={item.id} className="secondary-pin-cluster is-anchored" data-petal-index={PETAL_NAMES.indexOf(item.petal)} style={center ? { left: center.x, top: center.y } : undefined}>
        <SmallPin item={item} onSelect={onSelect} disabled={disabled} />
      </div>;
    }) : items.map(item => {
      const position = positions[item.id];
      return <div key={item.id} className="secondary-pin-cluster has-reserved-space" data-pin-slot-id={item.id} data-petal-index={PETAL_NAMES.indexOf(item.petal)} style={{ ...position, visibility: position ? 'visible' : 'hidden' }}>
        <SmallPin item={item} onSelect={onSelect} disabled={disabled} />
      </div>;
    })}
  </div> : null;
};
