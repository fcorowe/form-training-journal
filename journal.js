export const lifts = [
  { options: ['Incline barbell press', 'Incline dumbbell press', 'Incline machine press'], targets: ['4–6', '6–8', '6–8'] },
  { options: ['Cable curl', 'Dumbbell curl'], targets: ['8–10', '10–12'] },
  { options: ['Rope pushdown', 'Cable bar pushdown'], targets: ['8–10', '10–12'] },
  { options: ['Standing lateral raise', 'Cable lateral raise', 'Machine lateral raise'], targets: ['10–12', '12–15'] }
];
export const emptyBook = () => ({version:1, restSeconds:150, active:null, history:[]});
export const units = name => /dumbbell|standing lateral raise/i.test(name) ? 'kg per hand' : 'kg';
export const timestamp = t => Number.isSafeInteger(t) && t > 0 && t <= 8640000000000000;
export function newSession(){
  return {id:crypto.randomUUID(), started:Date.now(), ended:null, choices:lifts.map(()=>0),
    sets:lifts.map(()=>[]), draft:{weight:'',reps:''}, deadline:0};
}
export function nextSet(s){
  const move = lifts.findIndex((lift,i)=>s.sets[i].length < lift.targets.length);
  return move < 0 ? null : {move,index:s.sets[move].length};
}
export function activeName(s,move){return lifts[move].options[s.choices[move]]}
export function previous(book,move,name){
  for(const session of [...book.history].reverse()){
    if(session.sets[move].some(x=>x.name===name))return session;
  }
  return null;
}
export const validLoad = (w,r) => Number.isFinite(w) && w>=0 && w<=2000 && Number.isInteger(r) && r>=1 && r<=999;
function validSession(s,complete){
  if(!s || typeof s.id!=='string' || !/^[a-f0-9-]{36}$/i.test(s.id) || !timestamp(s.started))return false;
  if(complete ? !timestamp(s.ended) : s.ended!==null)return false;
  if(!Array.isArray(s.choices)||s.choices.length!==lifts.length||!Array.isArray(s.sets)||s.sets.length!==lifts.length)return false;
  if(!s.draft || !['weight','reps'].every(k=>typeof s.draft[k]==='string' && s.draft[k].length<32 && /^[\d.eE+-]*$/.test(s.draft[k])))return false;
  if(s.deadline!==0 && !timestamp(s.deadline))return false;
  return lifts.every((lift,i)=>Number.isInteger(s.choices[i]) && !!lift.options[s.choices[i]]
    && Array.isArray(s.sets[i]) && s.sets[i].length<=lift.targets.length
    && s.sets[i].every(row=>row && lift.options.includes(row.name) && validLoad(row.weight,row.reps)));
}
export function validate(book){
  if(!book||book.version!==1||![120,150,180].includes(book.restSeconds)||!Array.isArray(book.history)
    || !book.history.every(s=>validSession(s,true)) || (book.active!==null&&!validSession(book.active,false)))throw Error('This file contains an unsupported journal.');
  const ids=[...book.history, ...(book.active?[book.active]:[])].map(s=>s.id);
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
    req.onsuccess=()=>{try{const saved=req.result??{revision:0,book:emptyBook()};validate(saved.book);resolve(saved)}catch(e){reject(e)}};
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
