import test from 'node:test';
import assert from 'node:assert/strict';
import { flowerEnvelope, configurationObstacle, insideObstacle, rectangle, pinPackingGeometry } from '../src/flowerPackingGeometry.js';
import { radialPinnedLayout } from '../src/radialPinnedLayout.js';
import { PETAL_NAMES } from '../src/petalRecommendations.js';

const inside=(p,polygon)=>polygon.every((a,i)=>{
 const b=polygon[(i+1)%polygon.length];
 return (b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x)>=-1.5;
});
test('the collision envelope contains the rendered petal curves with a sampling tolerance',()=>{
 const hull=flowerEnvelope(500,false);
 for(let petal=0;petal<6;petal++) for(let n=0;n<=100;n++) {
  const t=n/100,u=1-t,angle=petal*Math.PI/3;
  // First cubic from the SVG, relative to its centre.
  const x=-3*u*u*t*86-3*u*t*t*116,y=-3*u*u*t*18-3*u*t*t*133-t*t*t*228;
  for(const side of [-1,1]) assert.ok(inside({x:side*x*Math.cos(angle)-y*Math.sin(angle),y:side*x*Math.sin(angle)+y*Math.cos(angle)},hull));
 }
});
test('configuration obstacles preserve actual polygon separation and clearance',()=>{
 const obstacle=configurationObstacle(rectangle(-1,-1,1,1),rectangle(-2,-3,2,3));
 assert.equal(insideObstacle(2.9,3.9,obstacle),true);
 assert.equal(insideObstacle(3.1,0,obstacle),false);
 assert.equal(insideObstacle(0,4.1,obstacle),false);
 const padded=configurationObstacle(rectangle(-1,-1,1,1),rectangle(-2,-3,2,3),2);
 assert.equal(insideObstacle(4.9,0,padded),true);
 assert.equal(insideObstacle(5.2,0,padded),false);
});
const header=width=>({rise:220,toolbarWidth:124,toolbarHeight:62,obstacles:[
 {left:width/2-390,right:width/2+390,top:-190,bottom:-140},
 {left:width/2-320,right:width/2+320,top:-120,bottom:-85},
 {left:width/2-240,right:width/2+240,top:-70,bottom:-15},
]});
const items=count=>[0,0,0,1,1,4,4,3].slice(0,count).map((category,i)=>({id:String(i),petal:PETAL_NAMES[category]}));
test('whole-garden search fits six pins in upper pockets at an ordinary desktop width',()=>{
 const width=1800,layout=radialPinnedLayout(items(6),width,0,820,736,true,null,header(width));
 assert.ok(layout.height<=layout.main.top+736*.956+8+1e-6);
 assert.ok(Object.values(layout.pins).some(pin=>pin.controlsSide==='left'));
 const legacy={...layout,packingVersion:1,pins:Object.fromEntries(Object.entries(layout.pins).map(([id,pin])=>[id,{...pin,top:pin.top+600}]))};
 const repacked=radialPinnedLayout(items(6),width,0,820,736,true,legacy,header(width));
 assert.ok(repacked.height<=layout.main.top+736*.956+8+1e-6);
});
test('lower flowers have no unoccupied usable upper pocket when the screen is crowded',()=>{
 const width=1552,h=header(width),layout=radialPinnedLayout(items(8),width,0,820,736,true,null,h);
 const g=pinPackingGeometry(layout.main,width,h);
 const pins=Object.values(layout.pins).map(pin=>({x:pin.left+pin.size/2,y:pin.top+pin.size/2}));
 for(const target of pins.filter(p=>p.y+g.bounds.bottom>g.bottom+1)) {
  const others=pins.filter(p=>p!==target);
  for(let y=g.inset-h.rise-g.bounds.top;y+g.bounds.bottom+g.inset<=g.bottom;y+=18) for(let x=g.inset-g.bounds.left;x+g.bounds.right<=width-g.inset;x+=18) {
   const p={x,y};
   if(!g.valid(x,y) || others.some(q=>g.collide(p,q)) || !g.freeControls(p,others).length) continue;
   assert.ok(others.some(q=>!g.freeControls(q,[p,...others.filter(r=>r!==q)]).length),'An upper pocket was available for a lower flower');
  }
 }
});
