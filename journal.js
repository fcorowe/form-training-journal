import {catalogue,plan,validSlot} from './programme.js';
export const emptyBook = () => ({version:3, restSeconds:150, active:null, history:[]});
const perHand=new Set(['Incline kettlebell press','Kettlebell curl','Single-arm kettlebell lateral raise','Double kettlebell front squat','Double kettlebell Romanian deadlift','Kettlebell shrug','Double kettlebell overhead press','Single-arm kettlebell row']);
export const units = name => name==='Dumbbell overhead triceps extension'?'kg':/dumbbell|standing lateral raise/i.test(name)||perHand.has(name)?'kg per hand':'kg';
export const validCustomName=name=>typeof name==='string' && name===name.trim() && name.length>0 && name.length<=80 && /^[\p{L}\p{N}][\p{L}\p{N} .,'’()&+\/-]*$/u.test(name);
function originalLayout(s){
  return plan(s.slot).lifts.map(lift=>({family:lift.options[0],count:lift.targets.length,removed:false}));
}
function familyFor(entry){
  if(entry.custom)return {options:[entry.custom],targets:['8–12']};
  return catalogue.find(lift=>lift.options[0]===entry.family);
}
export function sessionPlan(s){
  const original=plan(s.slot);
  if(!s.layout)return original;
  const lifts=s.layout.map(entry=>{
    const family=familyFor(entry);
    const targets=Array.from({length:entry.count},(_,i)=>family.targets[Math.min(i,family.targets.length-1)]);
    return {options:family.options,targets,removed:entry.removed};
  });
  const total=lifts.reduce((sum,lift,i)=>sum+(lift.removed?s.sets[i].length:lift.targets.length),0);
  return {...original,lifts,total};
}
export function changeSetCount(s,m,delta){
  s.layout??=originalLayout(s);
  const entry=s.layout[m],count=entry.count+delta;
  if(count>10000)throw Error('Set limit reached.');
  if(entry.removed||count<Math.max(1,s.sets[m].length))throw Error('Logged sets stay in the journal. Remove the exercise to skip its remaining sets.');
  entry.count=count;
}
export function setRemoved(s,m,removed){
  s.layout??=originalLayout(s);
  s.layout[m].removed=removed;
}
export function addExercise(s,group,choice,custom=''){
  let family=catalogue[group];
  if(custom){
    if(!validCustomName(custom))throw Error('Enter an exercise name of up to 80 characters using letters, numbers or basic punctuation.');
    for(const lift of catalogue){
      const match=lift.options.findIndex(n=>n.toLowerCase()===custom.toLowerCase());
      if(match>=0){family=lift;choice=match;custom='';break}
    }
  }
  if(!custom&&!family?.options[choice])throw Error('Choose an exercise.');
  const name=custom||family.options[choice];
  s.layout??=originalLayout(s);
  const exists=s.layout.findIndex((_,m)=>activeName(s,m).toLowerCase()===name.toLowerCase());
  if(exists>=0){
    if(!s.layout[exists].removed)throw Error('This exercise is already in the session.');
    s.layout[exists].removed=false;
    return;
  }
  const recovery=[4,8].includes(plan(s.slot).week);
  s.layout.push(custom?{custom,count:recovery?1:2,removed:false}:{family:family.options[0],count:recovery?1:family.targets.length,removed:false});
  s.choices.push(custom?0:choice);s.sets.push([]);s.drafts.push(emptyDraft());
}
const timestamp = t => Number.isSafeInteger(t) && t > 0 && t <= 8640000000000000;
export const emptyDraft=()=>({weight:'',reps:''});
export function chooseVariation(s,move,choice){
  if(s.choices[move]===choice)return;
  // Keep partially entered values with their variation if the user switches back.
  s.variationDrafts??={};
  const previousKey=move+'-'+s.choices[move],nextKey=move+'-'+choice;
  s.variationDrafts[previousKey]=s.drafts[move];
  s.drafts[move]=s.variationDrafts[nextKey]??emptyDraft();
  delete s.variationDrafts[nextKey];
  s.choices[move]=choice;
}
export function newSession(slot){
  const {lifts}=plan(slot);
  return {id:crypto.randomUUID(),slot,started:Date.now(),ended:null,choices:lifts.map(()=>0),
    sets:lifts.map(()=>[]),drafts:lifts.map(emptyDraft),selected:0,lastMove:null,deadline:0};
}
export function nextSet(s){
  const {lifts}=sessionPlan(s);
  const unfinished=m=>!lifts[m].removed&&s.sets[m].length<lifts[m].targets.length;
  const move=unfinished(s.selected)?s.selected:lifts.findIndex((_,m)=>unfinished(m));
  return move<0?null:{move,index:s.sets[move].length};
}
export function activeName(s,move){return sessionPlan(s).lifts[move].options[s.choices[move]]}
export function previous(book,name){
  for(const session of [...book.history].reverse()){
    const rows=session.sets.findLast(group=>group.some(x=>x.name===name));
    if(rows)return {ended:session.ended,rows};
  }
  return null;
}
export const validLoad = (w,r) => Number.isFinite(w) && w>=0 && w<=2000 && Number.isInteger(r) && r>=1 && r<=999;
const validDraft=d=>d && ['weight','reps'].every(k=>typeof d[k]==='string' && d[k].length<32 && /^[\d.eE+-]*$/.test(d[k]));
function upgradeSession(old,slot){
  const lifts=plan(null).lifts;
  const firstOpen=lifts.findIndex((lift,i)=>old.sets[i].length<lift.targets.length);
  const selected=Math.max(0,firstOpen);
  const {draft,...session}=old;
  if(!validDraft(draft))throw Error('Invalid journal entry.');
  const last=old.sets.findLastIndex(rows=>rows.length);
  return {...session,slot,selected,lastMove:last<0?null:last,drafts:lifts.map((_,i)=>i===selected?draft:emptyDraft())};
}
function validSession(s,complete){
  if(!s || (!validSlot(s.slot)&&s.slot!==null) || typeof s.id!=='string' || !/^[a-f0-9-]{36}$/i.test(s.id) || !timestamp(s.started))return false;
  if(complete ? !timestamp(s.ended) : s.ended!==null)return false;
  if(s.layout!==undefined){
    if(!Array.isArray(s.layout)||!s.layout.length||!Array.isArray(s.sets)||s.layout.length!==s.sets.length)return false;
    if(!s.layout.every(entry=>entry && Number.isSafeInteger(entry.count) && entry.count>=1 && entry.count<=10000
      && typeof entry.removed==='boolean' && (entry.custom?validCustomName(entry.custom):!!familyFor(entry))))return false;
  }
  const {lifts}=sessionPlan(s), validMove=m=>Number.isInteger(m)&&m>=0&&m<lifts.length;
  if(!Array.isArray(s.choices)||s.choices.length!==lifts.length||!Array.isArray(s.sets)||s.sets.length!==lifts.length)return false;
  if(!validMove(s.selected)||!Array.isArray(s.drafts)||s.drafts.length!==lifts.length||!s.drafts.every(validDraft))return false;
  if(s.variationDrafts!==undefined && (!s.variationDrafts || typeof s.variationDrafts!=='object'
    || Array.isArray(s.variationDrafts) || !Object.entries(s.variationDrafts).every(([key,draft])=>/^\d+-\d+$/.test(key)&&validDraft(draft))))return false;
  if(s.lastMove!==null&&(!validMove(s.lastMove)||!s.sets[s.lastMove]?.length))return false;
  if(s.deadline!==0&&(!timestamp(s.deadline)||s.lastMove===null))return false;
  return lifts.every((lift,i)=>Number.isInteger(s.choices[i]) && !!lift.options[s.choices[i]]
    && Array.isArray(s.sets[i]) && s.sets[i].length<=lift.targets.length
    && s.sets[i].every(row=>row && lift.options.includes(row.name) && validLoad(row.weight,row.reps)));
}
export function validate(book){
  if(book?.version===1){
    // Past standalone workouts retain their dates and are available for lift comparisons.
    book={...book,version:2,history:book.history.map(s=>upgradeSession(s,null)),active:book.active?upgradeSession(book.active,0):null};
  }
  if(book?.version===2)book={...book,version:3};
  if(!book||book.version!==3||![120,150,180].includes(book.restSeconds)||!Array.isArray(book.history)
    || !book.history.every(s=>validSession(s,true)) || (book.active!==null&&!validSession(book.active,false)))throw Error('This file contains an unsupported journal.');
  const sessions=[...book.history,...(book.active?[book.active]:[])];
  const ids=sessions.map(s=>s.id);
  if(new Set(ids).size!==ids.length)throw Error('Duplicate sessions in journal.');
  return book;
}
let db;
export async function openJournal(){
  db=await new Promise((resolve,reject)=>{
    const req=indexedDB.open('form-training-journal-v1',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('journal');
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
  return readJournal();
}
export function readJournal(){
  return new Promise((resolve,reject)=>{
    const req=db.transaction('journal').objectStore('journal').get('book');
    req.onsuccess=()=>{try{const saved=req.result??{revision:0,book:emptyBook()};saved.book=validate(saved.book);resolve(saved)}catch(e){reject(e)}};
    req.onerror=()=>reject(req.error);
  });
}
// Compare revisions inside the write transaction so two open windows cannot overwrite each other's journal.
export function writeJournal(revision,book){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('journal','readwrite'),store=tx.objectStore('journal');
    let conflict=false;
    const req=store.get('book');
    req.onsuccess=()=>{
      if((req.result?.revision??0)!==revision){conflict=true;tx.abort();return}
      store.put({revision:revision+1,book},'book');
    };
    tx.oncomplete=()=>resolve(revision+1);
    tx.onabort=()=>reject(Error(conflict?'Another window changed this journal. Reload to use the latest saved version.':'The phone could not save this change. Check free space and try again.'));
  });
}
