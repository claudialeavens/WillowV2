import test from 'node:test';
import assert from 'node:assert/strict';
import { deleteHabitGoal, habitGoals, saveHabitGoal, toggleGoalDay, setHabitGoalOrder } from '../src/habitGoals.js';
const original = { title: 'Movement', intention: 'Feel good', days: ['2026-11-2'], note: 'More energy' };
test('existing habit and check-ins remain the first goal', () => {
  assert.deepEqual(habitGoals(original), [{ id: 'primary', title: 'Movement', days: ['2026-11-2'] }]);
});
test('new goals start empty and check-ins stay independent', () => {
  const added = saveHabitGoal(original, { id: 'walk', title: ' Walking ' });
  const checked = toggleGoalDay(added, 'walk', '2026-11-3');
  assert.deepEqual(checked.days, original.days);
  assert.deepEqual(checked.goals[0], { id: 'walk', title: 'Walking', days: ['2026-11-3'] });
  assert.deepEqual(toggleGoalDay(checked, 'walk', '2026-11-3').goals[0].days, []);
  assert.equal(original.goals, undefined);
});
test('renaming either goal preserves its check-ins', () => {
  const added = saveHabitGoal(original, { id: 'walk', title: 'Walk' });
  const checked = toggleGoalDay(added, 'walk', '2026-11-3');
  const renamed = saveHabitGoal(checked, { id: 'walk', title: 'Evening walk' });
  assert.deepEqual(renamed.goals[0].days, ['2026-11-3']);
  assert.deepEqual(saveHabitGoal(renamed, { id: 'primary', title: 'Exercise' }).days, original.days);
  assert.equal(saveHabitGoal(renamed, { id: 'walk', title: '  ' }), renamed);
});

test('account menu descriptions use at most three words', async () => {
  const { shortGoalTitle } = await import('../src/habitGoals.js');
  assert.equal(shortGoalTitle('  Daily   morning walk outside '), 'Daily morning walk');
  assert.equal(shortGoalTitle('Meditation'), 'Meditation');
});

test('deleting an additional goal preserves other names, check-ins, and notes', () => {
  const added = saveHabitGoal(original, { id: 'walk', title: 'Walk' });
  const removed = deleteHabitGoal(added, 'walk');
  assert.deepEqual(habitGoals(removed), habitGoals(original));
  assert.equal(removed.note, original.note);
  assert.equal(added.goals.length, 1);
});
test('deleting the primary goal stays deleted after saving and reloading', () => {
  const added = toggleGoalDay(saveHabitGoal(original, { id: 'walk', title: 'Walk' }), 'walk', '2026-11-3');
  const removed = JSON.parse(JSON.stringify(deleteHabitGoal(added, 'primary')));
  assert.deepEqual(habitGoals(removed), added.goals);
  assert.deepEqual(removed.days, []);
  assert.equal(removed.intention, original.intention);
  assert.deepEqual(habitGoals(deleteHabitGoal(removed, 'walk')), []);
  assert.equal(habitGoals(saveHabitGoal(deleteHabitGoal(removed, 'walk'), { id: 'new', title: 'Read' })).length, 1);
});

test('manual habit order survives check-ins, editing and newly added goals',()=>{
 const habit={...original,goals:[{id:'a',title:'Read',days:[]},{id:'b',title:'Rest',days:[]}]};
 const ordered=setHabitGoalOrder(habit,['b','primary','a']);
 assert.deepEqual(habitGoals(ordered).map(goal=>goal.id),['b','primary','a']);
 const checked=toggleGoalDay(ordered,'a','2026-12-05');
 const edited=saveHabitGoal(checked,{id:'a',title:'Read more'});
 const added=saveHabitGoal(edited,{id:'new',title:'Walk'});
 assert.deepEqual(habitGoals(added).map(goal=>goal.id),['b','primary','a','new']);
 assert.deepEqual(habitGoals(added).find(goal=>goal.id==='a').days,['2026-12-05']);
 assert.equal(habit.goalOrder,undefined);
});

test('daily check-in puts checked goals first while preserving saved order within each group',()=>{
 const day='2026-12-06';
 let habit={...original,days:[],goals:[
  {id:'a',title:'Read',days:[day]},
  {id:'b',title:'Rest',days:[]},
  {id:'c',title:'Walk',days:[day]}
 ],goalOrder:['b','c','primary','a']};
 const ids=date=>habitGoals(habit,date).map(goal=>goal.id);
 assert.deepEqual(ids(day),['c','a','b','primary']);
 habit=toggleGoalDay(habit,'b',day);
 assert.deepEqual(ids(day),['b','c','a','primary']);
 habit=toggleGoalDay(habit,'c',day);
 assert.deepEqual(ids(day),['b','a','c','primary']);
 assert.deepEqual(ids('2026-12-07'),['b','c','primary','a']);
 assert.deepEqual(ids(),['b','c','primary','a']);
});
