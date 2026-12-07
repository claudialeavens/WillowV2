import React, { useLayoutEffect, useRef, useState } from 'react';
import { flowerStems } from './botanicalFlowerStems';
import { packedFlowerStems, curveClearsControl } from './packedFlowerStems';
import { paintStem } from './botanicalStem';
import { flowerSprigs } from './PersonalFlowerArtwork';

const leafColors = ['#a9b982', '#acbb8c', '#bcc69b'];

export const PersonalFlowerConnections = ({ layoutKey, explorationPetal, panelOnly = false, packed = false, primaryId }) => {
  const artwork = useRef(null);
  const [branches, setBranches] = useState([]);
  useLayoutEffect(() => {
    const garden = artwork.current.parentElement;
    const wheel = garden.querySelector('.my-petals-flower .matters-wheel');
    if (!wheel) return;
    const panel = garden.querySelector('.petal-exploration-panel');
    const tabs = garden.closest('.matters-page')?.querySelector('.petal-view-toggle');
    const labels = [...wheel.querySelectorAll('.matters-petal-label')];
    const groups = labels.map((label,index) => {
      const isPanel = panel && explorationPetal === label.closest('button')?.dataset.petal;
      const blooms = isPanel || panelOnly ? [] : [...garden.querySelectorAll(
        `.petal-recommendations-${index} .personal-petal-flower, .secondary-pinned-flower[data-petal-index="${index}"]`
      )];
      return {index, blooms, panel:isPanel ? panel : null};
    });
    let frame;
    let previousGeometry;
    const measure = () => {
      const bounds = artwork.current.getBoundingClientRect();
      const relative = node => {
        const {left,top,width,height} = node.getBoundingClientRect();
        return {left:left-bounds.left, top:top-bounds.top, width, height};
      };
      const geometry = groups.map(({index,blooms,panel}) => ({
        index, targets:panel ? [{panel:true,box:relative(panel)}] : blooms.flatMap(bloom => {
          const svg = bloom.querySelector('.personal-flower-art');
          const matrix = svg?.getScreenCTM();
          if (!matrix || !svg.getBoundingClientRect().width) return [];
          const sprig = point => {
            const p = new DOMPoint(point.x,point.y).matrixTransform(matrix);
            return {x:p.x-bounds.left,y:p.y-bounds.top};
          };
          const section = bloom.closest('.radial-primary-pin');
          const controls = section?.querySelector('.radial-pin-controls');
          return [{id:bloom.dataset.pinId || section?.dataset.pinId || index,box:relative(svg),
            controls:controls && relative(controls),
            leftSprig:sprig(flowerSprigs.left),rightSprig:sprig(flowerSprigs.right)}];
        }),
      }));
      const main = relative(wheel);
      const exclusions=tabs ? [relative(tabs)] : [];
      const signature = JSON.stringify([main,bounds.width,geometry,exclusions]);
      if (signature === previousGeometry) return;
      previousGeometry = signature;
      const scale = Math.min(1.15,Math.max(.55,main.width/736));
      const routingBounds={width:bounds.width,height:bounds.height,rise:layoutKey?.rise,exclusions};
      let stems = packed ? packedFlowerStems(main,geometry,routingBounds,scale) : flowerStems(main,geometry,bounds).stems;
      if(!packed && !panelOnly && !geometry.some(group=>group.targets.some(target=>target.panel)) &&
        stems.some(stem=>stem.curves.some(curve=>exclusions.some(box=>!curveClearsControl(curve,box))))) {
        stems=packedFlowerStems(main,geometry,routingBounds,scale);
      }
      setBranches(stems.map(stem => {
        const painted=paintStem(stem,scale);
        // Keep the complete leaf silhouette outside the tab control as well.
        painted.leaves=painted.leaves.filter(leaf=>exclusions.every(box=>{
          const margin=leaf.size*1.2+6*scale;
          return leaf.x+margin<box.left || leaf.x-margin>box.left+box.width ||
            leaf.y+margin<box.top || leaf.y-margin>box.top+box.height;
        }));
        return {key:stem.key,budId:stem.budId,...painted};
      }));
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    const observer = new ResizeObserver(schedule);
    [garden,wheel,...(tabs ? [tabs] : []),...groups.flatMap(g=>g.panel ? [g.panel] : g.blooms)].forEach(node=>observer.observe(node));
    window.addEventListener('resize',schedule);
    garden.addEventListener('willow-pin-layout',schedule);
    garden.addEventListener('scroll',schedule,true);
    measure();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('resize',schedule);
      garden.removeEventListener('willow-pin-layout',schedule);
      garden.removeEventListener('scroll',schedule,true);
    };
  }, [layoutKey, explorationPetal, panelOnly, packed, primaryId]);

  return <svg ref={artwork} className="personal-flower-connections" aria-hidden="true" focusable="false">
    {branches.map(({key,budId,outline,leaves}) => <g key={key} data-stem={key} data-bloom={budId}>
      <path d={outline} fill="#829265" />
      {leaves.map(({x,y,angle,size,breadth,tint},i) =>
        <g key={i} transform={`translate(${x} ${y}) rotate(${angle}) scale(${size} ${size*breadth})`}>
          <path d="M0 0 C.19 -.6 .56 -1 .99 -.65 C.8 -.42 .51 .81 0 0Z" fill={leafColors[tint]} />
          <path d="M.02 0 Q.42 -.04 .8 -.51" stroke="#8a9c70" strokeWidth=".038" fill="none" />
        </g>)}
    </g>)}
  </svg>;
};
