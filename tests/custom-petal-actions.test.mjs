import test from 'node:test';
import assert from 'node:assert/strict';
import { addCustomPetalAction, customPetalActions, editPetalAction, applyPetalEdits, actionCompletionCount, changeActionCompletion, orderedPetalActions, setPetalActionOrder } from '../src/customPetalActions.js';
test('adds a custom item to its chosen petal while preserving existing items and hidden IDs',()=>{
 const before={dismissed:['archive:one'],custom:[{id:'existing',petal:'Feeling connected',text:'Call Mum'}]};
 const after=addCustomPetalAction(before,'Meaning & purpose','  Reflect on my priorities  ','custom:two');
 assert.deepEqual(after.dismissed,before.dismissed);
 assert.equal(after.custom.length,2);
 assert.deepEqual(after.custom[1],{id:'custom:two',petal:'Meaning & purpose',text:'Reflect on my priorities'});
 assert.equal(before.custom.length,1);
 assert.equal(customPetalActions(after)[1].sourceTitle,'Your custom action item');
});
test('rejects empty or oversized text and invalid petals',()=>{
 const before={dismissed:[]};
 assert.equal(addCustomPetalAction(before,'Peace of mind','   ','one'),before);
 assert.equal(addCustomPetalAction(before,'Peace of mind','a'.repeat(501),'one'),before);
 assert.equal(addCustomPetalAction(before,'unknown','Read a book','one'),before);
 assert.deepEqual(customPetalActions(before),[]);
});

test('edits archived and custom text without changing the original source or hidden state',()=>{
 const original={id:'archive:one',text:'Reply to emails.',petal:'Managing everyday life',record:{title:'Original conversation'}};
 const before={dismissed:['hidden'],custom:[{id:'custom:one',petal:'Feeling connected',text:'Call Mum'}]};
 const after=editPetalAction(before,original.id,'  Reply to important emails  ');
 const edited=applyPetalEdits([original],after)[0];
 assert.equal(edited.text,'Reply to important emails');
 assert.equal(edited.originalText,'Reply to emails.');
 assert.equal(original.text,'Reply to emails.');
 assert.equal(edited.record,original.record);
 assert.deepEqual(after.dismissed,before.dismissed);
 assert.deepEqual(after.custom,before.custom);
 assert.equal(applyPetalEdits(customPetalActions(editPetalAction(after,'custom:one','Call Mum on Sunday')),editPetalAction(after,'custom:one','Call Mum on Sunday'))[0].text,'Call Mum on Sunday');
});
test('rejects blank and oversized edits',()=>{
 const before={dismissed:[]};
 assert.equal(editPetalAction(before,'one','   '),before);
 assert.equal(editPetalAction(before,'one','a'.repeat(501)),before);
});

test('counts repeat completions and allows undoing down to zero',()=>{
 const original={dismissed:['hidden'],edits:{one:'Updated action'},custom:[{id:'custom:one',text:'Walk',petal:'Energy & vitality'}]};
 let value=original;
 assert.equal(actionCompletionCount(value,'one'),0);
 for(let count=1;count<=3;count++){value=changeActionCompletion(value,'one',1);assert.equal(actionCompletionCount(value,'one'),count);}
 assert.deepEqual(value.custom,original.custom);
 assert.deepEqual(value.edits,original.edits);
 assert.deepEqual(value.dismissed,original.dismissed);
 assert.equal(original.completions,undefined);
 for(let count=2;count>=0;count--){value=changeActionCompletion(value,'one',-1);assert.equal(actionCompletionCount(value,'one'),count);}
 assert.equal(actionCompletionCount(changeActionCompletion(value,'one',-1),'one'),0);
 assert.equal(changeActionCompletion(value,'one',0.5),value);
});
test('completion counts stay attached when the action text is edited',()=>{
 const value=editPetalAction(changeActionCompletion({dismissed:[]},'one',1),'one','Revised action');
 assert.equal(actionCompletionCount(value,'one'),1);
 assert.equal(actionCompletionCount(value,'two'),0);
});

test('saved order applies within one petal and appends newly discovered items',()=>{
 const items=[{id:'a',petal:'Feeling connected'},{id:'b',petal:'Feeling connected'},{id:'c',petal:'Feeling connected'},{id:'other',petal:'Peace of mind'}];
 const before={dismissed:['hidden'],completions:{a:2},edits:{a:'Call Mum'},custom:[]};
 const after=setPetalActionOrder(before,'Feeling connected',['c','a','b','a']);
 assert.deepEqual(orderedPetalActions(items,after,'Feeling connected').map(item=>item.id),['c','a','b']);
 assert.deepEqual(orderedPetalActions([...items,{id:'new',petal:'Feeling connected'}],after,'Feeling connected').map(item=>item.id),['c','a','b','new']);
 assert.deepEqual(orderedPetalActions(items,after,'Peace of mind').map(item=>item.id),['other']);
 assert.deepEqual(after.completions,before.completions);
 assert.deepEqual(after.edits,before.edits);
 assert.deepEqual(after.dismissed,before.dismissed);
 assert.equal(before.order,undefined);
});
test('invalid reorder data leaves existing preferences untouched',()=>{
 const before={dismissed:[]};
 assert.equal(setPetalActionOrder(before,'Unknown',['one']),before);
 assert.equal(setPetalActionOrder(before,'Feeling connected',[null]),before);
});

