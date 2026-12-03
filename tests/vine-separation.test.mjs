import test from 'node:test';
import assert from 'node:assert/strict';
import { vinesTouch } from '../src/vineSeparation.js';
test('detects crossing curves, shared stems and near touches',()=>{
 const a='M0,0 C30,0 70,100 100,100';
 assert.ok(vinesTouch(a,'M0,100 C30,100 70,0 100,0'));
 assert.ok(vinesTouch(a,a));
 assert.ok(vinesTouch(a,'M0,2 C30,2 70,102 100,102'));
 assert.ok(!vinesTouch(a,'M0,150 C30,150 70,250 100,250'));
});
