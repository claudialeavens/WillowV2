const turn=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const pointDistanceSquared=(p,a,b)=>{
  const dx=b.x-a.x,dy=b.y-a.y;
  const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy || 1)));
  return (p.x-a.x-t*dx)**2+(p.y-a.y-t*dy)**2;
};
export function segmentDistanceSquared(a,b,c,d) {
  if(turn(a,b,c)*turn(a,b,d)<0 && turn(c,d,a)*turn(c,d,b)<0) return 0;
  return Math.min(pointDistanceSquared(a,c,d),pointDistanceSquared(b,c,d),pointDistanceSquared(c,a,b),pointDistanceSquared(d,a,b));
}
const middle=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});

// Existing stems form exclusion corridors, rather than a crossing penalty.
// A spatial index keeps visibility checks local to the candidate segment.
export function vineClearance(segments,scale) {
  const gap=3*scale,cell=64*scale,buckets=new Map();
  const radius=segment=>(segment.radius ?? 2*scale)+.6*scale;
  const cells=(a,b,padding,visit)=>{
    for(let x=Math.floor((Math.min(a.x,b.x)-padding)/cell);x<=Math.floor((Math.max(a.x,b.x)+padding)/cell);x++)
      for(let y=Math.floor((Math.min(a.y,b.y)-padding)/cell);y<=Math.floor((Math.max(a.y,b.y)+padding)/cell);y++) visit(`${x}:${y}`);
  };
  segments.forEach((segment,i)=>cells(...segment,radius(segment),key=>{
    if(!buckets.has(key)) buckets.set(key,[]);
    buckets.get(key).push(i);
  }));
  const visible=(a,b)=>{
    const found=new Set();let clear=true;
    cells(a,b,gap,key=>{
      if(!clear) return;
      for(const i of buckets.get(key) ?? []) {
        if(found.has(i)) continue;found.add(i);
        if(segmentDistanceSquared(a,b,...segments[i])<radius(segments[i])**2) {clear=false;break;}
      }
    });
    return clear;
  };
  function curveClear(curve,depth=0) {
    if(!segments.length) return true;
    const [a,b,c,d]=curve;
    const error=Math.max(pointDistanceSquared(b,a,d),pointDistanceSquared(c,a,d));
    if(error<(.2*scale)**2 || depth===12) return visible(a,d);
    const ab=middle(a,b),bc=middle(b,c),cd=middle(c,d),abc=middle(ab,bc),bcd=middle(bc,cd),mid=middle(abc,bcd);
    return curveClear([a,ab,abc,mid],depth+1) && curveClear([mid,bcd,cd,d],depth+1);
  }
  const radiusAt=(p,requested)=>{
    let allowed=requested;
    const found=new Set();
    cells(p,p,requested+4*scale,key=>{
      for(const i of buckets.get(key) ?? []) {
        if(found.has(i)) continue;found.add(i);
        const [a,b]=segments[i];
        allowed=Math.min(allowed,Math.sqrt(pointDistanceSquared(p,a,b))-(segments[i].radius ?? 2*scale)-.2*scale);
      }
    });
    return Math.max(.25*scale,allowed);
  };
  const waypoints=[];
  let along=Infinity;
  for(const [i,[a,b]] of segments.entries()) {
    for(const p of [
      ...(!i || Math.hypot(a.x-segments[i-1][1].x,a.y-segments[i-1][1].y)>.01 ? [a] : []),
      ...(i===segments.length-1 || Math.hypot(b.x-segments[i+1][0].x,b.y-segments[i+1][0].y)>.01 ? [b] : []),
    ]) for(const radius of [gap+scale,gap+12*scale]) for(let angle=0;angle<Math.PI*2;angle+=Math.PI/4) {
      waypoints.push({x:p.x+Math.cos(angle)*radius,y:p.y+Math.sin(angle)*radius});
    }
    along+=Math.hypot(b.x-a.x,b.y-a.y);
    if(along<42*scale) continue;
    along=0;
    const angle=Math.atan2(b.y-a.y,b.x-a.x);
    for(const radius of [gap+scale,gap+12*scale]) for(const direction of [angle+Math.PI/2,angle-Math.PI/2]) {
      waypoints.push({x:a.x+Math.cos(direction)*radius,y:a.y+Math.sin(direction)*radius});
    }
  }
  return {visible,curveClear,waypoints,radiusAt};
}
