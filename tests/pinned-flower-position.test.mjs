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
