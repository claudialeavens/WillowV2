import { PRIMARY_PIN_SCALE, DEFAULT_PIN_TOOLBAR } from './pinnedFlowerMetrics.js';
import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Users, Sprout, Sun, Leaf, Heart, ListChecks } from 'lucide-react';
import { PETAL_NAMES } from './petalRecommendations';
import { PersonalPetalFlower } from './PersonalPetalFlower';
import { PersonalFlowerConnections } from './PersonalFlowerConnections';
import { SmallPin } from './SecondaryPinnedFlowers';
import { PetalPinButton } from './PetalPin';
import { radialPinnedLayout } from './radialPinnedLayout';
import { explorationFlowerLayout } from './explorationFlowerLayout.js';

const icons = [Users, Sprout, Sun, Leaf, Heart, ListChecks];
export const PinnedPetalGarden = ({ items, petalCounts = {}, primaryId, flower, exploration, exploringPetal, onSelect, onOpen, onNotes, onExplore, onExpand, isCompletedOn, onCompleteToday, completionDisabled, disabled }) => {
  const viewport = useRef(null);
  const [space, setSpace] = useState({ width:960, height:900 });
  const width = space.width;
  const itemsKey = items.map(item => `${item.id}:${item.petal}`).join('|');
  useLayoutEffect(() => {
    const node = viewport.current;
    const measure = () => {
      const garden = node.firstElementChild.getBoundingClientRect();
      const page = node.closest('.matters-page');
      const tabs = page?.querySelector('.petal-view-toggle')?.getBoundingClientRect();
      const heading = page?.querySelector('#matters-heading');
      const range = document.createRange();
      if (heading) range.selectNodeContents(heading);
      const title = heading ? range.getBoundingClientRect() : tabs;
      const rounded=value=>Math.round(value*2)/2;
      const navigation=[...document.querySelectorAll('.main-menu > summary, .account-menu > summary, .home-button, .sign-in')]
        .map(element=>element.getBoundingClientRect());
      const obstacles=[title,page?.querySelector('.matters-question')?.getBoundingClientRect(),tabs,...navigation].filter(Boolean)
        .map(box=>({left:rounded(box.left-garden.left),right:rounded(box.right-garden.left),
          top:rounded(box.top-garden.top),bottom:rounded(box.bottom-garden.top)}));
      const toolbar=node.querySelector('.radial-pin-controls')?.getBoundingClientRect();
      const panel=node.parentElement.querySelector(':scope > .petal-exploration-panel');
      const next = {
        width:node.clientWidth, panelHeight:rounded(panel?.getBoundingClientRect().height ?? 0), height:Math.max(0,window.innerHeight-garden.top-window.scrollY-12),
        // Side pockets beside the heading are part of the garden too. Keep
        // the top navigation clear, while the central header stays protected.
        rise:Math.max(0,garden.top+window.scrollY-8),
        left:tabs ? Math.min(tabs.left,title?.left ?? tabs.left)-garden.left : 0,
        right:tabs ? Math.max(tabs.right,title?.right ?? tabs.right)-garden.left : node.clientWidth,
        obstacles,toolbarWidth:rounded(toolbar?.width ?? DEFAULT_PIN_TOOLBAR.width),toolbarHeight:rounded(toolbar?.height ?? DEFAULT_PIN_TOOLBAR.height)
      };
      setSpace(current => Object.keys(next).every(key=>key==='obstacles'
        ? JSON.stringify(current[key])===JSON.stringify(next[key]) : Math.abs(current[key]-next[key])<1) ? current : next);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    const panel=node.parentElement.querySelector(':scope > .petal-exploration-panel');
    if(panel) observer.observe(panel);
    window.addEventListener('resize',measure); measure();
    return () => { observer.disconnect(); window.removeEventListener('resize',measure); };
  }, [!!exploration]);
  const lastOverview = useRef(null);
  const hasPrimary=!!primaryId;
  const layout = useMemo(() => exploration ? explorationFlowerLayout(items, width, space.panelHeight) : radialPinnedLayout(items, width, window.innerWidth > 1000 ? 0 : 960, space.height, exploration ? undefined : Math.min(736, width), hasPrimary, lastOverview.current, space), [itemsKey, space, !!exploration, hasPrimary]);
  useLayoutEffect(() => { if (layout.packed && !exploration) lastOverview.current = layout; }, [layout, !!exploration]);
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
    <div ref={viewport} style={!exploration ? {paddingTop:Math.max(79,space.rise+8),marginTop:-Math.max(79,space.rise+8)} : {height:space.panelHeight || undefined, overflow:'visible'}} className="pinned-garden-viewport" role="region" aria-label="Pinned flower garden" tabIndex={0}>
      <div className="radial-pinned-garden" style={{ '--primary-pin-scale':PRIMARY_PIN_SCALE, width: layout.width, height: layout.height, top: exploration && space.panelHeight ? (space.panelHeight-layout.height)/2 : undefined, overflowX:layout.packed ? 'clip' : undefined }}>
        <PersonalFlowerConnections primaryId={primaryId} packed={layout.packed} layoutKey={layout} />
        <div className="my-petals-flower" style={box(layout.main)}>{flower}</div>
        {items.map(item => {
          const slot = layout.pins[item.id];
          return item.id === primaryId ? <section key={item.id} data-pin-id={item.id} className={`pinned-flower-section personal-flower-section petal-recommendations-${slot.category} radial-primary-pin`} style={box(slot)} aria-label={`${item.petal} pinned action`}>
            <PersonalPetalFlower shadingCount={petalCounts[item.petal]} isCompletedOn={isCompletedOn} onCompleteToday={onCompleteToday} completionDisabled={completionDisabled} pinnedOnly multiplePins={items.length > 1} petal={item.petal} items={[item]} Icon={icons[slot.category]} pinnedId={primaryId} onExplore={onExplore} onOpen={onOpen} onNotes={onNotes} />
            {!exploration && <div className="petal-edit-controls radial-pin-controls" style={slot.controlsSide==='left' ? {left:0,right:'auto'} : undefined}><PetalPinButton item={item} /><button type="button" className="petal-window-size" aria-label={`Expand ${item.petal} window`} title="Expand window" onClick={() => onExpand(item.petal)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M11 4H4v16h16v-7M14 3h7v7m0-7L11 13" /></svg></button></div>}
          </section> : <div key={item.id} className={`radial-secondary-pin petal-recommendations-${slot.category}`} style={box(slot)}><SmallPin shadingCount={petalCounts[item.petal]} item={item} onSelect={onSelect} disabled={disabled} /></div>;
        })}
      </div>
    </div>
  </div>;
};
