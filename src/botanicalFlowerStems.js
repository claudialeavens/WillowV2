import { flowerVinePath } from './flowerVinePath.js';
import { curvesThrough, distance, polar as radial } from './botanicalStem.js';

const middle = box => ({ x:box.left+box.width/2, y:box.top+box.height/2 });
const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
const angleOf = index => (index*60-90)*Math.PI/180;
const leftPetals = [0,5,4];

const smooth = t => t*t*(3-2*t);
const lerp = (a,b,t) => a+(b-a)*t;

// Map the free space between the wheel and a column of blooms. All shoots
// on a side share this map, including the extra room beside a smaller bloom.
// At a given height increasing t always moves outward, preserving branch order.
function growthStrip(main, lane, side) {
  const center = middle(main), size = main.width;
  const gateX = center.x+side*size*.456*Math.sqrt(3)/2;
  const anchors = lane.map(b=>b.end).sort((a,b)=>a.y-b.y);
  const narrowest = Math.min(...anchors.map(p=>(p.x-gateX)*side));
  return (t,y) => {
    let i = anchors.findIndex(p=>p.y>=y);
    if (i < 0) i = anchors.length-1;
    const b = anchors[i], a = anchors[Math.max(0,i-1)];
    const blend = smooth(clamp((y-a.y)/(b.y-a.y || 1),0,1));
    const room = (lerp(a.x,b.x,blend)-gateX)*side;
    const sway = .067*narrowest*Math.sin((y-center.y)/(size*.34)+side)*Math.sin(t*Math.PI);
    return { x:gateX+side*(narrowest*t+(room-narrowest)*smooth(t)+sway), y };
  };
}

// Interpolate the growth field with tangent-matched cubics. The short spans
// also follow a changing margin gracefully when one of the buds opens.
function traceGrowth(position,begin,end) {
  const count = Math.max(3,Math.ceil(distance(position(begin),position(end))/65));
  const step = (end-begin)/count;
  const tangent = t => {
    const delta = .0001;
    const a = Math.max(0,t-delta), b = Math.min(1,t+delta);
    const p = position(a), q = position(b);
    return {x:(q.x-p.x)/(b-a),y:(q.y-p.y)/(b-a)};
  };
  return Array.from({length:count},(_,i)=>{
    const t = begin+step*i, u = begin+step*(i+1);
    const p = position(t), q = position(u), v = tangent(t), w = tangent(u);
    return [p,{x:p.x+v.x*step/3,y:p.y+v.y*step/3},{x:q.x-w.x*step/3,y:q.y-w.y*step/3},q];
  });
}

function sideTree(main,index,buds,strip,scale) {
  const size = main.width, angle = angleOf(index), side = buds[0].side;
  const root = radial(middle(main),size*.456,angle);
  const axial = index===0 || index===3;
  const rootY = root.y + (axial ? clamp((buds[0].end.y-root.y)*.20,-size*.07,size*.07) : 0);
  // Aim the leader toward the nearest bud. More distant buds branch away
  // progressively, without making the earliest shoot double back on itself.
  const aim = group => {
    const low = group[0].end.y, high = group.at(-1).end.y;
    return lerp(clamp(rootY,low,high),(low+high)/2,.20);
  };
  const leader = aim(buds);
  const span = Math.abs(strip(1,leader).x-strip(0,rootY).x);
  const lift = axial ? clamp((leader-rootY)*.36,-size*.12,size*.12) :
    Math.sin(angle)*Math.min(span*.23,size*.12);
  const baseY = t => {
    const u = 1-t;
    return u*u*u*rootY+3*u*u*t*(rootY+lift)+3*u*t*t*(leader+span*.075)+t*t*t*leader;
  };

  const stems = [];
  function grow(group,start,profile,width,key) {
    const single = group.length===1;
    const end = single ? 1 : start+(1-start)*.37;
    const position = t => strip(t,profile(t));
    const curves = traceGrowth(position,start,end);
    if (!start && axial) {
      const gate = curves[0][0], next = curves[0][1];
      curves.unshift([root,{x:root.x+side*size*.13,y:root.y+Math.sin(angle)*size*.082},
        radial(gate,-size*.14,Math.atan2(next.y-gate.y,next.x-gate.x)),gate]);
    }
    const neck = single ? scale*1.05 : width*.88;
    stems.push({key,curves,base:width,tip:neck,budId:single ? group[0].id : undefined});
    if (single) return;

    const split = Math.ceil(group.length/2);
    for (const [i,children] of [group.slice(0,split),group.slice(split)].entries()) {
      const rise = aim(children)-aim(group);
      // The displacement starts at zero at the fork and reaches its full
      // height at the sprig. Siblings occupy disjoint, ordered portions of the strip.
      const childY = t => {
        const progress = clamp((t-end)/(1-end),0,1);
        return profile(t)+rise*(smooth(progress)+.24*progress*(1-progress)**2);
      };
      grow(children,end,childY,neck*Math.sqrt(children.length/group.length),key+'.'+i);
    }
  }
  grow(buds,0,baseY,(2.7+Math.min(1.8,(buds.length-1)*.55))*scale,'petal-'+index);
  return stems;
}

