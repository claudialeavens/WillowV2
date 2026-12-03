import React, { useLayoutEffect, useRef, useState } from 'react';
import { flowerVinePath } from './flowerVinePath';
import { directPetalVine } from './radialPinnedLayout';
import { vinesTouch } from './vineSeparation';

export const PersonalFlowerConnections = ({ layoutKey, explorationPetal, direct = false }) => {
  const artwork = useRef(null);
  const [branches, setBranches] = useState([]);
  useLayoutEffect(() => {
    const garden = artwork.current?.parentElement;
    if (!garden) return;
    let frame;
    const measure = () => {
      const bounds = garden.getBoundingClientRect();
      const main = garden.querySelector('.my-petals-flower .matters-wheel')?.getBoundingClientRect();
      if (!main) return;
      const relative = rect => ({ left: rect.left - bounds.left, top: rect.top - bounds.top, width: rect.width, height: rect.height });
      const workPanel = garden.querySelector('.petal-exploration-panel')?.getBoundingClientRect();
      const labels = garden.querySelectorAll('.my-petals-flower .matters-petal-label');
      const next = [...labels].flatMap((label, index) => {
        const panel = explorationPetal === label.closest('button')?.dataset.petal
          ? garden.querySelector('.petal-exploration-panel') : null;
        const blooms = panel ? [panel] : [...garden.querySelectorAll(`.petal-recommendations-${index} .personal-petal-flower, .secondary-pinned-flower[data-petal-index="${index}"]`)];
        const orderedBlooms = direct ? [...blooms].sort((a,b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top) : blooms;
        return orderedBlooms.flatMap((bloom, vineOrder) => {
          const vine = flowerVinePath;
          const pinId = bloom.dataset.pinId;
          const target = { ...relative(bloom.getBoundingClientRect()), vineOrder, vineCount:orderedBlooms.length };
          if (direct) target.reservedSize = bloom.closest('.radial-secondary-pin, .radial-primary-pin')?.getBoundingClientRect().width ?? target.width;
          if (!panel) {
            const screen = bloom.getBoundingClientRect();
            const cx = screen.left + screen.width / 2;
            const cy = screen.top + screen.height / 2;
            const approach = vine(relative(main), index, target, workPanel && relative(workPanel)).exit;
            const direction = Math.atan2(approach.y + bounds.top - cy, approach.x + bounds.left - cx);
            const shapes = [...bloom.querySelectorAll('.personal-flower-petal, svg > path, svg > circle')].map(shape => ({ shape, inverse: shape.getScreenCTM()?.inverse() })).filter(item => item.inverse);
            if (shapes.length) {
              let inside = 0, outside = screen.width * .6;
              for (let step = 0; step < 20; step++) {
                const radius = (inside + outside) / 2;
                const candidate = new DOMPoint(cx + Math.cos(direction) * radius, cy + Math.sin(direction) * radius);
                if (shapes.some(({ shape, inverse }) => shape.isPointInFill(candidate.matrixTransform(inverse)))) inside = radius;
                else outside = radius;
              }
              target.edge = { x: cx + Math.cos(direction) * inside - bounds.left, y: cy + Math.sin(direction) * inside - bounds.top };
            }
          }
          return [{ pinId, small: !!pinId, reroute: direct && !panel ? () => directPetalVine(relative(main), index, { ...target, edge:undefined }) : null, ...vine(relative(main), index,
            { ...target, isPanel: !!panel },
            workPanel && relative(workPanel)) }];
        });
      });
      if (direct) {
        // Prefer the exact My petals curves; fan crowded routes apart only
        // where those curves would cross or share a stem.
        const separated = new Set();
        for (let pass=0;pass<next.length;pass++) {
          let changed=false;
          for(let i=0;i<next.length;i++)for(let j=i+1;j<next.length;j++) {
            if(!vinesTouch(next[i].path,next[j].path))continue;
            for(const k of [i,j])if(next[k].reroute&&!separated.has(k)) {
              Object.assign(next[k],next[k].reroute()); separated.add(k);changed=true;
            }
          }
          if(!changed)break;
        }
      }
      setBranches(current => JSON.stringify(current) === JSON.stringify(next) ? current : next);
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    const observer = new ResizeObserver(schedule);
    observer.observe(garden);
    garden.querySelectorAll('.my-petals-flower, .personal-flower-section, .petal-exploration-panel, .secondary-pin-cluster, .radial-secondary-pin').forEach(node => observer.observe(node));
    window.addEventListener('resize', schedule);
    garden.addEventListener('willow-pin-layout', schedule);
    garden.addEventListener('scroll', schedule, true);
    schedule();
    return () => { observer.disconnect(); cancelAnimationFrame(frame); window.removeEventListener('resize', schedule); garden.removeEventListener('willow-pin-layout', schedule); garden.removeEventListener('scroll', schedule, true); };
  }, [layoutKey, explorationPetal, direct]);
  return <svg ref={artwork} className="personal-flower-connections" aria-hidden="true">
    {branches.map((branch, index) => <g key={index} data-pin-id={branch.pinId}>
      <path d={branch.path} fill="none" stroke="#849362" strokeWidth={branch.small ? 1.5 : 2.5} strokeLinecap="round" />
      <g transform={`translate(${branch.x} ${branch.y}) rotate(${branch.angle}) scale(${branch.small ? .65 : 1})`} fill="#b5c58b" stroke="#8b9f69" strokeWidth="1">
        <path d="M0 0Q-7-22-26-17Q-24 0 0 0Z" />
        <path d="M8 0Q20 24 36 16Q32 0 8 0Z" />
      </g>
    </g>)}
  </svg>;
};
