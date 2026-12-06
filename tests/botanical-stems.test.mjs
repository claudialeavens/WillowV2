import test from 'node:test';
import assert from 'node:assert/strict';
import { flowerStems } from '../src/botanicalFlowerStems.js';
import { paintStem, distance } from '../src/botanicalStem.js';

test('three buds share one root and every fork joins its parent without duplicate connectors', () => {
  const main={left:500,top:100,width:736,height:736};
  const targets=[180,490,800].map((y,i)=>({
    id:'bud-'+i, box:{left:40,top:y,width:176,height:176},
    leftSprig:{x:54,y:y+118},rightSprig:{x:202,y:y+118},
  }));
  const {stems,scale}=flowerStems(main,[{index:0,targets}],{width:1500});
  assert.equal(stems.filter(s=>!s.key.includes('.')).length,1);
  assert.equal(stems.filter(s=>s.budId).length,3);
  for(const stem of stems){
    const parent=stems.find(p=>p.key===stem.key.slice(0,stem.key.lastIndexOf('.')));
    if(parent) assert.ok(distance(parent.curves.at(-1)[3],stem.curves[0][0])<.001);
    if(stem.budId){
      const target=targets.find(t=>t.id===stem.budId);
      assert.ok(distance(stem.curves.at(-1)[3],target.rightSprig)<.001);
    }
    assert.ok(stem.base>=stem.tip);
    const painted=paintStem(stem,scale);
    assert.ok(!painted.outline.includes('NaN'));
    assert.ok(painted.leaves.every(l=>Number.isFinite(l.angle)&&l.size>0));
  }
  assert.deepEqual(paintStem(stems[0],scale),paintStem(stems[0],scale));
});

test('empty gardens and tiny resized gardens produce finite artwork',()=>{
  assert.deepEqual(flowerStems({left:0,top:0,width:300,height:300},[],{width:390}).stems,[]);
  for(const size of [160,358,736]){
    const main={left:400,top:20,width:size,height:size};
    const targets=[{id:'bud',box:{left:0,top:40,width:120,height:120},
      leftSprig:{x:10,y:120},rightSprig:{x:110,y:120}}];
    const {stems,scale}=flowerStems(main,[{index:0,targets}],{width:1400});
    assert.ok(stems.length);
    assert.ok(stems.every(stem=>!paintStem(stem,scale).outline.includes('NaN')));
  }
});
