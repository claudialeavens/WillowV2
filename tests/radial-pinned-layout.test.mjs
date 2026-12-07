import { PRIMARY_PIN_SCALE, DEFAULT_PIN_TOOLBAR } from '../src/pinnedFlowerMetrics.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { radialPinnedLayout, directPetalVine } from '../src/radialPinnedLayout.js';
import { flowerEnvelope, rectangle, translatePolygon } from '../src/flowerPackingGeometry.js';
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

test('reserved expansion space still uses the available horizontal garden',()=>{
 const items=[0,0,0,1,1,4].map((category,i)=>({id:String(i),petal:PETAL_NAMES[category]}));
 const layout=radialPinnedLayout(items,1800,0,920,736,'2');
 const narrow=radialPinnedLayout(items,1024,0,920,736,'2');
 assert.ok(layout.height<narrow.height);
 const centers=Object.values(layout.pins).map(p=>p.left+p.size/2);
 assert.ok(new Set(centers.map(x=>Math.round(x/40))).size>2);
 assert.equal(layout.main.size,736);
 assert.equal(layout.width,1800);
});

test('packing keeps the actual open silhouette and controls within the page',()=>{
 for(const width of [320,390,1000,1280,1620,2200]) for(const items of fixtures) {
  const diameter=Math.min(736,width),layout=radialPinnedLayout(items,width,0,900,diameter,items[2].id);
  for(const pin of Object.values(layout.pins)) {
   const x=pin.left+pin.size/2,y=pin.top+pin.size/2,half=pin.size*PRIMARY_PIN_SCALE/2;
   const toolbar=pin.controlsSide==='left' ? rectangle(-half,-half,-half+Math.min(half*2,DEFAULT_PIN_TOOLBAR.width),-half+Math.min(half*2,DEFAULT_PIN_TOOLBAR.height)) : rectangle(half-Math.min(half*2,DEFAULT_PIN_TOOLBAR.width),-half,half,-half+Math.min(half*2,DEFAULT_PIN_TOOLBAR.height));
   for(const point of [...flowerEnvelope(pin.size*PRIMARY_PIN_SCALE),...toolbar]) {
    assert.ok(x+point.x>=-1e-6 && x+point.x<=width+1e-6);
    assert.ok(y+point.y>=-1e-6 && y+point.y<=layout.height+1e-6);
   }
  }
 }
});

test('an unchanged packed garden retains its positions',()=>{
 const items=fixtures[1];
 const first=radialPinnedLayout(items,1800,0,920,736,items[0].id);
 const second=radialPinnedLayout(items,1800,0,920,736,items[0].id,first);
 assert.deepEqual(second.pins,first.pins);
});


test('every pin keeps its exact centre through all primary-pin switches',()=>{
 for(const width of [320,390,1024,1620,2200]) for(const items of fixtures) {
  const size=Math.min(736,width);
  const initial=radialPinnedLayout(items,width,0,900,size,items[0].id);
  for(const item of items) {
   const selected=radialPinnedLayout(items,width,0,900,size,item.id,initial);
   assert.deepEqual(selected.pins,initial.pins);
   assert.equal(selected.height,initial.height);
   const fresh=radialPinnedLayout(items,width,0,900,size,item.id);
   assert.deepEqual(fresh.pins,initial.pins);
  }
 }
});

// Independent separating-axis checks validate every possible open/quiet state.
const polygonsOverlap=(a,b)=>{
 for(const polygon of [a,b]) for(let i=0;i<polygon.length;i++) {
  const p=polygon[i],q=polygon[(i+1)%polygon.length],axis={x:p.y-q.y,y:q.x-p.x};
  const project=points=>points.map(v=>v.x*axis.x+v.y*axis.y);
  const av=project(a),bv=project(b);
  if(Math.max(...av)<Math.min(...bv)-1e-6 || Math.max(...bv)<Math.min(...av)-1e-6) return false;
 }
 return true;
};
test('every pin can open without overlapping the main flower, neighbours or controls',()=>{
 for(const width of [320,390,1024,1620,2200]) for(const items of fixtures) {
  const size=Math.min(736,width),layout=radialPinnedLayout(items,width,0,900,size,items[0].id);
  const main=translatePolygon(flowerEnvelope(size,false),layout.main.left+size/2,layout.main.top+size/2);
  const pins=Object.values(layout.pins);
  for(const pin of pins) {
   const x=pin.left+pin.size/2,y=pin.top+pin.size/2,half=pin.size*PRIMARY_PIN_SCALE/2;
   const opened=translatePolygon(flowerEnvelope(pin.size*PRIMARY_PIN_SCALE),x,y);
   const controls=pin.controlsSide==='left' ? rectangle(-half,-half,-half+Math.min(half*2,DEFAULT_PIN_TOOLBAR.width),-half+Math.min(half*2,DEFAULT_PIN_TOOLBAR.height)) : rectangle(half-Math.min(half*2,DEFAULT_PIN_TOOLBAR.width),-half,half,-half+Math.min(half*2,DEFAULT_PIN_TOOLBAR.height));
   const toolbar=translatePolygon(controls,x,y);
   assert.equal(polygonsOverlap(opened,main),false);
   assert.equal(polygonsOverlap(toolbar,main),false);
   for(const other of pins.filter(other=>other!==pin)) {
    const quiet=translatePolygon(flowerEnvelope(other.size*.63*1.06),other.left+other.size/2,other.top+other.size/2);
    assert.equal(polygonsOverlap(opened,quiet),false);
    assert.equal(polygonsOverlap(toolbar,quiet),false);
   }
  }
 }
});

test('upper side pockets keep a roomy garden above the bottom petal tip',()=>{
 const items=[0,0,0,1,1,4].map((category,i)=>({id:String(i),petal:PETAL_NAMES[category]}));
 const width=2200;
 const header={rise:200,left:width/2-240,right:width/2+240};
 const layout=radialPinnedLayout(items,width,0,900,736,true,null,header);
 assert.ok(layout.height<=layout.main.top+layout.main.size*.956+8+1e-6);
 assert.ok(Object.values(layout.pins).some(pin=>pin.top<layout.main.top));
 const again=radialPinnedLayout(items,width,0,900,736,'another-primary',layout,header);
 assert.deepEqual(again.pins,layout.pins);
});

test('compact placement does not defer to a taller angularly ordered arrangement',()=>{
 const items=[0,0,0,1,1,4,4,3].map((category,i)=>({id:String(i),petal:PETAL_NAMES[category]}));
 const width=2200,header={rise:200,left:width/2-240,right:width/2+240};
 const layout=radialPinnedLayout(items,width,0,900,736,true,null,header);
 assert.ok(layout.height<=layout.main.top+layout.main.size*.956+8+1e-6);
});