// Stacked flowers retain the established route around the wheel. Converting
// it to control points lets the same taper and foliage follow that route.
function stackedStem(main,index,bud,scale) {
  const route=flowerVinePath(main,index,{...bud.box,edge:bud.end});
  const parts=route.path.split(' C');
  let start=parts.shift().slice(1).split(',').map(Number);
  const curves=parts.map(part=>{
    const values=part.trim().split(/[ ,]+/).map(Number);
    const curve=[{x:start[0],y:start[1]}, {x:values[0],y:values[1]},
      {x:values[2],y:values[3]}, {x:values[4],y:values[5]}];
    start=values.slice(4);
    return curve;
  });
  return {key:'stack-'+index,curves,base:2.5*scale,tip:scale,budId:bud.id};
}

function panelStem(main,index,box,scale) {
  const center = middle(main), angle = angleOf(index), r = main.width*.456;
  const root = radial(center,r,angle);
  const above = box.top+box.height <= main.top;
  const below = box.top >= main.top+main.height;
  const side = middle(box).x < center.x ? -1 : 1;
  const end = above || below
    ? {x:clamp(root.x,box.left+20,box.left+box.width-20),y:above ? box.top+box.height : box.top}
    : {x:side<0 ? box.left+box.width : box.left,y:clamp(root.y,box.top+24,box.top+box.height-24)};
  const heading = Math.atan2(end.y-center.y,end.x-center.x);
  const turn = Math.atan2(Math.sin(heading-angle),Math.cos(heading-angle));
  const points = [root];
  const steps = Math.ceil(Math.abs(turn)/.75);
  for(let i=1;i<=steps;i++) points.push(radial(center,r+12*scale,angle+turn*i/steps));
  points.push(end);
  return {key:'panel-'+index, curves:curvesThrough(points,angle,above ? -Math.PI/2 : below ? Math.PI/2 : side<0 ? Math.PI : 0),base:2.5*scale,tip:scale,budId:'panel'};
}

export function flowerStems(main, groups, bounds) {
  const scale = clamp(main.width/736,.55,1.15);
  const center = middle(main);
  const buds = groups.flatMap(({index,targets}) => targets.filter(t=>!t.panel).map(target => {
    const bloom = middle(target.box);
    const stacked = bloom.y > main.top+main.height && Math.abs(bloom.x-center.x) < (main.width+target.box.width)*.45;
    const side = stacked && Math.abs(bloom.x-center.x)<1 ? (leftPetals.includes(index) ? -1 : 1) : Math.sign(bloom.x-center.x) || 1;
    return {...target,index,side,stacked,end:stacked ? (side<0 ? target.leftSprig : target.rightSprig) : (side<0 ? target.rightSprig : target.leftSprig)};
  }));

  const stems = [];
  for (const {index, targets} of groups) {
    const panel = targets.find(t=>t.panel);
    if (panel) stems.push(panelStem(main,index,panel.box,scale));
    const group = buds.filter(b=>b.index===index).sort((a,b)=>a.end.y-b.end.y);
    for (const bud of group.filter(b=>b.stacked)) {
      stems.push(stackedStem(main,index,bud,scale));
    }
    const lateral = group.filter(b=>!b.stacked);
    if (!lateral.length) continue;
    const side = lateral[0].side;
    const lane = buds.filter(b=>!b.stacked && b.side===side);
    stems.push(...sideTree(main,index,lateral,growthStrip(main,lane,side),scale));
  }
  return {scale,stems};
}
