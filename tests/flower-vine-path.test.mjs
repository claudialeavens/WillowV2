import test from 'node:test';
import assert from 'node:assert/strict';
import { flowerVinePath } from '../src/flowerVinePath.js';
const main={left:500,top:100,width:736,height:736};
test('a vine leaves its actual petal tip and arcs outside the flower to a pin on the opposite side',()=>{
 const vine=flowerVinePath(main,0,{left:40,top:160,width:416,height:416});
 const start=vine.path.match(/^M([^,]+),([^ ]+)/);
 assert.ok(Math.abs(Number(start[1])-868)<.001);
 assert.ok(Math.abs(Number(start[2])-132.384)<.001);
 assert.match(vine.path,/ A365\.28,365\.28 /);
 assert.ok(Math.hypot(vine.x-868,vine.y-468)>736*.456);
 assert.ok(!vine.path.includes('NaN'));
});
test('all six categories connect from their own tips',()=>{
 const starts=Array.from({length:6},(_,i)=>flowerVinePath(main,i,{left:20,top:20,width:144,height:144}).path.split(' L')[0]);
 assert.equal(new Set(starts).size,6);
});
test('pinned vines arch above the conversation panel',()=>{
 const panel={left:500,top:100,width:704,height:800};
 const vine=flowerVinePath({left:1250,top:120,width:400,height:400},4,{left:20,top:160,width:300,height:300},panel);
 assert.match(vine.path,/ C/);
 assert.ok(!vine.path.includes('NaN'));
});
test('the outer arc stops before entering a nearby enlarged pin',()=>{
 const target={left:350,top:350,width:416,height:416};
 const vine=flowerVinePath(main,0,target);
 const distance=Math.hypot(vine.exit.x-(target.left+208),vine.exit.y-(target.top+208));
 assert.ok(distance>=220);
});
