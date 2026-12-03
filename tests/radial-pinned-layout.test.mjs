import test from 'node:test';
import assert from 'node:assert/strict';
import { radialPinnedLayout, directPetalVine } from '../src/radialPinnedLayout.js';
import { PETAL_NAMES } from '../src/petalRecommendations.js';
const fixtures=[1,2,3,4].map(count=>PETAL_NAMES.flatMap((petal,index)=>Array.from({length:count},(_,n)=>({id:`${index}:${n}`,petal}))));
const sample=path=>{
 const parts=path.split(' C');let start=parts[0].slice(1).split(',').map(Number);const points=[];
 for(const part of parts.slice(1)){
  const [a,b,c,d,x,y]=part.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi).map(Number);
  for(let n=0;n<=32;n++){const t=n/32,u=1-t;points.push({x:u*u*u*start[0]+3*u*u*t*a+3*u*t*t*c+t*t*t*x,y:u*u*u*start[1]+3*u*u*t*b+3*u*t*t*d+t*t*t*y});}
  start=[x,y];
 }return points;
};
const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const intersects=(a,b,c,d)=>cross(a,b,c)*cross(a,b,d)<-1e-8&&cross(c,d,a)*cross(c,d,b)<-1e-8;
test('every pin stays nearest its own petal and reserves space to open, regardless of primary status',()=>{
 for(const items of fixtures){const layout=radialPinnedLayout(items,1792);const main=layout.main;const cx=main.left+main.size/2,cy=main.top+main.size/2;
  const tips=PETAL_NAMES.map((_,i)=>({x:cx+Math.cos((i*60-90)*Math.PI/180)*main.size*.456,y:cy+Math.sin((i*60-90)*Math.PI/180)*main.size*.456}));
  for(const slot of Object.values(layout.pins)){
   const x=slot.left+slot.size/2,y=slot.top+slot.size/2;
   const distances=tips.map(tip=>Math.hypot(x-tip.x,y-tip.y));
   assert.equal(distances.indexOf(Math.min(...distances)),slot.category);
   assert.ok(Math.hypot(x-cx,y-cy)>=(main.size+slot.size)*.456+10);
  }
  const slots=Object.values(layout.pins);for(let i=0;i<slots.length;i++)for(let j=i+1;j<slots.length;j++)assert.ok(Math.hypot(slots[i].left-slots[j].left,slots[i].top-slots[j].top)>slots[i].size*.456*1.42+10);
 }
});
test('direct vine fans never cross, including many pins within the same category',()=>{
 for(const items of fixtures){const layout=radialPinnedLayout(items,1792);const main={...layout.main,width:layout.main.size,height:layout.main.size};
  const vines=Object.values(layout.pins).map((slot,i)=>sample(directPetalVine(main,slot.category,{...slot,width:slot.size,height:slot.size,reservedSize:slot.size}).path));
  for(let i=0;i<vines.length;i++)for(let j=i+1;j<vines.length;j++)for(let a=1;a<vines[i].length;a++)for(let b=1;b<vines[j].length;b++)assert.ok(!intersects(vines[i][a-1],vines[i][a],vines[j][b-1],vines[j][b]),`Crossing vines ${i},${j}`);
 }
});
test('a petal’s own pins are closer to it than pins belonging to other categories',()=>{
 const items=PETAL_NAMES.flatMap((petal,index)=>Array.from({length:index===1?3:1},(_,n)=>({id:`${index}:${n}`,petal})));
 const layout=radialPinnedLayout(items,1792),main=layout.main,cx=main.left+main.size/2,cy=main.top+main.size/2;
 for(let category=0;category<6;category++){
  const x=cx+Math.cos((category*60-90)*Math.PI/180)*main.size*.456,y=cy+Math.sin((category*60-90)*Math.PI/180)*main.size*.456;
  const slots=Object.values(layout.pins),distance=p=>Math.hypot(p.left+p.size/2-x,p.top+p.size/2-y);
  assert.ok(Math.max(...slots.filter(p=>p.category===category).map(distance))<Math.min(...slots.filter(p=>p.category!==category).map(distance)));
 }
});
