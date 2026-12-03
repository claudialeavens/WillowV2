import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutSecondaryPins } from '../src/secondaryPinLayout.js';
test('secondary pins occupy clear space around their categories without overlapping the primary flower', () => {
  const main = { left: 500, top: 20, width: 736, height: 736 };
  const obstacle = { left: 60, top: 30, width: 416, height: 416 };
  const clusters = [0,1,2,3,4,5].map(index => ({ index, width: 144, height: 144 }));
  const positions = layoutSecondaryPins(main, { width: 1740, height: 904 }, clusters, [obstacle]);
  for (const index of [0,1,2,3,4,5]) {
    const pin = positions[index];
    assert.ok(pin.left >= 0 && pin.left + 144 <= 1740);
    assert.ok(pin.top >= 0 && pin.top + 144 <= 904);
    assert.ok(pin.left >= obstacle.left + obstacle.width || pin.top >= obstacle.top + obstacle.height || pin.left + 144 <= obstacle.left || pin.top + 144 <= obstacle.top);
  }
  assert.ok(positions[1].left > main.left + main.width / 2);
  assert.ok(positions[4].left < main.left + main.width / 2);
});
test('crowded layouts put remaining pins in extra rows rather than on top of other pins',()=>{
 const main={left:0,top:0,width:358,height:358};
 const clusters=[0,1,2,3,4,5].map(index=>({index,width:144,height:144}));
 const positions=layoutSecondaryPins(main,{width:358,height:358},clusters,[]);
 assert.equal(new Set(Object.values(positions).map(p=>`${p.left},${p.top}`)).size,6);
 for(const p of Object.values(positions)) assert.ok(Math.hypot(p.left+72-179,p.top+72-179)>=358*.456+Math.hypot(144,144)/2+24);
});
test('two pins from the same category receive separate full-size spaces',()=>{
 const main={left:500,top:50,width:736,height:736};
 const clusters=[{index:1,key:'first-energy',width:416,height:416},{index:1,key:'second-energy',width:416,height:416}];
 const positions=layoutSecondaryPins(main,{width:1792,height:1200},clusters,[]);
 assert.ok(positions['first-energy']);assert.ok(positions['second-energy']);
 const a=positions['first-energy'],b=positions['second-energy'];
 assert.ok(a.left+416+12<=b.left || b.left+416+12<=a.left || a.top+416+12<=b.top || b.top+416+12<=a.top);
});
