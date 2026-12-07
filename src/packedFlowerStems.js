import { flowerEnvelope, translatePolygon, rectangle } from './flowerPackingGeometry.js';
import { vineClearance } from './vineClearance.js';
import { curvesThrough, distance, mix, polar } from './botanicalStem.js';

const heading = (a,b) => Math.atan2(b.y-a.y,b.x-a.x);
const centerOf = box => ({x:box.left+box.width/2,y:box.top+box.height/2});
const turn = (a,b,c) => (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const cubic = ([a,b,c,d],t) => mix(mix(mix(a,b,t),mix(b,c,t),t),mix(mix(b,c,t),mix(c,d,t),t),t);

// Subdivision checks the fitted curve, since a clear waypoint chord alone
// cannot guarantee that its Bézier handles avoid a nearby control.
export function curveClearsControl(curve,box,depth=0) {
  if(Math.max(...curve.map(p=>p.x))<box.left || Math.min(...curve.map(p=>p.x))>box.left+box.width ||
    Math.max(...curve.map(p=>p.y))<box.top || Math.min(...curve.map(p=>p.y))>box.top+box.height) return true;
  if(depth===12) return false;
  const [a,b,c,d]=curve,ab=mix(a,b,.5),bc=mix(b,c,.5),cd=mix(c,d,.5);
  const abc=mix(ab,bc,.5),bcd=mix(bc,cd,.5),mid=mix(abc,bcd,.5);
  return curveClearsControl([a,ab,abc,mid],box,depth+1) && curveClearsControl([mid,bcd,cd,d],box,depth+1);
}

function clears(a,b,obstacle) {
  if (obstacle.hull) {
    // Clip the segment against the polygon's inward half planes.
    let enter=0, leave=1;
    for (const [i,p] of obstacle.hull.entries()) {
      const q=obstacle.hull[(i+1)%obstacle.hull.length], u=turn(p,q,a), v=turn(p,q,b);
      if(u<0 && v<0) return true;
      if(u<0) enter=Math.max(enter,u/(u-v));
      if(v<0) leave=Math.min(leave,u/(u-v));
    }
    return enter>leave;
  }
  const dx=b.x-a.x, dy=b.y-a.y;
  const t=Math.min(1,Math.max(0,((obstacle.x-a.x)*dx+(obstacle.y-a.y)*dy)/(dx*dx+dy*dy || 1)));
  return (a.x+t*dx-obstacle.x)**2+(a.y+t*dy-obstacle.y)**2 >= obstacle.r**2;
}

// Visibility graph around bloom outlines. Waypoints sit outside the obstacles
// so adjacent chords and the Béziers fitted through them both have clearance.
function growthSpace(obstacles,bounds,scale,barriers) {
  const waypoints=[];
  const inside = p => p.x>=0 && p.x<=bounds.width && p.y>=-(bounds.rise || 0)+1 && p.y<=bounds.height;
  for (const o of obstacles) {
    const sides=o.main ? 28 : 14;
    const radius=(o.r+5*scale)/Math.cos(Math.PI/sides);
    for(let i=0;i<sides;i++) {
      let p=polar(o,radius,2*Math.PI*i/sides);
      if(o.hull) {
        // Follow the outside of each petal tip to keep the route in sight.
        const ring=o.hull.map(point=>polar(point,18*scale,heading(o,point)));
        const sector=i*ring.length/sides,k=Math.floor(sector);
        p=mix(ring[k],ring[(k+1)%ring.length],sector-k);
      }
      if (inside(p) && obstacles.every(other=>clears(p,p,other)) && (!barriers || barriers.visible(p,p))) waypoints.push(p);
    }
  }
  const visible=(a,b)=>obstacles.every(o=>clears(a,b,o)) && (!barriers || barriers.visible(a,b));
  for(const p of barriers?.waypoints ?? []) if(inside(p) && visible(p,p)) waypoints.push(p);
  const edges=new Map();
  function neighbors(p) {
    if (!edges.has(p)) edges.set(p,waypoints.filter(q=>q!==p && visible(p,q)));
    return edges.get(p);
  }
  return {neighbors,visible,inside,deadline:bounds.deadline};
}

// Start on an existing shoot of this petal whenever one exists. Search for
// either sprig of the target while keeping other petals’ stems impassable.
function growTo(starts,ports,space,scale) {
  if(!starts.length || !ports.length) return;
  const frontier=new Set(), costs=new Map(), previous=new Map(), visited=new Set();
  const estimates=new Map();
  const estimate=p=>{if(!estimates.has(p)) estimates.set(p,Math.min(...ports.map(port=>distance(p,port))));return estimates.get(p);};
  for(const p of starts) { costs.set(p,0); frontier.add(p); }
  while(frontier.size) {
    if(space.deadline && performance.now()>space.deadline) return;
    let p, best=Infinity;
    for(const q of frontier) {
      const f=costs.get(q)+estimate(q);
      if(f<best) { best=f; p=q; }
    }
    if(ports.includes(p)) {
      const path=[p];
      while(previous.has(path[0])) path.unshift(previous.get(path[0]));
      return path;
    }
    frontier.delete(p); visited.add(p);
    const next=[...ports.filter(q=>space.visible(p,q)),...space.neighbors(p)];
    for(const q of next) {
      if(visited.has(q)) continue;
      const direction=heading(p,q);
      const bendCost=(a,b)=>40*scale*(1-Math.cos(a-b))**2;
      const incoming=previous.has(p) ? heading(previous.get(p),p) : p.angle;
      const departure=incoming===undefined ? 0 : bendCost(incoming,direction);
      const arrival=q.end ? bendCost(direction,heading(q,q.end)) : 0;
      const cost=costs.get(p)+distance(p,q)+departure+arrival;
      if(cost>=(costs.get(q)??Infinity)) continue;
      costs.set(q,cost); previous.set(q,p); frontier.add(q);
    }
  }
}

function routePackedFlowerStems(main,groups,bounds,scale) {
  const wheel=centerOf(main), radius=main.width*.456;
  const protectedControls=(bounds.exclusions ?? []).map(box=>({left:box.left-6*scale,top:box.top-6*scale,
    width:box.width+12*scale,height:box.height+12*scale}));
  const controlObstacles=protectedControls.map(box=>({...centerOf(box),r:Math.hypot(box.width,box.height)/2,
    hull:rectangle(box.left,box.top,box.left+box.width,box.top+box.height)}));
  const obstacles=[{...wheel,r:radius+3*scale,main:true,hull:translatePolygon(flowerEnvelope(main.width,false),wheel.x,wheel.y)}];
  for(const {targets} of groups) for(const target of targets) {
    const bloom=centerOf(target.box);
    obstacles.push({...bloom,r:target.box.width*.467+3*scale,hull:translatePolygon(flowerEnvelope(target.box.width),bloom.x,bloom.y)});
    if(target.controls) {
      const b=target.controls, r=b.height/2;
      // Round toolbar ends and the middle must all be clear of the vine.
      for(const t of [0,.5,1]) obstacles.push({x:b.left+r+t*(b.width-2*r),y:b.top+r,r:r+4*scale});
    }
  }
  const stems=[],segments=[];
  for(const {index,targets} of groups) {
    if(!targets.length) continue;
    const corridors=groups.filter(group=>group.index!==index && group.targets.length).map(group=>{
      const direction=(group.index*60-90)*Math.PI/180,origin=polar(wheel,radius,direction);
      return [origin,polar(origin,30*scale,direction)];
    });
    // Each category's completed curves are hard barriers for later categories.
    // Its own shoots remain available as natural branch points.
    const barriers=vineClearance([...segments,...corridors],scale);
    const space=growthSpace([...obstacles,...controlObstacles],bounds,scale,barriers);
    const controlSpace=growthSpace([obstacles[0],...controlObstacles],bounds,scale,barriers);
    const clearOrigin=(a,b)=>controlObstacles.every(obstacle=>clears(a,b,obstacle)) && barriers.visible(a,b);
    const angle=(index*60-90)*Math.PI/180;
    const root=polar(wheel,radius,angle);
    let rootExit={...polar(root,13*scale,angle),angle};
    if(!clearOrigin(root,rootExit)) {
      const alternatives=[angle+Math.PI/2,angle-Math.PI/2,angle+Math.PI].map(direction=>({...polar(root,13*scale,direction),angle:direction}));
      alternatives.sort((a,b)=>Math.min(...targets.map(target=>distance(a,centerOf(target.box))))-Math.min(...targets.map(target=>distance(b,centerOf(target.box)))));
      rootExit=alternatives.find(point=>clearOrigin(root,point) && space.visible(point,point)) ?? rootExit;
    }
    const starts=[rootExit];
    const buds=[...targets].sort((a,b)=>distance(root,centerOf(a.box))-distance(root,centerOf(b.box)));
    for(const [i,bud] of buds.entries()) {
      if(bounds.deadline && performance.now()>bounds.deadline) break;
      const bloom=centerOf(bud.box);
      const ports=Array.from({length:6},(_,n)=>{
        const direction=(n*60-90)*Math.PI/180;
        const end=polar(bloom,bud.box.width*.456,direction);
        return {...polar(end,30*scale,direction),end};
      });
      for(const [side,end] of [[-1,bud.leftSprig],[1,bud.rightSprig]]) {
        ports.push({x:end.x+side*(bud.box.width*.075+7*scale),
          y:end.y+bud.box.width*.014,end});
      }
      const safePorts=ports.filter(p=>controlSpace.visible(p,p.end));
      const usable=safePorts.filter(p=>space.inside(p) && space.visible(p,p));
      let route=growTo(starts,usable.length ? usable : safePorts,space,scale);
      if(!route) route=growTo(starts,safePorts,controlSpace,scale);
      if(!route) {
        // At a clipped garden edge there can be too little room to pass a
        // sprig. Keep the attachment on the nearest shoot in that case.
        const options=starts.flatMap(p=>safePorts.filter(q=>controlSpace.visible(p,q)).map(q=>[p,q]));
        route=options.sort(([a,b],[c,d])=>distance(a,b)-distance(c,d))[0];
      }
      if(!route) continue;
      const start=route[0], port=route.at(-1);
      const points=start===rootExit ? (controlSpace.visible(root,route[1] ?? port) ? [root] : [root,rootExit]) : [start];
      for(let n=1;n<route.length;n++) {
        const a=points.at(-1), b=route[n], length=distance(a,b);
        if(length>80*scale) {
          const mid=mix(a,b,.48), theta=heading(a,b)+Math.PI/2;
          const bend=Math.min(length*.12,26*scale);
          for(const offset of [bend,-bend,bend*.35,-bend*.35]) {
            const arc=polar(mid,offset,theta);
            if(space.inside(arc) && space.visible(route[n-1],arc) && space.visible(arc,b) && controlSpace.visible(points.at(-1),arc)) {
              points.push(arc); break;
            }
          }
        }
        if(n<route.length-1) points.push(b);
      }
      if(Math.cos(heading(points.at(-1),port)-heading(port,port.end))<.85 || !controlSpace.visible(points.at(-1),port.end)) points.push(port);
      points.push(port.end);
      const firstAngle=heading(points[0],points[1]);
      const departure=firstAngle+.2*Math.atan2(Math.sin(start.angle-firstAngle),Math.cos(start.angle-firstAngle));
      const curves=curvesThrough(points,departure,heading(port,port.end)).map(curve=>{
        for(const amount of [1,.75,.5,.25,.1,0]) {
          const candidate=[curve[0],mix(mix(curve[0],curve[3],1/3),curve[1],amount),
            mix(mix(curve[0],curve[3],2/3),curve[2],amount),curve[3]];
          if(protectedControls.every(box=>curveClearsControl(candidate,box)) && barriers.curveClear(candidate)) return candidate;
        }
        return curve;
      });
      if(curves.some(curve=>protectedControls.some(box=>!curveClearsControl(curve,box)) || !barriers.curveClear(curve))) continue;
      const key='packed-'+index+'-'+bud.id;
      const stem={key,budId:bud.id,curves,base:start===rootExit ? (2.7+Math.min(1.8,(buds.length-1)*.55))*scale : 1.9*scale,tip:scale,radiusAt:barriers.radiusAt};
      stems.push(stem);
      if(!i) starts.length=0;
      let along=0;
      const samples=[],newSegments=[];
      for(const curve of curves) {
        let prev=curve[0];
        const count=Math.max(4,Math.ceil(distance(prev,curve[3])/(12*scale)));
        for(let k=1;k<=count;k++) {
          const p=cubic(curve,k/count);
          const before=along;along+=distance(prev,p);newSegments.push({a:prev,b:p,before,after:along});
          samples.push({...p,angle:heading(prev,p),along});
          prev=p;
        }
      }
      for(const {a,b,before,after} of newSegments) {
        const r=Math.max(barriers.radiusAt(a,(stem.base+(stem.tip-stem.base)*before/along)/2),
          barriers.radiusAt(b,(stem.base+(stem.tip-stem.base)*after/along)/2));
        segments.push(Object.assign([a,b],{radius:r}));
      }
      if (!i) {
        const early=samples.find(p=>p.along>=15*scale && space.visible(p,p));
        if(early) starts.push(early);
      }
      for(const fraction of [.32,.56,.76]) {
        const fork=samples.find(p=>p.along>=along*fraction && space.visible(p,p));
        if(fork) starts.push(fork);
      }
      if(!starts.length) starts.push(rootExit);
    }
  }
  return stems;
}

export function packedFlowerStems(main,groups,bounds,scale) {
  const active=groups.filter(group=>group.targets.length);
  const count=active.reduce((sum,group)=>sum+group.targets.length,0);
  const routingBounds={...bounds,deadline:performance.now()+4000};
  let best=routePackedFlowerStems(main,active,routingBounds,scale);
  if(best.length===count) return best;
  // Rip up and reroute when an earlier tree blocks another category: give
  // the missing category first choice, rather than permitting a crossing.
  let order=active,current=best;
  const seen=new Set();
  for(let attempt=0;attempt<6 && performance.now()<routingBounds.deadline;attempt++) {
    const reached=new Set(current.map(stem=>stem.budId));
    const missing=new Set(active.filter(group=>group.targets.some(target=>!reached.has(target.id))).map(group=>group.index));
    order=[...order.filter(group=>missing.has(group.index)),...order.filter(group=>!missing.has(group.index))];
    const key=order.map(group=>group.index).join(',');
    if(seen.has(key)) order=[...order].reverse();
    seen.add(key);
    const stems=routePackedFlowerStems(main,order,routingBounds,scale);
    current=stems;
    if(stems.length>=best.length) best=stems;
    if(best.length===count) break;
  }
  return best;
}
