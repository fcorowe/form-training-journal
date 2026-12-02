import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogue} from '../programme.js';
import {activeName,addExercise,changeSetCount,chooseVariation,emptyBook,newSession,nextSet,previous,sessionPlan,setRemoved,validate} from '../journal.js';

test('old journal entries retain their sets, selected variation, draft and rest deadline',()=>{
  const session=newSession(0);
  session.choices[0]=2;
  session.sets[0].push({name:'Incline machine press',weight:55,reps:6});
  session.lastMove=0;
  session.deadline=Date.now()+120000;
  session.drafts[0].weight='50';
  const saved={...structuredClone(session),id:crypto.randomUUID(),ended:Date.now()};
  const original={version:2,history:[saved],active:session,restSeconds:120};
  const migrated=validate(structuredClone(original));
  assert.deepEqual(migrated.history,original.history);
  assert.deepEqual(migrated.active,original.active);
  assert.equal(activeName(migrated.active,0),'Incline machine press');
});

test('removing planned work keeps logged sets, draft and exercise position recoverable',()=>{
  const book=emptyBook(),session=book.active=newSession(0);
  const row={name:'Incline barbell press',weight:60,reps:6};
  session.sets[0].push(row);
  session.drafts[0].weight='55';
  changeSetCount(session,0,-1);
  changeSetCount(session,0,-1);
  assert.throws(()=>changeSetCount(session,0,-1));
  setRemoved(session,0,true);
  assert.equal(nextSet(session).move,1);
  setRemoved(session,0,false);
  changeSetCount(session,0,1);
  assert.deepEqual(nextSet(session),{move:0,index:1});
  assert.equal(session.drafts[0].weight,'55');
  assert.deepEqual(session.sets[0],[row]);
  validate(book);
});

test('extra exercises and swaps keep history independent of position',()=>{
  const book=emptyBook(),s=book.active=newSession(1);
  addExercise(s,0,1);
  s.drafts[4].weight='25';
  chooseVariation(s,4,3);
  chooseVariation(s,4,1);
  assert.equal(s.drafts[4].weight,'25');
  const row={name:'Incline dumbbell press',weight:25,reps:8};
  s.sets[4].push(row);
  setRemoved(s,4,true);
  addExercise(s,0,1);
  assert.equal(s.sets.length,5);
  addExercise(s,0,0,'Standing calf raise');
  validate(book);
  s.ended=Date.now();book.history.push(s);book.active=null;
  assert.deepEqual(previous(book,'Incline dumbbell press').rows,[row]);
  assert.equal(previous(book,'Incline barbell press'),null);
  assert.equal(newSession(1).sets.length,4);
  for(const lift of catalogue)assert.equal(new Set(lift.options).size,7);
});
