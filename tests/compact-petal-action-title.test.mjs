import test from 'node:test';
import assert from 'node:assert/strict';
import {compactPetalActionTitle,validFlowerTitle} from '../src/compactPetalActionTitle.js';

test('miniature titles describe familiar goals without ellipses',()=>{
 const examples=[
 ['Weaving everyday conversations into relaxed hangouts','Meaningful chats'],
 ['Acupuncture for mom & dad','Family acupuncture'],
 ['Family holiday - reflect on discussion questions','Family questions'],
 ['Friends - book club next month','Book club'],
 ['Need to map out how Willow works','Map Willow'],
 ['envisioning where each path might lead in a few years','Future paths']
 ];
 for(const [text,title] of examples) {
  assert.equal(compactPetalActionTitle(text),title);
  assert.ok(validFlowerTitle(title));
 }
 assert.equal(compactPetalActionTitle('Take a walk'),'Take a walk');
 assert.equal(compactPetalActionTitle('A'.repeat(100)),'Explore this action');
});

test('title response validation accepts complete brief titles and rejects cut-off responses',()=>{
 assert.ok(validFlowerTitle('Chats with Maya'));
 for(const value of ['Family...','Family…','',null,'one two three four','A'.repeat(25),'Line\nbreak']) assert.equal(validFlowerTitle(value),false);
});
