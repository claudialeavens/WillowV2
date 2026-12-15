import test from 'node:test';
import assert from 'node:assert/strict';
import { packedFlowerStems } from '../src/packedFlowerStems.js';
import { flowerEnvelope, translatePolygon, polygonBounds, insideObstacle } from '../src/flowerPackingGeometry.js';
import { segmentDistanceSquared } from '../src/vineClearance.js';

const point=([a,b,c,d],t)=>{const u=1-t;return {x:u**3*a.x+3*u*u*t*b.x+3*u*t*t*c.x+t**3*d.x,y:u**3*a.y+3*u*u*t*b.y+3*u*t*t*c.y+t**3*d.y};};

test('stacked flowers retain every connection without crossing other flowers or stems',()=>{
 for(const phone of [true,false]) {
  const main=phone?{left:26.85,top:35.01,width:304.3,height:304.3}:{left:183.2,top:63.36,width:625.6,height:625.6};
  const width=phone?358:992,size=phone?304.3:326.4,first=phone?404.85:784.8,stride=phone?378:404;
  const groups=Array.from({length:6},(_,index)=>{
   const left=phone?26.85:index%2?585.8:79.8,top=first+(phone?index:Math.floor(index/2))*stride;
   return {index,targets:[{id:String(index),box:{left,top,width:size,height:size},
    controls:{left:phone?285.234:left+size-53.166,top:top-26.85,width:72.766,height:38.375},
    leftSprig:{x:left+size*.08,y:top+size*.67},rightSprig:{x:left+size*.92,y:top+size*.67}}]};
  });
  const stems=packedFlowerStems(main,groups,{width,height:phone?2626:1948,strict:true,gutter:13},Math.max(.55,main.width/736));
  assert.deepEqual(stems.map(s=>s.budId).sort(),['0','1','2','3','4','5']);
  const silhouettes=groups.map(g=>{const b=g.targets[0].box,polygon=translatePolygon(flowerEnvelope(b.width),b.left+b.width/2,b.top+b.height/2);return {polygon,bounds:polygonBounds(polygon)};});
  const lines=stems.map(stem=>stem.curves.flatMap(curve=>Array.from({length:31},(_,i)=>point(curve,i/30))));
  for(const [i,line] of lines.entries()) {
   for(const p of line) for(const [j,shape] of silhouettes.entries()) if(String(j)!==stems[i].budId)assert.equal(insideObstacle(p.x,p.y,shape),false,'A vine entered another flower');
   for(let j=0;j<i;j++)for(let a=1;a<line.length;a++)for(let b=1;b<lines[j].length;b++) {
    const p=line[a-1],q=line[a],r=lines[j][b-1],s=lines[j][b];
    if(Math.max(p.x,q.x)+1<Math.min(r.x,s.x)||Math.max(r.x,s.x)+1<Math.min(p.x,q.x)||Math.max(p.y,q.y)+1<Math.min(r.y,s.y)||Math.max(r.y,s.y)+1<Math.min(p.y,q.y))continue;
    assert.ok(segmentDistanceSquared(p,q,r,s)>.01,'Separate vines crossed or touched');
   }
  }
 }
});
