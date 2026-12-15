import { flowerEnvelope, translatePolygon, rectangle } from './flowerPackingGeometry.js';
import { vineClearance } from './vineClearance.js';
import { curvesThrough, distance, mix, polar } from './botanicalStem.js';

const stackedRouteCache=new Map();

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

// Check the fitted curve as well as its route chords against bloom silhouettes.
function curveClearsObstacle(curve,obstacle,depth=0) {
  const [a,b,c,d]=curve;
  const flat=Math.max(distance(a,b)+distance(b,c)+distance(c,d)-distance(a,d),0);
  if(flat<.015 || depth===12) return clears(a,d,obstacle);
  const ab=mix(a,b,.5),bc=mix(b,c,.5),cd=mix(c,d,.5),abc=mix(ab,bc,.5),bcd=mix(bc,cd,.5),mid=mix(abc,bcd,.5);
  return curveClearsObstacle([a,ab,abc,mid],obstacle,depth+1) && curveClearsObstacle([mid,bcd,cd,d],obstacle,depth+1);
}

// Visibility graph around bloom outlines. Waypoints sit outside the obstacles
// so adjacent chords and the Béziers fitted through them both have clearance.
function growthSpace(obstacles,bounds,scale,barriers) {
  const waypoints=[];
  const gutter=bounds.strict ? (bounds.gutter ?? 0)-(bounds.routeInset ?? 0) : 0;
  const inside = p => p.x>=-gutter && p.x<=bounds.width+gutter && p.y>=-(bounds.rise || 0)+1 && p.y<=bounds.height;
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
  if(bounds.strict) {
    // Open lanes at the garden edges and between rows keep a long shoot
    // from being forced through another bloom's interior.
    const columns=[-gutter+2*scale,8*scale,bounds.width*.25,bounds.width*.5,bounds.width*.75,bounds.width-8*scale,bounds.width+gutter-2*scale];
    for(let y=8*scale;y<bounds.height;y+=70*scale) for(const x of columns) {
      const p={x,y};
      if(inside(p) && visible(p,p)) waypoints.push(p);
    }
  }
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

// Visibility vertices alone can miss a narrow passage between an existing
// curved shoot and a bloom. A local grid search completes those passages;
// the resulting route is simplified and fitted with the same botanical curves.
function growThroughPassages(starts,ports,space,scale) {
  if(!ports.length) return;
  const step=Math.max(4,6*scale),nodes=new Map(),heap=[],cost=new Map(),previous=new Map();
  const estimate=p=>Math.min(...ports.map(q=>distance(p,q)));
  const push=(p,g)=>{
    const entry={p,g,f:g+estimate(p)};heap.push(entry);let i=heap.length-1;
    while(i){const parent=(i-1)>>1;if(heap[parent].f<=entry.f)break;heap[i]=heap[parent];i=parent;}heap[i]=entry;
  };
  const pop=()=>{
    const first=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let child=i*2+1;if(child+1<heap.length&&heap[child+1].f<heap[child].f)child++;if(heap[child].f>=last.f)break;heap[i]=heap[child];i=child;}heap[i]=last;}return first;
  };
  const node=(x,y)=>{
    const key=x+':'+y;if(!nodes.has(key)){const p={x:x*step,y:y*step};nodes.set(key,space.inside(p)&&space.visible(p,p)?p:null);}return nodes.get(key);
  };
  for(const start of starts){cost.set(start,0);push(start,0);}
  let visits=0;
  while(heap.length && visits++<70000){
    if(space.deadline && performance.now()>space.deadline)return;
    const {p,g}=pop();if(g!==cost.get(p))continue;
    const port=ports.find(q=>space.visible(p,q));
    if(port){const path=[p,port];while(previous.has(path[0]))path.unshift(previous.get(path[0]));
      const simplified=[path[0]];let i=0;
      while(i<path.length-1){let next=path.length-1;while(next>i+1&&!space.visible(path[i],path[next]))next--;simplified.push(path[next]);i=next;}
      return simplified;
    }
    const x=Math.round(p.x/step),y=Math.round(p.y/step);
    for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
      if(!dx&&!dy)continue;const q=node(x+dx,y+dy);if(!q||q===p||!space.visible(p,q))continue;
      const next=g+distance(p,q);if(next>=(cost.get(q)??Infinity))continue;
      cost.set(q,next);previous.set(q,p);push(q,next);
    }
  }
}

