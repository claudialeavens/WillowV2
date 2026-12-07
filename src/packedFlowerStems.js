import { flowerEnvelope, translatePolygon } from './flowerPackingGeometry.js';
import { curvesThrough, distance, mix, polar } from './botanicalStem.js';

const heading = (a,b) => Math.atan2(b.y-a.y,b.x-a.x);
const centerOf = box => ({x:box.left+box.width/2,y:box.top+box.height/2});
const turn = (a,b,c) => (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const crosses = (a,b,c,d) => turn(a,b,c)*turn(a,b,d)<0 && turn(c,d,a)*turn(c,d,b)<0;
const cubic = ([a,b,c,d],t) => mix(mix(mix(a,b,t),mix(b,c,t),t),mix(mix(b,c,t),mix(c,d,t),t),t);

function clears(a,b,obstacle) {
  if (obstacle.hull) {
    // Clip the segment against the six inward half planes.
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
function growthSpace(obstacles,bounds,scale) {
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
      if (inside(p) && obstacles.every(other=>clears(p,p,other))) waypoints.push(p);
    }
  }
  const visible=(a,b)=>obstacles.every(o=>clears(a,b,o));
  const edges=new Map();
  function neighbors(p) {
    if (!edges.has(p)) edges.set(p,waypoints.filter(q=>q!==p && visible(p,q)));
    return edges.get(p);
  }
  return {neighbors,visible,inside};
}

// Start on an existing shoot of this petal whenever one exists. Search for
// either sprig of the target, charging a detour cost for crossing another stem.
function growTo(starts,ports,space,segments,scale) {
  const frontier=new Set(), costs=new Map(), previous=new Map(), visited=new Set();
  const estimate=p=>Math.min(...ports.map(port=>distance(p,port)));
  const crossingCost=(a,b)=>segments.some(([c,d])=>crosses(a,b,c,d)) ? 500*scale : 0;
  for(const p of starts) { costs.set(p,0); frontier.add(p); }
  while(frontier.size) {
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
      const cost=costs.get(p)+distance(p,q)+crossingCost(p,q)+departure+arrival;
      if(cost>=(costs.get(q)??Infinity)) continue;
      costs.set(q,cost); previous.set(q,p); frontier.add(q);
    }
  }
}

export function packedFlowerStems(main,groups,bounds,scale) {
  const wheel=centerOf(main), radius=main.width*.456;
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
  const space=growthSpace(obstacles,bounds,scale);
  const stems=[], segments=[];
  for(const {index,targets} of groups) {
    const angle=(index*60-90)*Math.PI/180;
    const root=polar(wheel,radius,angle);
    const rootExit={...polar(root,13*scale,angle),angle};
    const starts=[rootExit];
    const buds=[...targets].sort((a,b)=>distance(root,centerOf(a.box))-distance(root,centerOf(b.box)));
    for(const [i,bud] of buds.entries()) {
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
      const usable=ports.filter(p=>space.inside(p) && space.visible(p,p));
      let route=growTo(starts,usable.length ? usable : ports,space,segments,scale);
      if(!route) {
        // At a clipped garden edge there can be too little room to pass a
        // sprig. Keep the attachment on the nearest shoot in that case.
        const options=starts.flatMap(p=>ports.map(q=>[p,q]));
        route=options.sort(([a,b],[c,d])=>distance(a,b)-distance(c,d))[0];
      }
      const start=route[0], port=route.at(-1);
      const points=start===rootExit ? [root] : [start];
      for(let n=1;n<route.length;n++) {
        const a=points.at(-1), b=route[n], length=distance(a,b);
        if(length>80*scale) {
          const mid=mix(a,b,.48), theta=heading(a,b)+Math.PI/2;
          const bend=Math.min(length*.12,26*scale);
          for(const offset of [bend,-bend,bend*.35,-bend*.35]) {
            const arc=polar(mid,offset,theta);
            if(space.inside(arc) && space.visible(route[n-1],arc) && space.visible(arc,b)) {
              points.push(arc); break;
            }
          }
        }
        if(n<route.length-1) points.push(b);
      }
      if(Math.cos(heading(points.at(-1),port)-heading(port,port.end))<.85) points.push(port);
      points.push(port.end);
      const firstAngle=heading(points[0],points[1]);
      const departure=firstAngle+.2*Math.atan2(Math.sin(start.angle-firstAngle),Math.cos(start.angle-firstAngle));
      const curves=curvesThrough(points,departure,heading(port,port.end));
      const key='packed-'+index+'-'+bud.id;
      stems.push({key,budId:bud.id,curves,base:start===rootExit ? (2.7+Math.min(1.8,(buds.length-1)*.55))*scale : 1.9*scale,tip:scale});
      if(!i) starts.length=0;
      let along=0;
      const samples=[];
      for(const curve of curves) {
        let prev=curve[0];
        const count=Math.max(4,Math.ceil(distance(prev,curve[3])/(12*scale)));
        for(let k=1;k<=count;k++) {
          const p=cubic(curve,k/count);
          along+=distance(prev,p); segments.push([prev,p]);
          samples.push({...p,angle:heading(prev,p),along});
          prev=p;
        }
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
