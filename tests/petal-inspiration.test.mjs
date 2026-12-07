import test from 'node:test';
import assert from 'node:assert/strict';
import { nextPetalAction, previousPetalAction, inspirePetalAction, selectMenuPetalAction, togglePetalPin, pinnedPetalIds, primaryPetalPin, makePrimaryPetalPin } from '../src/petalInspiration.js';
const items = [{id:'one',text:'Call Mum.',petal:'Feeling connected'},{id:'two',text:'Reply to emails.',petal:'Managing everyday life'},{id:'three',text:'Take a walk.',petal:'Energy & vitality'}];
test('rotates through every action before repeating',()=>{
 let previous=null;
 const sequence=Array.from({length:7},()=>{const next=nextPetalAction(items,previous);previous=next.id;return next.id;});
 assert.deepEqual(sequence,['one','two','three','one','two','three','one']);
});
test('handles hidden or deleted previous items, one item, and an empty archive',()=>{
 assert.equal(nextPetalAction(items.slice(1),'one').id,'two');
 assert.equal(nextPetalAction([items[0]],'one').id,'one');
 assert.equal(nextPetalAction([],null),null);
});
test('fallback encouragement retains the actual action without inventing details',()=>{
 assert.equal(inspirePetalAction(items[0]),'Make a little room for connection: Call Mum.');
 assert.ok(inspirePetalAction(items[1]).endsWith('Reply to emails.'));
 assert.equal(inspirePetalAction(null),'Your saved action items will appear here.');
});

test('paused rotation keeps the pinned item regardless of the previous item or elapsed days',()=>{
 const paused={paused:true,itemId:'two'};
 for(let day=0;day<30;day++) for(const previous of ['one','two','three',null]) assert.equal(selectMenuPetalAction(items,previous,paused).id,'two');
 assert.equal(selectMenuPetalAction(items,'two',{paused:false,itemId:null}).id,'three');
});
test('hidden or removed pinned items are not resurfaced',()=>{
 assert.equal(selectMenuPetalAction(items.slice(1),'one',{paused:true,itemId:'one'}).id,'two');
 assert.equal(selectMenuPetalAction([],null,{paused:true,itemId:'one'}),null);
});

test('adding a pin retains earlier pins, and removing the primary promotes a remaining pin',()=>{
 const first=togglePetalPin({paused:false,itemId:null},'one');
 assert.deepEqual(first,{paused:true,itemId:'one',pinnedIds:['one']});
 const second=togglePetalPin(first,'two');
 assert.deepEqual(second,{paused:true,itemId:'two',pinnedIds:['one','two']});
 assert.equal(selectMenuPetalAction(items,'three',second).id,'two');
 const remaining=togglePetalPin(second,'two');
 assert.deepEqual(remaining,{paused:true,itemId:'one',pinnedIds:['one']});
 assert.deepEqual(togglePetalPin(remaining,'one'),{paused:false,itemId:null,pinnedIds:[]});
});
test('primary selection changes focus without removing other pins and supports legacy records',()=>{
 const legacy={paused:true,itemId:'one'};
 assert.deepEqual(pinnedPetalIds(legacy),['one']);
 const pins=togglePetalPin(legacy,'two');
 const primary=makePrimaryPetalPin(pins,'one');
 assert.deepEqual(primary.pinnedIds,['one','two']);
 assert.equal(primaryPetalPin(primary),'one');
 assert.equal(selectMenuPetalAction(items,null,primary).id,'one');
 assert.equal(makePrimaryPetalPin(primary,'unknown'),primary);
 assert.equal(selectMenuPetalAction(items.slice(1),null,primary).id,'two');
 assert.deepEqual(togglePetalPin(primary,'two'),{paused:true,itemId:'one',pinnedIds:['one']});
});

test('previous arrow reverses next and wraps back to the last item',()=>{
 assert.equal(previousPetalAction(items,nextPetalAction(items,'one').id).id,'one');
 assert.equal(previousPetalAction(items,'one').id,'three');
 assert.equal(previousPetalAction([items[0]],'one').id,'one');
 assert.equal(previousPetalAction([],null),null);
});

test('future pins stay scheduled and activate together on their dates without duplicating pins',async()=>{
 const {setScheduledPetalPin,activateScheduledPins}=await import('../src/petalInspiration.js');
 let pins=togglePetalPin({paused:false,itemId:null},'one');
 pins=setScheduledPetalPin(pins,'two','2027-01-15','2026-12-07');
 pins=setScheduledPetalPin(pins,'three','2027-01-15','2026-12-07');
 assert.deepEqual(pinnedPetalIds(pins),['one']);
 assert.equal(activateScheduledPins(pins,'2027-01-14'),pins);
 const due=activateScheduledPins(JSON.parse(JSON.stringify(pins)),'2027-01-15');
 assert.deepEqual(pinnedPetalIds(due),['one','two','three']);
 assert.equal(primaryPetalPin(due),'three');
 assert.deepEqual(due.scheduledPins,{});
 assert.equal(activateScheduledPins(due,'2027-01-16'),due);
 assert.deepEqual(pinnedPetalIds(activateScheduledPins(pins,'2027-01-20')),['one','two','three']);
});

test('scheduling moves an existing pin to the chosen future date and supports changing or canceling it',async()=>{
 const {setScheduledPetalPin,cancelScheduledPetalPin,activateScheduledPins}=await import('../src/petalInspiration.js');
 const pinned=togglePetalPin(togglePetalPin({},'one'),'two');
 const scheduled=setScheduledPetalPin(pinned,'two','2027-01-15','2026-12-07');
 assert.deepEqual(pinnedPetalIds(scheduled),['one']);
 assert.equal(primaryPetalPin(scheduled),'one');
 const changed=setScheduledPetalPin(scheduled,'two','2027-01-20','2026-12-07');
 assert.equal(activateScheduledPins(changed,'2027-01-15'),changed);
 const canceled=cancelScheduledPetalPin(changed,'two');
 assert.equal(activateScheduledPins(canceled,'2027-01-20'),canceled);
 assert.deepEqual(canceled.scheduledPins,{});
});

test('normal pin changes preserve other schedules and pinning now cancels that item’s future date',async()=>{
 const {setScheduledPetalPin}=await import('../src/petalInspiration.js');
 let scheduled=setScheduledPetalPin({paused:true,itemId:'one'},'two','2999-01-15','2026-12-07');
 scheduled=setScheduledPetalPin(scheduled,'three','2999-01-16','2026-12-07');
 const added=togglePetalPin(scheduled,'four');
 assert.deepEqual(added.scheduledPins,scheduled.scheduledPins);
 const primary=makePrimaryPetalPin(added,'one');
 assert.deepEqual(primary.scheduledPins,scheduled.scheduledPins);
 const now=togglePetalPin(primary,'two');
 assert.deepEqual(pinnedPetalIds(now),['one','four','two']);
 assert.deepEqual(now.scheduledPins,{three:'2999-01-16'});
});

test('scheduled pins reject invalid or non-future calendar dates',async()=>{
 const {setScheduledPetalPin,validPinDate}=await import('../src/petalInspiration.js');
 const initial={paused:false,itemId:null};
 for(const date of ['2027-02-30','2027-1-15','2026-12-07','2026-12-06','invalid','']) {
  assert.equal(setScheduledPetalPin(initial,'one',date,'2026-12-07'),initial);
 }
 assert.equal(validPinDate('2028-02-29'),true);
 assert.equal(validPinDate('2027-02-29'),false);
});