function routePackedFlowerStems(main,groups,bounds,scale) {
  const wheel=centerOf(main), radius=main.width*.456;
  const protectedControls=(bounds.exclusions ?? []).map(box=>({left:box.left-6*scale,top:box.top-6*scale,
    width:box.width+12*scale,height:box.height+12*scale}));
  const controlObstacles=protectedControls.map(box=>({...centerOf(box),r:Math.hypot(box.width,box.height)/2,
    hull:rectangle(box.left,box.top,box.left+box.width,box.top+box.height)}));
  const obstacles=[{...wheel,r:radius+3*scale,main:true,hull:translatePolygon(flowerEnvelope(main.width+(bounds.strict && !bounds.compact ? 28*scale : 0),false),wheel.x,wheel.y)}];
  for(const {targets} of groups) for(const target of targets) {
    const bloom=centerOf(target.box);
    obstacles.push({...bloom,r:target.box.width*.467+3*scale,hull:translatePolygon(flowerEnvelope(target.box.width+(bounds.strict && !bounds.compact ? 64*scale : 0)),bloom.x,bloom.y)});
    if(target.controls) {
      const b=target.controls, r=b.height/2;
      // Round toolbar ends and the middle must all be clear of the vine.
      for(const t of [0,.5,1]) obstacles.push({x:b.left+r+t*(b.width-2*r),y:b.top+r,r:r+4*scale});
    }
  }
  const stems=[],segments=[];
  for(const [groupOrder,{index,targets}] of groups.entries()) {
    if(!targets.length) continue;
    const routeBounds=bounds.strict ? {...bounds,routeInset:bounds.compact ? 0 : (groups.length-groupOrder-1)*5*scale} : bounds;
    const corridors=groups.filter(group=>group.index!==index && group.targets.length).map(group=>{
      const direction=(group.index*60-90)*Math.PI/180,origin=polar(wheel,radius,direction);
      return [origin,polar(origin,(bounds.strict ? (bounds.compact ? 100 : 60) : 30)*scale,direction)];
    });
    // Each category's completed curves are hard barriers for later categories.
    // Its own shoots remain available as natural branch points.
    const barriers=vineClearance([...segments,...corridors],scale);
    const space=growthSpace([...obstacles,...controlObstacles],routeBounds,scale,barriers);
    const controlSpace=growthSpace([obstacles[0],...controlObstacles],bounds,scale,barriers);
    const clearOrigin=(a,b)=>controlObstacles.every(obstacle=>clears(a,b,obstacle)) && barriers.visible(a,b);
    const angle=(index*60-90)*Math.PI/180;
    let root=polar(wheel,radius,angle);
    const departureLength=(bounds.strict && !bounds.compact ? 28 : 13)*scale;
    let rootExit={...polar(root,departureLength,angle),angle};
    if(!clearOrigin(root,rootExit)) {
      const alternatives=[angle+Math.PI/2,angle-Math.PI/2,angle+Math.PI].map(direction=>({...polar(root,departureLength,direction),angle:direction}));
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
      if(bounds.strict && !bounds.compact) for(let petal=0;petal<6;petal++) for(const side of [-1,1]) {
        const p=cubic([{x:0,y:0},{x:-86,y:-18},{x:-116,y:-133},{x:0,y:-228}],.8);
        const angle=petal*Math.PI/3,x=p.x*side*bud.box.width/500,y=p.y*bud.box.width/500;
        const end={x:bloom.x+x*Math.cos(angle)-y*Math.sin(angle),y:bloom.y+x*Math.sin(angle)+y*Math.cos(angle)};
        ports.push({...polar(bloom,bud.box.width*.57,heading(bloom,end)),end});
      }
      const safePorts=ports.filter(p=>controlSpace.visible(p,p.end));
      const usable=safePorts.filter(p=>space.inside(p) && space.visible(p,p));

      let route=growTo(starts,usable.length ? usable : safePorts,space,scale);
      if(!route && bounds.strict) route=growThroughPassages(starts,usable,space,scale);
      if(!route && bounds.strict && i===0) {
        // A vine can emerge from either shoulder of its own parent petal.
        // Keep that attachment botanical when a neighbouring shoot has used
        // the passage beside the tip, rather than crossing or dropping it.
        for(const t of [.9,.8,.7]) for(const side of [-1,1]) {
          if(route)break;
          const p=cubic([{x:0,y:0},{x:-86,y:-18},{x:-116,y:-133},{x:0,y:-228}],t);
          const rotation=index*Math.PI/3,x=p.x*side*main.width/500,y=p.y*main.width/500;
          const candidate={x:wheel.x+x*Math.cos(rotation)-y*Math.sin(rotation),y:wheel.y+x*Math.sin(rotation)+y*Math.cos(rotation)};
          const direction=heading(wheel,candidate),exit={...polar(wheel,radius+28*scale,direction),angle:direction};
          if(!space.inside(exit)||!clearOrigin(candidate,exit)||!space.visible(exit,exit))continue;
          const alternative=growTo([exit],usable,space,scale);
          if(alternative){root=candidate;rootExit=exit;starts[0]=exit;route=alternative;break;}
        }
      }

      if(!route && !bounds.strict) route=growTo(starts,safePorts,controlSpace,scale);
      if(!route && !bounds.strict) {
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
      const curves=curvesThrough(points,departure,heading(port,port.end)).map((curve,curveIndex,all)=>{
        const clearFlowers = candidate => !bounds.strict || obstacles.every(obstacle=>{
          if(obstacle.main && curveIndex===0 && start===rootExit) return true;
          if(Math.abs(obstacle.x-bloom.x)<.01 && Math.abs(obstacle.y-bloom.y)<.01 && curveIndex===all.length-1) return true;
          return curveClearsObstacle(candidate,obstacle);
        });
        for(const amount of [1,.75,.5,.25,.1,0]) {
          const candidate=[curve[0],mix(mix(curve[0],curve[3],1/3),curve[1],amount),
            mix(mix(curve[0],curve[3],2/3),curve[2],amount),curve[3]];
          if(clearFlowers(candidate) && protectedControls.every(box=>curveClearsControl(candidate,box)) && barriers.curveClear(candidate)) return candidate;
        }
        return bounds.strict ? null : curve;
      });
      if(curves.some(curve=>!curve)) continue;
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
  const cacheKey=bounds.strict ? JSON.stringify([main,groups,bounds.width,bounds.height,bounds.rise,bounds.exclusions,bounds.gutter,scale]) : null;
  if(cacheKey && stackedRouteCache.has(cacheKey)) return stackedRouteCache.get(cacheKey);
  let active=groups.filter(group=>group.targets.length);
  if(bounds.strict) {
    // Route shoots that must travel to the opposite side first. They need
    // a clear passage; local shoots can then grow beside them without crossing.
    const center=centerOf(main);
    const rank=group=>{
      const side=Math.cos((group.index*60-90)*Math.PI/180);
      const destination=centerOf(group.targets[0].box).x-center.x;
      return Math.abs(side)>.1 && side*destination<-main.width*.04 ? 0 : 1;
    };
    const singleColumn=active.every(group=>group.targets.every(target=>Math.abs(centerOf(target.box).x-center.x)<main.width*.1));
    const order=[1,2,3,0,5,4];
    active=[...active].sort(singleColumn ? (a,b)=>order.indexOf(a.index)-order.indexOf(b.index) : (a,b)=>rank(a)-rank(b) || a.targets[0].box.top-b.targets[0].box.top || a.index-b.index);
  }
  const count=active.reduce((sum,group)=>sum+group.targets.length,0);
  const finish=stems=>{
    if(cacheKey && stems.length===count) {
      stackedRouteCache.set(cacheKey,stems);
      if(stackedRouteCache.size>12) stackedRouteCache.delete(stackedRouteCache.keys().next().value);
    }
    return stems;
  };
  const singleColumn=active.every(group=>group.targets.every(target=>Math.abs(centerOf(target.box).x-centerOf(main).x)<main.width*.1));
  const routingBounds={...bounds,compact:bounds.strict && !singleColumn,deadline:performance.now()+(bounds.strict ? 8000 : 4000)};
  let best=routePackedFlowerStems(main,active,routingBounds,scale);
  if(best.length===count) return finish(best);
  // Rip up and reroute when an earlier tree blocks another category: give
  // the missing category first choice, rather than permitting a crossing.
  let order=active,current=best;
  const seen=new Set();
  for(let attempt=0;attempt<(bounds.strict ? 18 : 6) && performance.now()<routingBounds.deadline;attempt++) {
    const reached=new Set(current.map(stem=>stem.budId));
    const missing=new Set(active.filter(group=>group.targets.some(target=>!reached.has(target.id))).map(group=>group.index));
    order=[...order.filter(group=>missing.has(group.index)),...order.filter(group=>!missing.has(group.index))];
    const key=order.map(group=>group.index).join(',');
    if(seen.has(key)) {
      if(bounds.strict) {
        const shift=Math.floor(attempt/2)%active.length;
        const rotated=[...active.slice(shift),...active.slice(0,shift)];
        order=attempt%2 ? rotated.reverse() : rotated;
      } else order=[...order].reverse();
    }
    seen.add(key);
    const stems=routePackedFlowerStems(main,order,routingBounds,scale);
    current=stems;
    if(stems.length>=best.length) best=stems;
    if(best.length===count) break;
  }
  return finish(best);
}
