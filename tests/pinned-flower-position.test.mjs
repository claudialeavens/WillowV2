import test from 'node:test';
import assert from 'node:assert/strict';
import { pinnedFlowerPosition } from '../src/pinnedFlowerPosition.js';
test('a promoted pin keeps its centre when space is clear', () => {
 assert.deepEqual(pinnedFlowerPosition({x:500,y:500},416,{width:1800,height:1000}),{left:292,top:292,width:416});
});
test('an enlarged pin shifts nearby rather than covering another pinned flower', () => {
 const result=pinnedFlowerPosition({x:500,y:500},416,{width:1800,height:1000},[{left:572,top:428,width:144,height:144}]);
 assert.ok(result.left+result.width<=572);
 assert.ok(Math.hypot(result.left+208-500,result.top+208-500)<200);
});
test('edge pins stay within the stage', () => {
 const result=pinnedFlowerPosition({x:60,y:60},358,{width:358,height:1400});
 assert.equal(result.left,0); assert.equal(result.top,0);
});
test('a promoted flower keeps a 24px gap from the main flower while staying nearby',()=>{
 const main={left:500,top:0,width:736,height:736};
 const center={x:545,y:200};
 const result=pinnedFlowerPosition(center,416,{width:1792,height:904},[],main);
 const distance=Math.hypot(result.left+208-868,result.top+208-368);
 assert.ok(distance>=(736+416)*.456+24);
 assert.ok(Math.hypot(result.left+208-center.x,result.top+208-center.y)<300);
});
test('on a narrow screen the pin uses another row instead of overlapping the main flower',()=>{
 const main={left:0,top:0,width:358,height:358};
 const result=pinnedFlowerPosition({x:179,y:200},358,{width:358,height:358},[],main);
 assert.ok(result.top>=382);
});
test('reserved same-category pin spaces keep the selected and former primary centres unchanged',()=>{
 const main={left:500,top:0,width:736,height:736};
 const bounds={width:1792,height:1200};
 const top={x:1516,y:192},bottom={x:1516,y:700};
 for(const [selected,other] of [[top,bottom],[bottom,top]]){
  const result=pinnedFlowerPosition(selected,416,bounds,[{left:other.x-72,top:other.y-72,width:144,height:144}],main);
  assert.equal(result.left+208,selected.x);
  assert.equal(result.top+208,selected.y);
 }
});
