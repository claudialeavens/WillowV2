import { PRIMARY_PIN_SCALE, DEFAULT_PIN_TOOLBAR } from './pinnedFlowerMetrics.js';

// Collision silhouettes follow the rendered Bézier petals, including foliage.
// Convex envelopes retain a small safety margin without reserving empty circles.
const turn=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
export function convexHull(points) {
  const sorted=[...points].sort((a,b)=>a.x-b.x || a.y-b.y);
  const half=list=>{
    const result=[];
    for(const point of list) {
      while(result.length>1 && turn(result.at(-2),result.at(-1),point)<=0) result.pop();
      result.push(point);
    }
    return result.slice(0,-1);
  };
  return [...half(sorted),...half(sorted.reverse())];
}
const cubic=(a,b,c,d,t)=>{
  const u=1-t;
  return {x:u**3*a.x+3*u*u*t*b.x+3*u*t*t*c.x+t**3*d.x,
    y:u**3*a.y+3*u*u*t*b.y+3*u*t*t*c.y+t**3*d.y};
};
const origin={x:0,y:0}, tip={x:0,y:-228};
const petal=[];
for(let i=0;i<=24;i++) {
  petal.push(cubic(origin,{x:-86,y:-18},{x:-116,y:-133},tip,i/24));
  petal.push(cubic(tip,{x:116,y:-133},{x:86,y:-18},origin,i/24));
}
const petals=Array.from({length:6},(_,i)=>{
  const angle=i*Math.PI/3,c=Math.cos(angle),s=Math.sin(angle);
  return petal.map(p=>({x:p.x*c-p.y*s,y:p.x*s+p.y*c}));
}).flat();
const flower=convexHull(petals);
const foliage=convexHull([...petals,...[-1,1].flatMap(side=>[
  {x:side*218,y:20},{x:side*162,y:60},{x:side*210,y:85},
])]);
export const flowerEnvelope=(size,withFoliage=true)=>(withFoliage?foliage:flower).map(p=>({x:p.x*size/500,y:p.y*size/500}));
export const rectangle=(left,top,right,bottom)=>[{x:left,y:top},{x:right,y:top},{x:right,y:bottom},{x:left,y:bottom}];
export const polygonBounds=polygon=>({left:Math.min(...polygon.map(p=>p.x)),right:Math.max(...polygon.map(p=>p.x)),top:Math.min(...polygon.map(p=>p.y)),bottom:Math.max(...polygon.map(p=>p.y))});
export const translatePolygon=(polygon,x,y)=>polygon.map(p=>({x:p.x+x,y:p.y+y}));

// A configuration obstacle describes all displacements where two envelopes
// overlap. Test a centre against this precomputed polygon during the search.
export function configurationObstacle(a,b,gap=0) {
  let polygon=convexHull(a.flatMap(p=>b.map(q=>({x:p.x-q.x,y:p.y-q.y}))));
  if(gap) {
    const padding=Array.from({length:12},(_,i)=>({x:Math.cos(i*Math.PI/6)*gap/Math.cos(Math.PI/12),y:Math.sin(i*Math.PI/6)*gap/Math.cos(Math.PI/12)}));
    polygon=convexHull(polygon.flatMap(p=>padding.map(q=>({x:p.x+q.x,y:p.y+q.y}))));
  }
  const bounds=polygonBounds(polygon);
  return {polygon,bounds};
}
export function insideObstacle(x,y,{polygon,bounds}) {
  if(x<bounds.left || x>bounds.right || y<bounds.top || y>bounds.bottom) return false;
  for(let i=0;i<polygon.length;i++) {
    const a=polygon[i],b=polygon[(i+1)%polygon.length];
    if((b.x-a.x)*(y-a.y)-(b.y-a.y)*(x-a.x)<-1e-7) return false;
  }
  return true;
}

export function pinPackingGeometry(main,width,header={}) {
  const scale=main.size/736,slot=280*scale,gap=18*scale,inset=8*scale;
  const half=slot*PRIMARY_PIN_SCALE/2;
  const open=flowerEnvelope(slot*PRIMARY_PIN_SCALE),quiet=flowerEnvelope(slot*.63*1.06);
  const toolbarWidth=header.toolbarWidth ?? Math.min(half*2,DEFAULT_PIN_TOOLBAR.width);
  const toolbarHeight=header.toolbarHeight ?? Math.min(half*2,DEFAULT_PIN_TOOLBAR.height);
  const controlShapes=[rectangle(half-toolbarWidth,-half,half,-half+toolbarHeight),
    rectangle(-half,-half,-half+toolbarWidth,-half+toolbarHeight)];
  const bounds={...polygonBounds(open),top:-half};
  const openQuiet=configurationObstacle(open,quiet,gap);
  const toolbarQuiet=controlShapes.map(controls=>configurationObstacle(controls,quiet,gap));
  const mainShape=flowerEnvelope(main.size,false);
  const center={x:main.left+main.size/2,y:main.top+main.size/2};
  const mainOpen=configurationObstacle(mainShape,open,gap);
  const mainControls=controlShapes.map(controls=>configurationObstacle(mainShape,controls,gap));
  const obstacles=header.obstacles ?? (Number.isFinite(header.left) && Number.isFinite(header.right)
    ? [{left:header.left,right:header.right,top:-(header.rise || 0)-half*2,bottom:inset}] : []);
  const headerOpen=obstacles.map(box=>configurationObstacle(rectangle(box.left,box.top,box.right,box.bottom),open,inset));
  const headerControls=controlShapes.map(controls=>obstacles.map(box=>configurationObstacle(rectangle(box.left,box.top,box.right,box.bottom),controls,inset)));
  function toolbarOptions(x,y) {
    return controlShapes.flatMap((controls,i)=>{
      const box=polygonBounds(controls);
      if(x+box.left<inset-1e-7 || x+box.right>width-inset+1e-7 || y+box.top<inset-(header.rise || 0)-1e-7) return [];
      if(insideObstacle(x-center.x,y-center.y,mainControls[i]) || headerControls[i].some(obstacle=>insideObstacle(x,y,obstacle))) return [];
      return [i];
    });
  }
  return {scale,slot,gap,inset,half,open,quiet,controls:controlShapes[0],controlShapes,bounds,center,toolbarOptions,
    bottom:main.top+main.size*.956,
    valid(x,y) {
      if(x+bounds.left<inset-1e-7 || x+bounds.right>width-inset+1e-7 || y+bounds.top<inset-(header.rise || 0)-1e-7) return false;
      if(insideObstacle(x-center.x,y-center.y,mainOpen) || headerOpen.some(obstacle=>insideObstacle(x,y,obstacle))) return false;
      return toolbarOptions(x,y).length>0;
    },
    freeControls(p,neighbours) {
      return (p.toolbars ?? toolbarOptions(p.x,p.y)).filter(i=>neighbours.every(other=>!insideObstacle(other.x-p.x,other.y-p.y,toolbarQuiet[i])));
    },
    toolbarClears(p,other,index) {
      return !insideObstacle(other.x-p.x,other.y-p.y,toolbarQuiet[index]);
    },
    collide(a,b) {
      const x=a.x-b.x,y=a.y-b.y;
      return insideObstacle(x,y,openQuiet) || insideObstacle(-x,-y,openQuiet);
    },
  };
}
