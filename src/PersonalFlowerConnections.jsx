import React, { useLayoutEffect, useRef, useState } from 'react';
import { flowerStems } from './botanicalFlowerStems';
import { packedFlowerStems, curveClearsControl } from './packedFlowerStems';
import { paintStem } from './botanicalStem';
import { flowerSprigs } from './PersonalFlowerArtwork';
import { flowerEnvelope, translatePolygon, polygonBounds, insideObstacle } from './flowerPackingGeometry';
import { segmentDistanceSquared } from './vineClearance';
import { mix, distance } from './botanicalStem';

const stackedFrames=new Map();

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
    let routeWorker;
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
          const controls = section?.querySelector('.radial-pin-controls') ?? bloom.closest('.personal-flower-section')?.querySelector('.petal-box-controls');
          return [{id:bloom.dataset.pinId || section?.dataset.pinId || index,box:relative(svg),
            controls:controls && relative(controls),
            leftSprig:sprig(flowerSprigs.left),rightSprig:sprig(flowerSprigs.right)}];
        }),
      }));
      const main = relative(wheel);
      const exclusions=[...(tabs ? [tabs] : []),...garden.querySelectorAll('.personal-flower-more')].map(relative);
      const signature = JSON.stringify([main,bounds.width,bounds.height,geometry,exclusions]);
      if (signature === previousGeometry) return;
      previousGeometry = signature;
      const scale = Math.min(1.15,Math.max(.55,main.width/736));
      const stacked = !packed && !geometry.some(group=>group.targets.some(target=>target.panel)) && geometry.some(group=>group.targets.some(target=>target.box.top >= main.top+main.height));
      const routingBounds={width:bounds.width,height:bounds.height,rise:layoutKey?.rise,exclusions,strict:stacked,gutter:Math.max(0,Math.min(bounds.left,window.innerWidth-bounds.right)-3)};
      const commitStems=stems=>{
      const silhouettes=stacked ? [main,...geometry.flatMap(group=>group.targets.map(target=>target.box))].map((box,index)=>{
        const polygon=translatePolygon(flowerEnvelope(box.width,index!==0),box.left+box.width/2,box.top+box.height/2);
        return {polygon,bounds:polygonBounds(polygon)};
      }) : [];
      const shoots=stacked ? stems.map(stem=>({key:stem.key,segments:stem.curves.flatMap(curve=>{
        const count=Math.max(4,Math.ceil(curve.slice(1).reduce((sum,p,i)=>sum+distance(curve[i],p),0)/(8*scale)));
        const at=t=>mix(mix(mix(curve[0],curve[1],t),mix(curve[1],curve[2],t),t),mix(mix(curve[1],curve[2],t),mix(curve[2],curve[3],t),t),t);
        return Array.from({length:count},(_,i)=>[at(i/count),at((i+1)/count)]);
      })})) : [];
      const leafControls=stacked ? [...exclusions,...geometry.flatMap(group=>group.targets.flatMap(target=>target.controls ? [target.controls] : []))] : exclusions;
      setBranches(stems.map(stem => {
        const painted=stem.painted ? {...stem.painted} : paintStem(stem,scale);
        // Keep the complete leaf silhouette outside the tab control as well.
        painted.leaves=painted.leaves.filter(leaf=>leafControls.every(box=>{
          const margin=leaf.size*1.2+6*scale;
          return leaf.x+margin<box.left || leaf.x-margin>box.left+box.width ||
            leaf.y+margin<box.top || leaf.y-margin>box.top+box.height;
        }) && (!stacked || (
          silhouettes.every(shape=>!insideObstacle(leaf.x,leaf.y,shape) && shape.polygon.every((p,i)=>
            segmentDistanceSquared(leaf,leaf,p,shape.polygon[(i+1)%shape.polygon.length])>(leaf.size*1.3+2*scale)**2)) &&
          shoots.every(shoot=>shoot.key===stem.key || shoot.segments.every(([a,b])=>
            segmentDistanceSquared(leaf,leaf,a,b)>(leaf.size*1.3+3*scale)**2))
        )));
        return {key:stem.key,budId:stem.budId,...painted};
      }));
      };
      routeWorker?.terminate();
      routeWorker=null;
      if(stacked && typeof Worker!=='undefined') {
        const cacheKey=JSON.stringify([signature,routingBounds,scale]);
        if(stackedFrames.has(cacheKey)) { commitStems(stackedFrames.get(cacheKey)); return; }
        setBranches([]);
        const worker=new Worker(new URL('./stackedFlowerRouting.worker.js',import.meta.url),{type:'module'});
        routeWorker=worker;
        worker.onmessage=({data})=>{
          if(routeWorker!==worker)return;
          const expected=geometry.reduce((sum,group)=>sum+group.targets.length,0);
          if(data.length===expected) {
            stackedFrames.set(cacheKey,data);
            if(stackedFrames.size>12)stackedFrames.delete(stackedFrames.keys().next().value);
          }
          commitStems(data);
          worker.terminate();routeWorker=null;
        };
        worker.onerror=()=>{
          if(routeWorker!==worker)return;
          worker.terminate();routeWorker=null;
          commitStems(packedFlowerStems(main,geometry,routingBounds,scale));
        };
        worker.postMessage({main,geometry,bounds:routingBounds,scale});
        return;
      }
      let stems = packed || stacked ? packedFlowerStems(main,geometry,routingBounds,scale) : flowerStems(main,geometry,bounds).stems;
      if(!packed && !panelOnly && !geometry.some(group=>group.targets.some(target=>target.panel)) &&
        stems.some(stem=>stem.curves.some(curve=>exclusions.some(box=>!curveClearsControl(curve,box))))) {
        stems=packedFlowerStems(main,geometry,routingBounds,scale);
      }
      commitStems(stems);
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    const observer = new ResizeObserver(schedule);
    [garden,wheel,...(tabs ? [tabs] : []),...groups.flatMap(g=>g.panel ? [g.panel] : g.blooms)].forEach(node=>observer.observe(node));
    window.addEventListener('resize',schedule);
    garden.addEventListener('willow-pin-layout',schedule);
    garden.addEventListener('scroll',schedule,true);
    measure();
    return () => {
      routeWorker?.terminate();
      routeWorker=null;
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
