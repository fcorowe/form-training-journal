import test from 'node:test';
import assert from 'node:assert/strict';
import {nextPlanned,plan,programmeOf,savedSlots} from '../programme.js';
import {activeName,changeSetCount,emptyBook,newSession,previous,sessionPlan,switchProgramme,validate} from '../journal.js';
import {decryptBook,encryptBook} from '../backup.js';

test('36 Strength sessions alternate continuously and retain their exercise choices after editing',()=>{
  for(let slot=0;slot<36;slot++){
    const day=plan(slot,'strength'),s=newSession(slot,'strength');
    assert.equal(day.title[0],slot%2?'B':'A');
    assert.equal(day.lifts.length,5);
    assert.equal(activeName(s,0),slot%2?'Weighted pull-up':'Incline barbell press');
    assert.equal(activeName(s,1),slot%2?'Dumbbell Bulgarian split squat':'Standing barbell overhead press');
    const name=activeName(s,1);
    changeSetCount(s,1,1);
    assert.equal(activeName(s,1),name);
    assert.equal(sessionPlan(s).total,day.total+1);
    assert.equal(plan(slot).lifts.length,4);
  }
});

test('legacy data stays intact and the two programmes count the same slot independently',()=>{
  const old=newSession(0);
  delete old.programme;
  old.ended=Date.now();old.sets[0].push({name:'Incline barbell press',weight:65,reps:5});
  const original={version:3,active:null,restSeconds:150,history:[old]};
  const b=validate(structuredClone(original));
  assert.deepEqual(b.history,original.history);
  assert.equal(programmeOf(b.history[0]),'physique');
  assert.equal(nextPlanned(b),1);
  switchProgramme(b,'strength');
  assert.equal(nextPlanned(b),0);
  assert.deepEqual(previous(b,'Incline barbell press').rows,old.sets[0]);
  assert.equal(previous(b,'Incline dumbbell press'),null);
  const strength=newSession(0,'strength');
  strength.sets[0].push({name:'Incline barbell press',weight:70,reps:4});
  strength.ended=Date.now()+1;b.history.push(strength);
  switchProgramme(b,'physique');
  assert.equal(savedSlots(b).size,1);
  assert.equal(previous(b,'Incline barbell press').rows[0].weight,70);
  assert.equal(previous(b,'Incline barbell press').programme,'strength');
});

test('round-trip both unfinished workouts, edited sets, drafts and timer through an encrypted backup',async()=>{
  const b=emptyBook(),first=b.active=newSession(0);
  first.drafts[0].weight='45';first.deadline=Date.now()+125000;first.lastMove=0;
  first.sets[0].push({name:'Incline barbell press',weight:50,reps:6});
  switchProgramme(b,'strength');const second=b.active=newSession(1,'strength');
  changeSetCount(second,1,1);second.drafts[1].reps='8';
  assert.equal(previous(b,'Incline barbell press').rows[0].weight,50);
  const file=await encryptBook(b,'test backup passphrase');
  const recovered=await decryptBook(file,'test backup passphrase');
  assert.deepEqual(recovered,b);
  switchProgramme(recovered,'physique');
  assert.deepEqual(recovered.active,first);
  assert.deepEqual(recovered.parked.strength,second);
  validate(recovered);
});

test('Thor repeats all three recorded five-movement sessions across twelve weeks',()=>{
  for(let slot=0;slot<36;slot++){
    const s=newSession(slot,'thor'),day=plan(slot,'thor');
    assert.equal(day.lifts.length,5);
    assert.equal(activeName(s,0),['Incline dumbbell press','Angled machine calf raise','Seated dumbbell shoulder press'][slot%3]);
    assert.equal(activeName(s,4),['Standing lateral raise','Cable shrug','Incline dumbbell lateral raise'][slot%3]);
    assert.equal(day.total,[4,8].includes(day.week)?6:[17,18,14][slot%3]);
    changeSetCount(s,2,1);
    day.lifts.forEach((lift,i)=>{
      assert.deepEqual(sessionPlan(s).lifts[i].targets.slice(0,lift.targets.length),lift.targets);
      assert.equal(sessionPlan(s).lifts[i].method,lift.method);
    });
  }
});

test('rest-pause uses a short rest within the exercise and a normal rest between exercises',async()=>{
  const {restAfterSet}=await import('../journal.js');
  const s=newSession(0,'thor');s.selected=3;
  for(let i=0;i<4;i++){
    s.sets[3].push({name:activeName(s,3),weight:6,reps:i===0?14:5});
    assert.equal(restAfterSet(s,3,150),i===3?150:15);
  }
});

test('v4 journal and backup keep both old sessions, then all three survive arbitrary switches',async()=>{
  const p=newSession(0),a=newSession(5,'strength'),t=newSession(0,'thor');
  p.drafts[1].weight='45';a.drafts[0].reps='6';t.drafts[0].weight='24';
  changeSetCount(p,2,1);changeSetCount(a,1,1);
  const row={name:'Incline dumbbell press',weight:20,reps:8,loggedAt:Date.now()};
  p.choices[0]=1;p.sets[0].push(row);p.lastMove=0;p.deadline=Date.now()+120000;p.restSeconds=120;
  const legacy={version:4,programme:'strength',restSeconds:150,history:[],active:a,parked:p};
  const pass='upgrade-test-passphrase';
  const b=await decryptBook(await encryptBook(legacy,pass),pass);
  assert.deepEqual(b.active,a);assert.deepEqual(b.parked.physique,p);
  switchProgramme(b,'thor');assert.equal(b.active,null);b.active=t;
  assert.deepEqual(previous(b,'Incline dumbbell press').rows,[row]);
  assert.equal(previous(b,'Incline barbell press'),null);
  t.sets[0].push({...row,weight:22,loggedAt:row.loggedAt+1});
  const expected={physique:p,strength:a,thor:t};
  for(const target of ['physique','strength','physique','thor','strength','thor']){
    switchProgramme(b,target);
    assert.deepEqual(b.active,expected[target]);
    if(target!=='thor')assert.equal(previous(b,'Incline dumbbell press').rows[0].weight,22);
    assert.deepEqual(Object.keys(b.parked).sort(),Object.keys(expected).filter(k=>k!==target).sort());
    validate(b);
  }
  assert.deepEqual(await decryptBook(await encryptBook(b,pass),pass),b);
  t.ended=Date.now();b.history.push(t);b.active=null;
  assert.equal(nextPlanned(b),1);switchProgramme(b,'strength');assert.equal(nextPlanned(b),0);
  assert.equal(previous(b,'Incline dumbbell press').programme,'thor');
});
