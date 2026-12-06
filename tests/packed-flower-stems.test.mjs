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
   const pin=layout.pins[item.id], size=pin.size*(item.id==='2'?1.56:.63);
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
