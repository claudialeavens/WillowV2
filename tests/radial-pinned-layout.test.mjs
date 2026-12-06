import test from 'node:test';
import assert from 'node:assert/strict';
import { radialPinnedLayout, directPetalVine } from '../src/radialPinnedLayout.js';
import { PETAL_NAMES } from '../src/petalRecommendations.js';
const fixtures=[1,2,3,4].map(count=>PETAL_NAMES.flatMap((petal,index)=>Array.from({length:count},(_,n)=>({id:`${index}:${n}`,petal}))));
fixtures.push(PETAL_NAMES.flatMap((petal,index)=>Array.from({length:index===1?3:1},(_,n)=>({id:`${index}:${n}`,petal}))));
const sample=path=>{const parts=path.split(' C');let start=parts[0].slice(1).split(',').map(Number);const points=[];for(const part of parts.slice(1)){const [a,b,c,d,x,y]=part.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi).map(Number);for(let n=0;n<=32;n++){const t=n/32,u=1-t;points.push({x:u*u*u*start[0]+3*u*u*t*a+3*u*t*t*c+t*t*t*x,y:u*u*u*start[1]+3*u*u*t*b+3*u*t*t*d+t*t*t*y});}start=[x,y];}return points;};
const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const intersects=(a,b,c,d)=>cross(a,b,c)*cross(a,b,d)<-1e-8&&cross(c,d,a)*cross(c,d,b)<-1e-8;
test('the central column stays clear and the complete main flower fits the available height',()=>{
 for(const width of [358,1024,1792])for(const height of [400,620,1000])for(const items of fixtures){
  const layout=radialPinnedLayout(items,width,width<900?960:0,height),main=layout.main;
  assert.ok(main.top+main.size<=height+1);
  assert.ok(layout.height<=height+1);
  for(const slot of Object.values(layout.pins)) assert.ok(slot.left+slot.size<main.left || slot.left>main.left+main.size);
 }
});
test('side lanes follow category order and pins retain separate places to open',()=>{
 for(const items of fixtures){const layout=radialPinnedLayout(items,1792);const main=layout.main;
  for(const side of [[0,5,4],[1,2,3]]){
   const slots=Object.values(layout.pins).filter(slot=>side.includes(slot.category)).sort((a,b)=>a.top-b.top);
   for(let i=1;i<slots.length;i++){
    assert.ok(side.indexOf(slots[i].category)>=side.indexOf(slots[i-1].category));
    assert.ok(slots[i].top-slots[i-1].top>slots[i].size*.456*1.42);
   }
  }
  assert.ok(Math.min(...Object.values(layout.pins).filter(slot=>slot.category===0).map(slot=>slot.top))<=main.top);
 }
});
test('ordered side-lane vines never cross, including many pins within one category',()=>{
 for(const items of fixtures){const layout=radialPinnedLayout(items,1792);const main={...layout.main,width:layout.main.size,height:layout.main.size};
  const slots=Object.values(layout.pins);
  const vines=slots.map(slot=>{const group=slots.filter(other=>other.category===slot.category).sort((a,b)=>a.top-b.top);return sample(directPetalVine(main,slot.category,{...slot,width:slot.size,height:slot.size,reservedSize:slot.size,vineOrder:group.indexOf(slot),vineCount:group.length}).path)});
  for(let i=0;i<vines.length;i++)for(let j=i+1;j<vines.length;j++)for(const a of vines[i])for(const b of vines[j])assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>2,"Vines must remain separated");
  const starts=vines.map(vine=>vine[0]);
  for(let i=0;i<starts.length;i++)for(let j=i+1;j<starts.length;j++)assert.ok(Math.hypot(starts[i].x-starts[j].x,starts[i].y-starts[j].y)>3,"Vines must have separate attachment points");
  for(let i=0;i<vines.length;i++)for(let j=i+1;j<vines.length;j++)for(let a=1;a<vines[i].length;a++)for(let b=1;b<vines[j].length;b++)assert.ok(!intersects(vines[i][a-1],vines[i][a],vines[j][b-1],vines[j][b]),`Crossing vines ${i},${j}`);
 }
});

test('overview keeps the shared main-flower size regardless of pin count',()=>{
 for(const width of [358,1024,1792])for(const items of fixtures){
  const diameter=Math.min(736,width);
  const layout=radialPinnedLayout(items,width,960,400,diameter);
  assert.equal(layout.main.size,diameter);
  assert.ok(layout.main.left>=0);
  assert.ok(layout.main.left+diameter<=layout.width);
  for(const slot of Object.values(layout.pins)) assert.ok(slot.left+slot.size<layout.main.left || slot.left>layout.main.left+diameter);
 }
});

test('overview uses quiet-bloom space to fit pins in the visible side lanes',()=>{
 const items=Array.from({length:3},(_,i)=>({id:String(i),petal:PETAL_NAMES[0]}));
 const layout=radialPinnedLayout(items,1800,0,920,736,'2');
 const slots=items.map(item=>layout.pins[item.id]);
 const envelopes=slots.map((slot,i)=>{
  const height=slot.size*(items[i].id==='2'?1.56:.63);
  return {top:slot.top+slot.size/2-height/2,bottom:slot.top+slot.size/2+height/2};
 });
 assert.ok(envelopes.every(box=>box.top>=0&&box.bottom<=920));
 for(let i=0;i<slots.length;i++)for(let j=0;j<i;j++){
 const a=slots[i],b=slots[j];
 const radius=280*.51*((items[i].id==='2'?1.56:.63)+(items[j].id==='2'?1.56:.63));
 assert.ok(Math.hypot(a.left-b.left,a.top-b.top)>radius+21);
 }
 assert.equal(layout.main.size,736);
});
