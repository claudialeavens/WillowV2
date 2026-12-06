import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Users, Sprout, Sun, Leaf, Heart, ListChecks } from 'lucide-react';
import { PETAL_NAMES } from './petalRecommendations';
import { PersonalPetalFlower } from './PersonalPetalFlower';
import { PersonalFlowerConnections } from './PersonalFlowerConnections';
import { SmallPin } from './SecondaryPinnedFlowers';
import { PetalPinButton } from './PetalPin';
import { radialPinnedLayout } from './radialPinnedLayout';

const icons = [Users, Sprout, Sun, Leaf, Heart, ListChecks];
export const PinnedPetalGarden = ({ items, petalCounts = {}, primaryId, flower, exploration, exploringPetal, onSelect, onOpen, onNotes, onExplore, onExpand, isCompletedOn, onCompleteToday, completionDisabled, disabled }) => {
  const viewport = useRef(null);
  const [space, setSpace] = useState({ width:960, height:900 });
  const width = space.width;
  const itemsKey = items.map(item => `${item.id}:${item.petal}`).join('|');
  useLayoutEffect(() => {
    const node = viewport.current;
    const measure = () => {
      const next = { width:node.clientWidth, height:Math.max(240,window.innerHeight-node.getBoundingClientRect().top-window.scrollY-20) };
      setSpace(current => current.width === next.width && Math.abs(current.height-next.height)<1 ? current : next);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(node); window.addEventListener('resize',measure); measure();
    return () => { observer.disconnect(); window.removeEventListener('resize',measure); };
  }, []);
  const previousLayout = useRef(null);
  const layout = useMemo(() => radialPinnedLayout(items, width, window.innerWidth > 1000 ? 0 : 960, space.height, exploration ? undefined : Math.min(736, width), primaryId, previousLayout.current), [itemsKey, width, space.height, !!exploration, primaryId]);
  useLayoutEffect(() => { previousLayout.current = layout; }, [layout]);
  useLayoutEffect(() => {
    const node = viewport.current;
    const selected = exploration && layout.pins[primaryId];
    const center = selected ? (layout.main.left + layout.main.size / 2 + selected.left + selected.size / 2) / 2 : layout.width / 2;
    node.scrollLeft = Math.max(0, Math.min(layout.width - node.clientWidth, center - node.clientWidth / 2));
  }, [layout.width, width, !!exploration]);
  const previousPrimary = useRef(primaryId);
  useLayoutEffect(() => {
    if (previousPrimary.current !== primaryId) viewport.current?.querySelector('.pinned-action-center')?.focus({ preventScroll:true });
    previousPrimary.current = primaryId;
  }, [primaryId]);
  const box = slot => ({ left: slot.left, top: slot.top, width: slot.size, height: slot.size });
  return <div className={`pinned-garden-workspace${exploration ? ' has-work-panel' : ''}`}>
    {exploration}
    {exploringPetal && <PersonalFlowerConnections panelOnly explorationPetal={exploringPetal} layoutKey={`${exploringPetal}:${layout.width}:${layout.height}`} />}
    <div ref={viewport} className="pinned-garden-viewport" role="region" aria-label="Pinned flower garden" tabIndex={0}>
      <div className="radial-pinned-garden" style={{ width: layout.width, height: layout.height }}>
        <PersonalFlowerConnections layoutKey={`${itemsKey}:${primaryId}:${layout.width}:${layout.height}`} />
        <div className="my-petals-flower" style={box(layout.main)}>{flower}</div>
        {items.map(item => {
          const slot = layout.pins[item.id];
          return item.id === primaryId ? <section key={item.id} className={`pinned-flower-section personal-flower-section petal-recommendations-${slot.category} radial-primary-pin`} style={box(slot)} aria-label={`${item.petal} pinned action`}>
            <PersonalPetalFlower shadingCount={petalCounts[item.petal]} isCompletedOn={isCompletedOn} onCompleteToday={onCompleteToday} completionDisabled={completionDisabled} pinnedOnly multiplePins={items.length > 1} petal={item.petal} items={[item]} Icon={icons[slot.category]} pinnedId={primaryId} onExplore={onExplore} onOpen={onOpen} onNotes={onNotes} />
            <div className="petal-edit-controls radial-pin-controls"><PetalPinButton item={item} /><button type="button" className="petal-window-size" aria-label={`Expand ${item.petal} window`} title="Expand window" onClick={() => onExpand(item.petal)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M11 4H4v16h16v-7M14 3h7v7m0-7L11 13" /></svg></button></div>
          </section> : <div key={item.id} className={`radial-secondary-pin petal-recommendations-${slot.category}`} style={box(slot)}><SmallPin shadingCount={petalCounts[item.petal]} item={item} onSelect={onSelect} disabled={disabled} /></div>;
        })}
      </div>
    </div>
  </div>;
};
