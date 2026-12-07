import { PRIMARY_PIN_SCALE } from '../src/pinnedFlowerMetrics.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { radialPinnedLayout } from '../src/radialPinnedLayout.js';
import { packedFlowerStems } from '../src/packedFlowerStems.js';
import { PETAL_NAMES } from '../src/petalRecommendations.js';

test('packed vines reach every pin and share stems within a petal',()=>{
 for(const width of [390,1620]) {
  const diameter=Math.min(width,736);
  const items=[0,0,0,1,1,4].map((category,i)=>({id:String(i),petal:PETAL_NAMES[category]}));
  const layout=radialPinnedLayout(items,width,0,920,diameter,'2');
  const groups=PETAL_NAMES.map((petal,index)=>({index,targets:items.filter(item=>item.petal===petal).map(item=>{
   const pin=layout.pins[item.id], size=pin.size*(item.id==='2'?PRIMARY_PIN_SCALE:.63);
   const x=pin.left+pin.size/2,y=pin.top+pin.size/2;
   return {id:item.id,box:{left:x-size/2,top:y-size/2,width:size,height:size},
    leftSprig:{x:x-size*.42,y:y+size*.17},rightSprig:{x:x+size*.42,y:y+size*.17}};
  })}));
  const main={...layout.main,width:diameter,height:diameter};
  const stems=packedFlowerStems(main,groups,layout,diameter/736);
  assert.deepEqual(stems.map(s=>s.budId).sort(),items.map(i=>i.id).sort());
  for(const stem of stems) {
   assert.ok(stem.curves.length);
   assert.ok(stem.curves.flat().every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
   assert.ok(stem.base>stem.tip);
   const group=groups.find(g=>g.targets.some(t=>t.id===stem.budId));
   const target=group.targets.find(t=>t.id===stem.budId);
   const end=stem.curves.at(-1)[3],b=target.box;
   assert.ok(end.x>=b.left&&end.x<=b.left+b.width&&end.y>=b.top&&end.y<=b.top+b.height);
  }
  const siblings=stems.filter(s=>['0','1','2'].includes(s.budId));
  const root=siblings[0].curves[0][0];
  assert.equal(siblings.filter(s=>Math.hypot(s.curves[0][0].x-root.x,s.curves[0][0].y-root.y)<1).length,1);
 }
});

test('vines route around the tab control, including a blocked outward root direction',()=>{
 const main={left:500,top:200,width:736,height:736};
 const targets=[{id:'left',box:{left:180,top:75,width:170,height:170}},
   {id:'right',box:{left:1420,top:95,width:170,height:170}}].map(target=>{
  const b=target.box;return {...target,leftSprig:{x:b.left+b.width*.08,y:b.top+b.width*.67},rightSprig:{x:b.left+b.width*.92,y:b.top+b.width*.67}};
 });
 for(const top of [100,150]) {
  const button={left:620,top,width:500,height:70};
  const stems=packedFlowerStems(main,[{index:0,targets}],{width:1800,height:1100,rise:50,exclusions:[button]},1);
  assert.deepEqual(stems.map(stem=>stem.budId).sort(),['left','right']);
  for(const stem of stems) for(const [a,b,c,d] of stem.curves) for(let n=0;n<=100;n++) {
   const t=n/100,u=1-t,x=u**3*a.x+3*u*u*t*b.x+3*u*t*t*c.x+t**3*d.x,
     y=u**3*a.y+3*u*u*t*b.y+3*u*t*t*c.y+t**3*d.y;
   assert.ok(x<button.left || x>button.left+button.width || y<button.top || y>button.top+button.height,'A vine passed under the tabs');
  }
 }
});

test('energy and joy stems never cross when an energy pin opens below the joy petal',async()=>{
 const {segmentDistanceSquared}=await import('../src/vineClearance.js');
 const main={left:500,top:200,width:736,height:736};
 const target=(id,x,y,size)=>({id,box:{left:x-size/2,top:y-size/2,width:size,height:size},
  leftSprig:{x:x-size*.42,y:y+size*.17},rightSprig:{x:x+size*.42,y:y+size*.17}});
 for(const primary of ['upper-energy','lower-energy']) {
  const groups=[{index:1,targets:[target('upper-energy',1580,480,primary==='upper-energy'?280*PRIMARY_PIN_SCALE:176),
   target('lower-energy',1280,1080,primary==='lower-energy'?280*PRIMARY_PIN_SCALE:176)]},
   {index:2,targets:[target('joy',1580,1000,176)]}];
  const stems=packedFlowerStems(main,groups,{width:1800,height:1500},1);
  assert.deepEqual(stems.map(stem=>stem.budId).sort(),['joy','lower-energy','upper-energy']);
  const sample=stem=>stem.curves.flatMap(([a,b,c,d])=>Array.from({length:81},(_,i)=>{
   const t=i/80,u=1-t;return {x:u**3*a.x+3*u*u*t*b.x+3*u*t*t*c.x+t**3*d.x,
    y:u**3*a.y+3*u*u*t*b.y+3*u*t*t*c.y+t**3*d.y};
  }));
  const joy=sample(stems.find(stem=>stem.budId==='joy'));
  for(const stem of stems.filter(stem=>stem.budId!=='joy')) {
   const energy=sample(stem);
   for(let i=1;i<energy.length;i++) for(let j=1;j<joy.length;j++)
    assert.ok(segmentDistanceSquared(energy[i-1],energy[i],joy[j-1],joy[j])>1,'Energy and joy vines crossed or touched');
  }
 }
});
