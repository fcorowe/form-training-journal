import {lifts,units,newSession,nextSet,activeName,previous,validLoad,openJournal,writeJournal} from './journal.js';
import {encryptBook,decryptBook} from './backup.js';

const main=document.querySelector('main'), footer=document.querySelector('footer'), status=document.querySelector('#save-status');
let book,revision,page='home',editAt,detailId,pendingFile=null,restoreBook=null,backupUrl=null,offline=false;
let writes=Promise.resolve(),busy=false,writeFailure=false;
const button=(act,title,cls='secondary')=>'<button type="button" class="'+cls+'" data-action="'+act+'">'+title+'</button>';
const primary=(act,label)=>button(act,label+'<span aria-hidden="true">→</span>','primary');
const eye=text=>'<div class="micro accent">'+text+'</div>';
const panel=(label,body)=>'<div class="panel">'+eye(label)+body+'</div>';
const format=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
const date=t=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric'}).format(t);
const count=s=>s.sets.flat().length;
function enqueue(change){
  const operation=writes.then(async()=>{
    if(writeFailure)throw Error('Reload to reopen the saved journal.');
    const next=structuredClone(book);
    change(next);
    try{revision=await writeJournal(revision,next)}
    catch(error){writeFailure=true;throw error}
    book=next;
  });
  writes=operation.catch(error=>{status.textContent=error.message});
  return operation;
}
function go(to){page=to;status.textContent='';render()}
function resumePage(){return book.active?.deadline?'rest':nextSet(book.active)?'workout':'finish'}
function fields(w='',r='',unit='kg'){
  return '<div class="inputs"><label>Weight ('+unit+')<input id="weight" type="number" inputmode="decimal" min="0" max="2000" step="any" value="'+w+'"></label><label>Reps<input id="reps" type="number" inputmode="numeric" min="1" max="999" step="1" value="'+r+'"></label></div>';
}
function values(){
  const w=document.querySelector('#weight'),r=document.querySelector('#reps');
  if(w.value===''||r.value===''||!w.validity.valid||!r.validity.valid||!validLoad(+w.value,+r.value))throw Error('Enter a weight and a whole number of reps.');
  return {weight:+w.value,reps:+r.value};
}
function pastSet(session,m,i,name){const row=session?.sets[m][i];return row?.name===name?row.weight+' × '+row.reps:'—'}
function summary(session,editable){
  return session.sets.map((rows,m)=>rows.length?panel('Exercise 0'+(m+1),rows.map((r,i)=>'<div class="pair"><p>'+r.name+'<br><b>'+r.weight+' '+units(r.name)+' × '+r.reps+' reps</b></p>'+(editable?button('edit/'+m+'/'+i,'Edit','edit'):'')+'</div>').join('')):'').join('');
}
function render(){
  if(!book)return;
  let html='',action='';
  const s=book.active, slot=s&&nextSet(s);
  const m=slot?.move,i=slot?.index,n=slot&&activeName(s,m);
  if(page==='home'){
    html=eye('Training journal')+'<h1>Today</h1><div class="hero"><div class="micro">Physique programme</div><div class="heroTitle">Greek God<br>Physique</div></div><div class="section"><h2>Your session</h2></div>'+panel(s?'In progress':'Chest & arms','<h2>'+(s?'Chest & arms':'Upper body')+'</h2><p>4 exercises · 9 working sets · Allow 45–55 min</p>'+(s?'<p>'+count(s)+' of 9 sets logged</p>':''))+
    '<div class="section"><h2>Recent sessions</h2></div>'+(book.history.length?[...book.history].reverse().slice(0,5).map(h=>button('detail/'+h.id,'<span class="details"><strong>Chest & arms</strong><small>'+date(h.ended)+' · '+count(h)+' sets</small></span><span class="arrow">›</span>','item')).join(''):'<p>Your first completed workout will appear here.</p>');
    action=primary(s?'resume':'preview',s?'Resume workout':'View workout');
  }else if(page==='preview'){
    html=eye('Session preview')+'<h1>Chest & arms</h1><p>Four movements, including light shoulders. Allow time to warm up before your first working set.</p><div class="section"><h2>Exercise order</h2></div>'+lifts.map((l,m)=>'<div class="item"><span class="index">0'+(m+1)+'</span><span class="details"><strong>'+l.options[0]+'</strong><small>'+l.targets.join(' / ')+' reps · '+(m?'Accessory sets':'Reverse pyramid')+'</small></span></div>').join('');
    action=primary('start','Start workout');
  }else if(page==='workout'&&slot){
    const prev=previous(book,m,n);
    html=eye('Exercise 0'+(m+1)+' / 04')+'<h1>'+n+'</h1><div class="row training"><span>'+(m?'Accessory sets':'Reverse pyramid')+'</span>'+button('swap','⇄ Swap exercise','swap')+'</div><table><thead><tr><th>Set</th><th>Target</th><th>Last time</th><th>Today</th></tr></thead><tbody>'+lifts[m].targets.map((target,j)=>{
      const row=s.sets[m][j];
      return '<tr class="'+(i===j?'current':'')+'"><td>0'+(j+1)+'</td><td>'+target+'</td><td>'+pastSet(prev,m,j,n)+'</td><td>'+(row?button('edit/'+m+'/'+j,'✓ '+row.weight+' × '+row.reps,'edit'):i===j?'Current':'—')+'</td></tr>';
    }).join('')+'</tbody></table><div class="entry">'+eye('Set 0'+(i+1)+' entry')+fields(s.draft.weight,s.draft.reps,units(n))+'</div>'+panel('Previous session',prev?'<h3>'+date(prev.ended)+'</h3><p>'+prev.sets[m].filter(r=>r.name===n).map(r=>r.weight+' '+units(n)+' × '+r.reps).join(' / ')+'</p>':'<h3>First time logging this lift</h3><p>Today’s sets will be here next time.</p>')+button('finish','Review and finish workout','finish');
    action=primary('log','Log set');
  }else if(page==='rest'&&slot){
    const last=s.sets.flat().at(-1);
    html=eye('Recovery')+'<h1>Rest timer</h1><p>✓ '+last.name+' · '+last.weight+' '+units(last.name)+' × '+last.reps+'</p><div class="dial"><div class="dialText"><div class="digits"></div><div id="dial-label" class="micro"></div></div></div><div class="controls">'+[120,150,180].map(v=>'<button class="adjust" aria-pressed="'+(book.restSeconds===v)+'" data-action="duration/'+v+'">'+format(v)+'</button>').join('')+'</div>'+panel('Up next / Set 0'+(i+1),'<h2>'+n+'</h2><p>'+lifts[m].targets[i]+' target reps</p>')+button('edit/'+s.sets.findLastIndex(rows=>rows.length)+'/'+(s.sets.filter(rows=>rows.length).at(-1).length-1),'Edit last set','plain');
    action=primary('continue','Skip rest');
  }else if(page==='swap'&&slot){
    html=eye('This session')+'<h1>Swap exercise</h1><p>Choose a variation for the remaining sets. Each lift keeps its own history.</p>'+lifts[m].options.map((opt,j)=>{
      const h=previous(book,m,opt), row=h?.sets[m].find(v=>v.name===opt);
      return button('choose/'+j,'<span class="details"><strong>'+opt+'</strong><small>'+(row?'Last time · '+row.weight+' '+units(opt)+' × '+row.reps:'First time logging this lift')+'</small></span>'+(opt===n?'✓':'›'),'item');
    }).join('');
    action=primary('resume','Back to workout');
  }else if(page==='edit'){
    const [move,index]=editAt,row=s.sets[move][index];
    html=eye('Correct set 0'+(index+1))+'<h1>'+row.name+'</h1><div class="entry">'+fields(row.weight,row.reps,units(row.name))+'</div>'+button('resume','Cancel','plain');action=primary('save-edit','Save correction');
  }else if(page==='finish'){
    html=eye('Workout review')+'<h1>Finish workout?</h1><p>'+count(s)+' of 9 working sets logged.</p>'+summary(s,true)+(slot?button('back-active','Back to session','plain'):'');
    action=primary('complete',count(s)?'Finish and save':'End empty workout');
  }else if(page==='detail'){
    const h=book.history.find(v=>v.id===detailId);
    html=eye('Saved workout')+'<h1>Chest & arms</h1><p>'+date(h.ended)+' · '+count(h)+' sets</p>'+summary(h,false);action=primary('home','Back to today');
  }else if(page==='data'){
    html=eye('Privacy & storage')+'<h1>My data</h1><div class="panel privacy"><h3>Stored on this device</h3><p>Your set history, unfinished workout and rest timer are saved in this app’s local database. Form has no account, analytics or workout upload.</p><p>GitHub Pages serves the app files and logs visitor IP addresses. Anyone with access to this unlocked app can see its journal.</p></div>'+panel('Offline access','<p id="offline">'+offlineLabel()+'</p>')+panel('Backup & transfer','<p>Save an encrypted copy before clearing site data, removing the app or changing phones. Keep the passphrase somewhere safe. Only you can unlock the file.</p><div class="toolbar">'+button('export','Create backup')+button('import','Restore backup')+'</div>')+
    '<div class="section"><h2>Workout history</h2></div>'+(book.history.length?[...book.history].reverse().map(h=>button('detail/'+h.id,date(h.ended)+' · '+count(h)+' sets','item')).join(''):'<p>No completed sessions yet.</p>');
  }else if(page==='export'||page==='import'){
    const out=page==='export';
    html=eye('Encrypted journal')+'<h1>'+(out?'Create backup':'Restore backup')+'</h1><p>'+(out?'Save a copy of all sessions, including your current workout. Choose a passphrase of at least 12 characters.':'Choose a Form backup and enter its passphrase. You can review the number of sessions before replacing this journal.')+'</p><div class="panel">'+(!out?'<label>Backup file<input id="file" type="file" accept=".json,application/json"></label>':'')+'<label>Passphrase<input id="password" type="password" autocomplete="'+(out?'new-password':'off')+'"></label>'+(out?'<label>Confirm passphrase<input id="confirmation" type="password" autocomplete="new-password"></label>':'')+'</div>'+button('data','Cancel','plain');
    action=primary(out?'encrypt':'decrypt',out?'Prepare encrypted file':'Unlock backup');
  }else if(page==='download'){
    html=eye('Encrypted backup')+'<h1>Save your file</h1><p>Save this encrypted journal to Files. Choose On My iPhone for a local copy, or a private location you control for recovery if you lose the phone.</p><div class="toolbar"><a class="secondary" id="download">Download backup</a></div>';action=primary('data','Done');
  }else if(page==='confirm-import'){
    html=eye('Restore backup')+'<h1>Replace this journal?</h1><p>This device has '+book.history.length+' saved sessions'+(book.active?' and an unfinished workout':'')+'. The backup contains '+restoreBook.history.length+' saved sessions'+(restoreBook.active?' and an unfinished workout':'')+'. Restoring replaces the current data.</p>'+button('data','Keep current journal','plain');action=primary('restore','Replace with backup');
  }
  main.innerHTML=html;footer.innerHTML=action;footer.hidden=!action;main.scrollTop=0;
  if(page==='download'){const a=document.querySelector('#download');a.href=backupUrl;a.download='form-journal_'+new Intl.DateTimeFormat('en-GB').format(new Date()).replaceAll('/','-')+'.json'}
  tick();
}
function tick(){
  if(page!=='rest'||!book?.active?.deadline)return;
  const remaining=Math.max(0,Math.ceil((book.active.deadline-Date.now())/1000));
  document.querySelector('.digits').textContent=format(remaining);
  document.querySelector('#dial-label').textContent=remaining?'Remaining':'Ready for next set';
  document.querySelector('.dial').style.setProperty('--sweep',Math.min(100,remaining/book.restSeconds*100)+'%');
  const b=footer.querySelector('button');if(b)b.firstChild.textContent=remaining?'Skip rest':'Continue workout';
}
function offlineLabel(){return offline?'Ready to train offline on this device.':'Open online and keep the app open until offline setup is ready.'}
async function act(raw){
  const [a,arg,idx]=raw.split('/');
  if(writeFailure)throw Error('Reload the app to see the latest saved journal.');
  await writes;
  switch(a){
    case 'home': case 'preview': case 'data': case 'swap': case 'finish': case 'export': case 'import':
      if(backupUrl){URL.revokeObjectURL(backupUrl);backupUrl=null}restoreBook=null;go(a);break;
    case 'resume': go(resumePage());break;
    case 'start':
      if(!book.active)await enqueue(b=>{b.active=newSession()});
      navigator.storage?.persist?.().catch(()=>{});go(resumePage());break;
    case 'log':{
      const entry=values();
      await enqueue(b=>{const s=b.active,{move}=nextSet(s);s.sets[move].push({...entry,name:activeName(s,move)});s.draft={weight:'',reps:''};s.deadline=nextSet(s)?Date.now()+b.restSeconds*1000:0});
      go(resumePage());break;
    }
    case 'duration':
      await enqueue(b=>{b.active.deadline+=1000*(Number(arg)-b.restSeconds);b.restSeconds=Number(arg)});go('rest');break;
    case 'continue':await enqueue(b=>{b.active.deadline=0});go('workout');break;
    case 'choose':await enqueue(b=>{const s=b.active,{move}=nextSet(s);if(s.choices[move]!==+arg){s.choices[move]=+arg;s.draft={weight:'',reps:''}}});go('workout');break;
    case 'edit':editAt=[+arg,+idx];go('edit');break;
    case 'save-edit':{const entry=values();await enqueue(b=>Object.assign(b.active.sets[editAt[0]][editAt[1]],entry));go(resumePage());break}
    case 'back-active':go(nextSet(book.active)?resumePage():'finish');break;
    case 'complete':
      detailId=book.active.id;
      await enqueue(b=>{if(count(b.active)){b.active.ended=Date.now();b.active.deadline=0;b.history.push(b.active)}b.active=null});
      go(book.history.some(h=>h.id===detailId)?'detail':'home');break;
    case 'detail':detailId=arg;go('detail');break;
    case 'encrypt':{
      const pw=document.querySelector('#password').value;
      if(pw.length<12||pw!==document.querySelector('#confirmation').value)throw Error('Enter matching passphrases of at least 12 characters.');
      backupUrl=URL.createObjectURL(await encryptBook(book,pw));go('download');break;
    }
    case 'decrypt':
      pendingFile=document.querySelector('#file').files[0];
      restoreBook=await decryptBook(pendingFile,document.querySelector('#password').value);pendingFile=null;go('confirm-import');break;
    case 'restore':await enqueue(b=>Object.assign(b,restoreBook));restoreBook=null;go(book.active?resumePage():'home');break;
  }
}
document.addEventListener('click',async event=>{
  const el=event.target.closest('[data-action]');if(!el||!book||busy)return;
  busy=true;
  try{await act(el.dataset.action)}catch(error){status.textContent=error.message}finally{busy=false}
});
main.addEventListener('input',event=>{
  const {id,value}=event.target;
  if(page==='workout'&&['weight','reps'].includes(id))enqueue(b=>{b.active.draft[id]=value}).catch(()=>{});
});
setInterval(tick,500);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
try{
  ({revision,book}=await openJournal());go(book.active?resumePage():'home');
}catch{main.textContent='Your journal could not be opened. Check device storage and reopen Form. Your saved data has been left in place.'}
if('serviceWorker' in navigator){
  try{await navigator.serviceWorker.register('./sw.js');await navigator.serviceWorker.ready;offline=true;const el=document.querySelector('#offline');if(el)el.textContent=offlineLabel()}catch{if(page==='data')render()}
}
