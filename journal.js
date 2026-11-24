import {plan,validSlot} from './programme.js';
export const emptyBook = () => ({version:2, restSeconds:150, active:null, history:[]});
export const units = name => /dumbbell|standing lateral raise/i.test(name) ? 'kg per hand' : 'kg';
const timestamp = t => Number.isSafeInteger(t) && t > 0 && t <= 8640000000000000;
export const emptyDraft=()=>({weight:'',reps:''});
export function newSession(slot){
  const {lifts}=plan(slot);
  return {id:crypto.randomUUID(),slot,started:Date.now(),ended:null,choices:lifts.map(()=>0),
    sets:lifts.map(()=>[]),drafts:lifts.map(emptyDraft),selected:0,lastMove:null,deadline:0};
}
export function nextSet(s){
  const {lifts}=plan(s.slot);
  const unfinished=m=>s.sets[m].length<lifts[m].targets.length;
  const move=unfinished(s.selected)?s.selected:lifts.findIndex((_,m)=>unfinished(m));
  return move<0?null:{move,index:s.sets[move].length};
}
export function activeName(s,move){return plan(s.slot).lifts[move].options[s.choices[move]]}
export function previous(book,move,name){
  for(const session of [...book.history].reverse()){
    if(session.sets[move].some(x=>x.name===name))return session;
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
  const {lifts}=plan(s.slot), validMove=m=>Number.isInteger(m)&&m>=0&&m<lifts.length;
  if(!Array.isArray(s.choices)||s.choices.length!==lifts.length||!Array.isArray(s.sets)||s.sets.length!==lifts.length)return false;
  if(!validMove(s.selected)||!Array.isArray(s.drafts)||s.drafts.length!==lifts.length||!s.drafts.every(validDraft))return false;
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
  if(!book||book.version!==2||![120,150,180].includes(book.restSeconds)||!Array.isArray(book.history)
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