test('manual order is preserved until an action earns a higher completion rank',()=>{
 const petal='Feeling connected';
 const items=['a','b','c','d','e'].map(id=>({id,petal}));
 assert.deepEqual(orderedPetalActions(items,{completions:{a:1,b:4,c:4}},petal).map(item=>item.id),['b','c','a','d','e']);
 const preferences=setPetalActionOrder({completions:{a:1,b:4,c:4}},petal,['e','c','a','b','d']);
 assert.deepEqual(orderedPetalActions(items,preferences,petal).map(item=>item.id),['e','c','a','b','d']);
 const updated=changeActionCompletion(preferences,'d',5);
 assert.deepEqual(orderedPetalActions(items,updated,petal).map(item=>item.id),['d','e','c','a','b']);
 const reordered=setPetalActionOrder(preferences,petal,['b','c','a','d','e']);
 assert.deepEqual(orderedPetalActions(items,reordered,petal).map(item=>item.id),['b','c','a','d','e']);
});

test('hidden actions can be restored then hidden again without losing notes or other categories',async()=>{
 const {hidePetalAction,restoreHiddenPetalActions,hidePreviouslyHiddenPetalActions}=await import('../src/customPetalActions.js');
 const petal='Feeling connected';
 const before={dismissed:['other'],notes:{a:'Keep this note'},completions:{a:3}};
 const hidden=hidePetalAction(before,petal,'a');
 assert.deepEqual(hidden.dismissed,['other','a']);
 const restored=restoreHiddenPetalActions(hidden,petal,['a']);
 assert.deepEqual(restored.dismissed,['other']);
 assert.deepEqual(restored.restoredHiddenItems[petal],['a']);
 const again=hidePreviouslyHiddenPetalActions(restored,petal);
 assert.deepEqual(again.dismissed,['other','a']);
 assert.deepEqual(again.restoredHiddenItems[petal],[]);
 assert.deepEqual(again.notes,before.notes);
 assert.deepEqual(again.completions,before.completions);
 assert.deepEqual(before.dismissed,['other']);
 const individuallyHidden=hidePetalAction(restored,petal,'a');
 assert.deepEqual(individuallyHidden.restoredHiddenItems[petal],[]);
});

test('daily completion adds once, survives reload, and can undo only the chosen day',async()=>{
 const {setPetalCompletedOn,isPetalCompletedOn,petalCompletionDate}=await import('../src/customPetalActions.js');
 const initial={completions:{a:4},notes:{a:'Keep'},order:{'Feeling connected':['a']}};
 const day='2026-12-05',tomorrow='2026-12-06';
 const checked=setPetalCompletedOn(initial,'a',true,day);
 assert.equal(checked.completions.a,5);
 assert.equal(isPetalCompletedOn(JSON.parse(JSON.stringify(checked)),'a',day),true);
 assert.equal(setPetalCompletedOn(checked,'a',true,day),checked);
 assert.equal(isPetalCompletedOn(checked,'a',tomorrow),false);
 const nextDay=setPetalCompletedOn(checked,'a',true,tomorrow);
 assert.equal(nextDay.completions.a,6);
 const undone=setPetalCompletedOn(nextDay,'a',false,tomorrow);
 assert.equal(undone.completions.a,5);
 assert.equal(isPetalCompletedOn(undone,'a',day),true);
 assert.equal(isPetalCompletedOn(undone,'a',tomorrow),false);
 assert.equal(setPetalCompletedOn(undone,'a',false,tomorrow),undone);
 assert.deepEqual(undone.notes,initial.notes);assert.deepEqual(undone.order,initial.order);
 assert.equal(petalCompletionDate(new Date(2026,11,5,23,59)),'2026-12-05');
});

