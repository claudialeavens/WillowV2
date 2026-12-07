import { pinPackingGeometry } from './flowerPackingGeometry.js';

const angularDistance=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const petalAngle=category=>(category*60-90)*Math.PI/180;
export function angularPinConflict(a,b,center) {
  if(a.category===b.category) return false;
  const aa=Math.atan2(a.y-center.y,a.x-center.x),ba=Math.atan2(b.y-center.y,b.x-center.x);
  const ar=petalAngle(a.category),br=petalAngle(b.category),epsilon=1e-7;
  return angularDistance(aa,br)+epsilon<angularDistance(ba,br) || angularDistance(ba,ar)+epsilon<angularDistance(aa,ar);
}
const initialLayouts=new Map();
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const compare=(a,b)=>{
  for(let i=0;i<a.length;i++) if(Math.abs(a[i]-b[i])>1e-6) return a[i]-b[i];
  return 0;
};

// Only one pin opens at a time. Every site reserves its actual open silhouette
// against each quiet neighbour, plus the real toolbar, independent of selection.
export function packPinnedFlowers(items,main,width,previous,visibleHeight,header={}) {
  const signature=JSON.stringify([items,main,width,visibleHeight,header]);
  if(previous?.packingVersion===2 && previous.signature===signature) return previous;
  if(!previous && initialLayouts.has(signature)) return initialLayouts.get(signature);
  const g=pinPackingGeometry(main,width,header),{slot,scale,bounds,center}=g;
  const rise=header.rise || 0;
  const preferredBottom=Math.min(g.bottom,Number.isFinite(visibleHeight)?visibleHeight:g.bottom);
  const prior=previous?.width===width && previous.main.size===main.size ? previous.pins : {};
  const oldPoint=item=>{
    const pin=prior?.[item.id];
    return pin && {x:pin.left+pin.size/2,y:pin.top+pin.size/2};
  };
  const parent=item=>{
    const angle=petalAngle(item.category);
    return {x:center.x+main.size*.456*Math.cos(angle),y:center.y+main.size*.456*Math.sin(angle)};
  };
  const placementCost=(item,p)=>{
    const root=parent(item),old=oldPoint(item);
    const orbit=angularDistance(Math.atan2(p.y-center.y,p.x-center.x),petalAngle(item.category));
    return Math.hypot(p.x-root.x,p.y-root.y)+orbit*slot*.7+
      (old?Math.hypot(p.x-old.x,p.y-old.y)*.35:0);
  };
  const bottom=p=>p.y+bounds.bottom+g.inset;
  const gardenHeight=points=>Math.max(g.bottom+g.inset,...points.map(bottom));
  const objective=points=>{
    const spill=points.map(p=>Math.max(0,bottom(p)-preferredBottom));
    return [Math.max(0,...spill),spill.filter(value=>value>1e-6).length,spill.reduce((a,b)=>a+b,0),gardenHeight(points)];
  };

  // Candidate sites span two dimensions, including the exact screen edges and
  // the last row fitting the visible area. Geometry is shared by every pin.
  const step=Math.max(10,18*scale),pool=[],seen=new Set();
  const add=(x,y)=>{
    const key=`${Math.round(x*10)},${Math.round(y*10)}`;
    if(seen.has(key) || !g.valid(x,y)) return;
    seen.add(key);pool.push({x,y,toolbars:g.toolbarOptions(x,y)});
  };
  const left=g.inset-bounds.left,right=width-g.inset-bounds.right;
  const top=g.inset-rise-bounds.top;
  const xs=Array.from({length:Math.max(1,Math.ceil((right-left)/step)+1)},(_,i)=>Math.min(right,left+i*step));
  const initialCap=Math.max(top+bounds.bottom+g.inset,preferredBottom);
  let builtTo=top-step;
  function extendPool(cap) {
    for(let y=builtTo+step;y+bounds.bottom+g.inset<=cap+step;y+=step) {
      for(const x of xs) add(x,y);
      builtTo=y;
    }
    for(const x of xs) add(x,cap-bounds.bottom-g.inset);
    for(const item of items) {const p=oldPoint(item);if(p && bottom(p)<=cap) add(p.x,p.y);}
  }
  extendPool(initialCap);
  const depth=new Map();
  const rounds=items.map(item=>{
    const ring=depth.get(item.category)||0;depth.set(item.category,ring+1);
    return {...item,ring};
  });
  const roundOrder=[...rounds].sort((a,b)=>a.ring-b.ring || a.category-b.category);
  const orders=[roundOrder,[...roundOrder].reverse(),[...rounds].sort((a,b)=>a.category-b.category || a.ring-b.ring),
    [...rounds].sort((a,b)=>Number(!!prior?.[b.id])-Number(!!prior?.[a.id]) || a.category-b.category || a.ring-b.ring)];
  const uniqueOrders=orders.filter((order,i)=>orders.findIndex(other=>same(other.map(p=>p.id),order.map(p=>p.id)))===i);

  function conflicts(points) {
    let count=0;
    for(let i=0;i<points.length;i++) for(let j=0;j<i;j++) if(angularPinConflict(points[i],points[j],center)) count++;
    return count;
  }
  const assignmentCost=points=>points.reduce((sum,p)=>sum+placementCost(p,p),0);
  const layoutScore=points=>[...objective(points),conflicts(points),assignmentCost(points)];
  function available(p,points) {
    if(points.some(other=>g.collide(p,other)) || !g.freeControls(p,points).length) return false;
    return points.every(other=>g.freeControls(other,[p,...points.filter(point=>point!==other)]).length);
  }

  // A beam retains alternative arrangements, allowing an early flower to use
  // a different pocket if its first choice would leave a later flower below.
  function search(order,cap,beamWidth=5,edgeFirst=false) {
    const candidates=pool.filter(p=>bottom(p)<=cap+1e-6);
    let beam=[{points:[],cost:0}];
    for(const item of order) {
      const next=[];
      const ranked=candidates.map(p=>{
        const edge=Math.min(p.x-left,right-p.x);
        const cost=edgeFirst ? placementCost(item,p)*.2+p.y*1.2+edge*.8 : placementCost(item,p)+p.y*.75;
        return {p,cost};
      }).sort((a,b)=>a.cost-b.cost || a.p.y-b.p.y || a.p.x-b.p.x);
      for(const state of beam) {
        const distinct=[];
        for(const option of ranked) {
          if(distinct.some(other=>Math.hypot(other.p.x-option.p.x,other.p.y-option.p.y)<slot*.38)) continue;
          const p=option.p;
          if(state.points.some(other=>g.collide(p,other))) continue;
          const allowed=g.freeControls(p,state.points);
          if(!allowed.length || state.points.some(other=>!other.allowed.some(i=>g.toolbarClears(other,p,i)))) continue;
          distinct.push(option);
          const points=state.points.map(other=>({...other,allowed:other.allowed.filter(i=>g.toolbarClears(other,p,i))}));
          next.push({points:[...points,{...p,...item,allowed}],cost:state.cost+option.cost});
          if(distinct.length>=beamWidth) break;
        }
      }
      if(!next.length) return null;
      next.sort((a,b)=>a.cost-b.cost);
      const keys=new Set();
      beam=next.filter(state=>{
        const key=state.points.map(p=>`${Math.round(p.x/step)},${Math.round(p.y/step)}`).sort().join('|');
        if(keys.has(key)) return false;keys.add(key);return true;
      }).slice(0,beamWidth);
    }
    return beam.map(state=>state.points).sort((a,b)=>compare(layoutScore(a),layoutScore(b)))[0];
  }

  let best=null;
  const retain=points=>{if(points && (!best || compare(layoutScore(points),layoutScore(best))<0)) best=points;};
  for(const order of uniqueOrders) {retain(search(order,initialCap));retain(search(order,initialCap,items.length<=12 && width>main.size+slot*2 ? 16 : 7,true));}
  if(!best) {
    // First find a complete upper bound, then search between it and the visible
    // area. Category order is never allowed to force a taller layout first.
    let cap=initialCap;
    const increment=Math.max(slot*.9,step*4);
    for(let attempts=0;!best && attempts<=items.length+2;attempts++) {
      cap=initialCap+increment*2**attempts;extendPool(cap);
      for(const order of uniqueOrders.slice(0,2)) {retain(search(order,cap,3));retain(search(order,cap,5,true));}
    }
    let lower=initialCap,upper=gardenHeight(best);
    for(let iteration=0;iteration<3 && upper-lower>step;iteration++) {
      const cap=(lower+upper)/2;let found=false;
      for(const order of uniqueOrders) {
        const result=search(order,cap,4) || search(order,cap,7,true);
        if(result) {retain(result);found=true;}
      }
      if(found) upper=Math.min(cap,gardenHeight(best));else lower=cap;
    }
  }

  // Revisit all sites after the whole garden exists. A lower flower may move
  // up directly, or trade pockets with a blocker that can fit somewhere else.
  for(let pass=0;pass<2;pass++) {
    for(const original of [...best].sort((a,b)=>bottom(b)-bottom(a))) {
      const index=best.findIndex(p=>p.id===original.id),others=best.filter((_,i)=>i!==index);
      let replacement=best[index],score=layoutScore(best);
      for(const p of pool) {
        if(bottom(p)>bottom(replacement)+1e-6 || !available(p,others)) continue;
        const candidate=[...others,{...original,...p}],candidateScore=layoutScore(candidate);
        if(compare(candidateScore,score)<0) {replacement={...original,...p};score=candidateScore;}
      }
      best=best.map((p,i)=>i===index?replacement:p);
    }
  }

  for(const target of [...best].filter(p=>bottom(p)>preferredBottom).sort((a,b)=>bottom(b)-bottom(a))) {
    const alternatives=pool.filter(p=>bottom(p)<bottom(target)-step).sort((a,b)=>a.y-b.y || placementCost(target,a)-placementCost(target,b));
    const tested=[];
    let improvedLayout=null;
    for(const site of alternatives) {
      if(tested.some(p=>Math.hypot(p.x-site.x,p.y-site.y)<slot*.3)) continue;
      const blockers=best.filter(p=>p.id!==target.id && g.collide(site,p));
      if(blockers.length!==1) continue;
      tested.push(site);
      const blocker=blockers[0],rest=best.filter(p=>p.id!==target.id && p.id!==blocker.id);
      const moved={...target,...site};
      for(const spare of pool) {
        if(bottom(spare)>gardenHeight(best) || !available(spare,[...rest,moved])) continue;
        const candidate=[...rest,moved,{...blocker,...spare}];
        if(compare(layoutScore(candidate),layoutScore(improvedLayout || best))<0) improvedLayout=candidate;
      }
      if(tested.length>=16) break;
    }
    if(improvedLayout) best=improvedLayout;
  }

  // A two-flower repair may free another upper pocket. Finish with a sweep
  // that cannot leave a lower bloom when it can move up without a collision.
  for(let pass=0;pass<items.length;pass++) {
    let moved=false;
    for(const target of [...best].sort((a,b)=>bottom(b)-bottom(a))) {
      if(bottom(target)<=preferredBottom) continue;
      const others=best.filter(p=>p.id!==target.id);
      let replacement=target,currentScore=layoutScore(best);
      for(const site of pool) {
        if(bottom(site)>=bottom(replacement)-1e-6 || !available(site,others)) continue;
        const candidate=[...others,{...target,...site}],score=layoutScore(candidate);
        if(compare(score,currentScore)<0) {replacement={...target,...site};currentScore=score;}
      }
      if(replacement!==target) {best=best.map(p=>p.id===target.id?replacement:p);moved=true;}
    }
    if(!moved) break;
  }

  // Reassign identical footprints to improve botanical ordering and parent
  // proximity without sacrificing a compact arrangement or moving any site.
  const orbit=p=>Math.atan2(p.y-center.y,p.x-center.x);
  const sites=[...best].sort((a,b)=>orbit(a)-orbit(b));
  const sequence=[...rounds].sort((a,b)=>a.category-b.category || a.ring-b.ring);
  for(let offset=0;offset<sites.length;offset++) {
    const candidate=sequence.map((item,i)=>({...item,x:sites[(i+offset)%sites.length].x,y:sites[(i+offset)%sites.length].y,toolbars:sites[(i+offset)%sites.length].toolbars}));
    if(compare(layoutScore(candidate),layoutScore(best))<0) best=candidate;
  }
  let improved;
  do {
    improved=false;
    for(let i=0;i<best.length;i++) for(let j=i+1;j<best.length;j++) {
      const a=best[i],b=best[j];
      const candidate=best.map((p,k)=>k===i?{...a,x:b.x,y:b.y,toolbars:b.toolbars}:k===j?{...b,x:a.x,y:a.y,toolbars:a.toolbars}:p);
      if(compare(layoutScore(candidate),layoutScore(best))<0) {best=candidate;improved=true;}
    }
  } while(improved);
  const pins=Object.fromEntries(best.map(p=>[p.id,{left:p.x-slot/2,top:p.y-slot/2,size:slot,category:p.category,controlsSide:g.freeControls(p,best.filter(other=>other!==p))[0]===1?'left':'right'}]));
  const count=conflicts(best);
  const result={width,height:gardenHeight(best),main,pins,packed:true,rise,reservesExpansion:true,
    visibleHeight,headerLeft:header.left,headerRight:header.right,packingVersion:2,signature,
    angularlyOrdered:count===0,angularConflicts:count,cost:assignmentCost(best)};
  if(!previous) {
    if(initialLayouts.size>=24) initialLayouts.delete(initialLayouts.keys().next().value);
    initialLayouts.set(signature,result);
  }
  return result;
}