test('pinned actions lead the list while saved order is retained within both groups',()=>{
 const petal='Feeling connected';
 const items=['a','b','c','d'].map(id=>({id,petal}));
 const preferences=setPetalActionOrder({completions:{a:20,c:5}},petal,['d','b','a','c'],['a','b']);
 assert.deepEqual(orderedPetalActions(items,preferences,petal,['a','b']).map(item=>item.id),['b','a','d','c']);
 const saved=setPetalActionOrder(preferences,petal,['a','b','c','d'],['a','b']);
 const reloaded=JSON.parse(JSON.stringify(saved));
 assert.deepEqual(orderedPetalActions(items,reloaded,petal,['a','b']).map(item=>item.id),['a','b','c','d']);
 assert.deepEqual(orderedPetalActions(items,reloaded,petal,[]).map(item=>item.id),['a','c','b','d']);
 assert.deepEqual(orderedPetalActions(items,reloaded,petal,['d']).map(item=>item.id),['d','a','c','b']);
});

test('permanently deleted actions cannot return through restore or archive review, but notes are retained',async()=>{
 const {deletePetalAction,restoreHiddenPetalActions}=await import('../src/customPetalActions.js');
 const petal='Feeling connected',items=[{id:'a',petal,text:'Call'},{id:'b',petal,text:'Walk'}];
 const before={dismissed:['a'],restoredHiddenItems:{[petal]:['a']},notes:{a:'My note'},completions:{a:3}};
 const deleted=deletePetalAction(before,petal,'a');
 assert.deepEqual(deleted.deleted,['a']);assert.deepEqual(deleted.dismissed,[]);assert.deepEqual(deleted.restoredHiddenItems[petal],[]);
 const restored=restoreHiddenPetalActions(deleted,petal,['a']);
 assert.deepEqual(applyPetalEdits(items,restored).map(item=>item.id),['b']);
 assert.deepEqual(applyPetalEdits(items,JSON.parse(JSON.stringify(deleted))).map(item=>item.id),['b']);
 assert.equal(applyPetalEdits(items,deleted,true).length,2);
 assert.deepEqual(deleted.notes,before.notes);assert.deepEqual(deleted.completions,before.completions);
 assert.equal(before.deleted,undefined);
});

test('completion increases promote, decreases demote, and manual order survives reloads between changes',async()=>{
 const {synchronizePetalActionOrders}=await import('../src/customPetalActions.js');
 const petal='Feeling connected',items=['a','b','c','d'].map(id=>({id,petal}));
 let prefs=synchronizePetalActionOrders({completions:{a:3,b:2},dismissed:[]},items);
 const ids=()=>orderedPetalActions(items,prefs,petal).map(item=>item.id);
 assert.deepEqual(ids(),['a','b','c','d']);
 prefs=setPetalActionOrder(prefs,petal,['a','b','d','c']);
 assert.deepEqual(ids(),['a','b','d','c']);
 prefs=JSON.parse(JSON.stringify(prefs));assert.deepEqual(ids(),['a','b','d','c']);
 prefs=changeActionCompletion(prefs,'c',3);
 prefs=synchronizePetalActionOrders(prefs,items);
 assert.deepEqual(ids(),['a','c','b','d']);
 assert.equal(synchronizePetalActionOrders(prefs,items),prefs);
 prefs=changeActionCompletion(prefs,'c',-2);
 prefs=synchronizePetalActionOrders(prefs,items);
 assert.deepEqual(ids(),['a','b','c','d']);
 prefs=changeActionCompletion(prefs,'c',-1);
 prefs=synchronizePetalActionOrders(prefs,items);
 assert.deepEqual(ids(),['a','b','c','d']);
 prefs=setPetalActionOrder(prefs,petal,['d','a','c','b']);
 assert.deepEqual(ids(),['d','a','c','b']);
 prefs=changeActionCompletion(prefs,'b',2);
 prefs=synchronizePetalActionOrders(prefs,items);
 assert.deepEqual(ids(),['b','d','a','c']);
 prefs=changeActionCompletion(prefs,'b',-3);
 prefs=synchronizePetalActionOrders(prefs,items);
 assert.deepEqual(ids(),['d','a','b','c']);
 prefs=synchronizePetalActionOrders(prefs,items,['c']);
 assert.deepEqual(orderedPetalActions(items,prefs,petal,['c']).map(item=>item.id),['c','d','a','b']);
 prefs=synchronizePetalActionOrders(prefs,items,[]);
 assert.deepEqual(ids(),['d','a','b','c']);
});

 test('saves an independent action title and full content together', () => {
  const text = 'A full description. '.repeat(40);
  const saved = editPetalAction({ dismissed: [] }, 'one', text, '  Meaningful conversations  ');
  const [item] = applyPetalEdits([{ id: 'one', text: 'Original', petal: 'Feeling connected' }], saved);
  assert.equal(item.title, 'Meaningful conversations');
  assert.equal(item.text, text.trim());
  const revised = editPetalAction(saved, 'one', 'Updated content');
  assert.equal(applyPetalEdits([item], revised)[0].title, 'Meaningful conversations');
 });
