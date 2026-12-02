import {programmes,programmeOf,savedSlots,catalogue,plan,weekOf,phase,slotLabel,nextPlanned,sessionCount} from './programme.js';
import {restAfterSet,switchProgramme,chooseVariation,sessionPlan,addExercise,setRemoved,changeSetCount,emptyDraft,units,newSession,nextSet,activeName,previous,validLoad,openJournal,writeJournal} from './journal.js';
import {encryptBook,decryptBook} from './backup.js';

const main=document.querySelector('main'), footer=document.querySelector('footer'), status=document.querySelector('#save-status');
let book,revision,page='home',editAt,detailId,pendingFile=null,restoreBook=null,backupUrl=null,offline=false;
let shownWeek=1,previewSlot=0,inspected=0;
let writes=Promise.resolve(),busy=false,writeFailure=false;
const button=(act,title,cls='secondary')=>'<button type="button" class="'+cls+'" data-action="'+act+'">'+title+'</button>';
const primary=(act,label)=>button(act,label+'<span aria-hidden="true">→</span>','primary');
const safe=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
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
function resumePage(){if(!nextSet(book.active))return 'finish';return book.active.deadline&&!book.active.browsing?'rest':'workout'}
function fields(w='',r='',unit='kg'){
  return '<div class="inputs"><label>Weight ('+unit+')<input id="weight" type="number" inputmode="decimal" min="0" max="2000" step="any" value="'+w+'"></label><label>Reps<input id="reps" type="number" inputmode="numeric" min="1" max="999" step="1" value="'+r+'"></label></div>';
}
function values(){
  const w=document.querySelector('#weight'),r=document.querySelector('#reps');
  if(w.value===''||r.value===''||!w.validity.valid||!r.validity.valid||!validLoad(+w.value,+r.value))throw Error('Enter a weight and a whole number of reps.');
  return {weight:+w.value,reps:+r.value};
}
function pastSet(session,i){const row=session?.rows[i];return row?row.weight+' × '+row.reps:'—'}
function unfinishedSummary(journal){
  const count=Number(Boolean(journal.active))+Object.keys(journal.parked).length;
  return count?' and '+count+' unfinished workout'+(count===1?'':'s'):'';
}
function summary(session,editable){
  return session.sets.map((rows,m)=>rows.length?panel('Exercise 0'+(m+1),rows.map((r,i)=>'<div class="pair"><p>'+safe(r.name)+'<br><b>'+r.weight+' '+units(r.name)+' × '+r.reps+' reps</b></p>'+(editable?button('edit/'+m+'/'+i,'Edit','edit'):'')+'</div>').join('')):'').join('');
}
function exerciseList(s){
  const {lifts}=sessionPlan(s);
  return '<section class="exercise-nav"><div class="row"><h2>Session exercises</h2>'+button('manage','Edit session','plain')+'</div><div class="exercise-grid">'+lifts.map((lift,m)=>{
    if(lift.removed)return '';
    const logged=s.sets[m].length,selected=nextSet(s)?.move===m;
    return '<button data-action="lift/'+m+'" aria-pressed="'+selected+'"><span class="micro">'+(m+1)+' · '+(m===0?'Priority lift':'Exercise')+'</span><strong>'+safe(activeName(s,m))+'</strong><small>'+logged+'/'+lift.targets.length+' sets'+(logged===lift.targets.length?' · Done':'')+'</small></button>';
  }).join('')+'</div><details class="order-note"><summary>Why this order?</summary><p>'+plan(s.slot,programmeOf(s)).reason+'</p></details></section>';
}
function programmeView(){
  const current=book.active;
  const weekButtons=Array.from({length:12},(_,i)=>'<button aria-label="Week '+(i+1)+'" aria-pressed="'+(i+1===shownWeek)+'" data-action="week/'+(i+1)+'">'+(i+1)+'</button>').join('');
  const phaseInfo=phase(shownWeek);
  const days=Array.from({length:3},(_,d)=>{
    const slot=(shownWeek-1)*3+d,day=plan(slot,book.programme),saved=book.history.findLast(h=>programmeOf(h)===book.programme&&h.slot===slot);
    const state=current?.slot===slot?'In progress':saved?'Saved · '+count(saved)+'/'+sessionPlan(saved).total+' sets':'Planned';
    return button('preview/'+slot,'<span class="index">0'+(d+1)+'</span><span class="details"><strong>'+day.title+'</strong><small>'+day.day+' · '+(current?.slot===slot?sessionPlan(current).total:saved?sessionPlan(saved).total:day.total)+' working sets · '+state+'</small></span><span class="arrow">›</span>','item');
  }).join('');
  const selector=Object.entries(programmes).map(([id,p])=>'<button class="secondary" aria-pressed="'+(book.programme===id)+'" data-action="switch/'+id+'">'+p.name+'</button>').join('');
  return '<h1>Programme</h1><div class="programme-switch" role="group" aria-label="Training programme">'+selector+'</div><p>'+programmes[book.programme].description+'</p><p class="hint">12 weeks · 3 sessions per week</p><div class="weeks">'+weekButtons+'</div>'+panel('Week '+shownWeek+' / '+phaseInfo.title,'<p>'+phaseInfo.cue+'</p>')+days;
}
function render(){
  if(!book)return;
  let html='',action='';
  const s=book.active, slot=s&&nextSet(s);
  const m=slot?.move,i=slot?.index,n=slot&&activeName(s,m);
  const activePlan=s&&sessionPlan(s),lifts=activePlan?.lifts;
  if(page==='home'){
    const slot=s?.slot??nextPlanned(book),day=activePlan??(slot===null?null:plan(slot,book.programme));
    const completed=savedSlots(book).size;
    html=eye('Training journal')+'<h1>Today</h1><div class="hero"><div class="micro">12-week programme</div><div class="heroTitle">'+programmes[book.programme].name+'</div></div><div class="section"><h2>Your programme</h2>'+button('programme','View or switch','plain')+'</div>'+
      (day?panel((s?'In progress · ':'Up next · ')+slotLabel(slot),'<h2>'+day.title+'</h2><p>'+day.total+' working sets'+(s?.layout?'':' · '+([4,8].includes(day.week)?'25–40':book.programme==='thor'?'45–60':'40–55')+' min')+'</p>'):panel('Programme complete','<h2>36 sessions saved</h2>'))+
      '<p>'+completed+' of '+sessionCount+' sessions saved</p>';
    if(book.history.length)html+='<div class="section"><h2>Recent sessions</h2></div>'+[...book.history].reverse().slice(0,5).map(h=>button('detail/'+h.id,'<span class="details"><strong>'+plan(h.slot,programmeOf(h)).title+'</strong><small>'+date(h.ended)+' · '+programmes[programmeOf(h)].name+' · '+count(h)+' sets</small></span><span class="arrow">›</span>','item')).join('');
    action=s?primary('resume','Resume workout'):day?primary('preview/'+slot,'View workout'):primary('programme','View programme');
  }else if(page==='programme'){
    html=programmeView();
    if(s)action=primary('resume','Resume workout');
  }else if(page==='preview'){
    const day=plan(previewSlot,book.programme),saved=book.history.findLast(h=>programmeOf(h)===book.programme&&h.slot===previewSlot);
    html=button('programme','‹ All weeks','plain')+eye(programmes[book.programme].name+' / '+slotLabel(previewSlot)+' / '+day.day)+'<h1>'+day.title+'</h1><p>'+day.total+' working sets · '+([4,8].includes(day.week)?'25–40':book.programme==='thor'?'45–60':'40–55')+' min including warm-up.</p>'+panel(day.phase.title,'<p>'+day.phase.cue+'</p>')+
      '<div class="section"><h2>Recommended order</h2></div><p>'+day.reason+'</p>'+day.lifts.map((l,m)=>'<div class="item"><span class="index">0'+(m+1)+'</span><span class="details"><strong>'+l.options[l.defaultChoice]+'</strong><small>'+l.targets.join(' / ')+' reps · '+(l.method??(m?'Accessory sets':'Reverse pyramid'))+'</small></span></div>').join('')+
      '<p class="hint">'+(book.programme==='thor'?(previewSlot%3===1?'Warm up, then start light and increase the load across working sets as form allows.':'Warm up before pressing. Reduce the weight on reverse-pyramid sets as the rep target rises.'+(previewSlot%3===0?' Rest 15 seconds between sets within each rest-pause exercise.':'')):'Warm up before the first working set. On the priority lift, start with the heaviest working set and reduce the load for the following sets.')+'</p>'+
      (saved?button('detail/'+saved.id,'View saved workout','plain'):'');
    if(s&&s.slot!==previewSlot)html+=panel('Workout in progress','<p>Finish '+plan(s.slot,programmeOf(s)).title+' before starting another session.</p>');
    action=s?primary('resume','Resume '+plan(s.slot,programmeOf(s)).title):primary('start',saved?'Repeat session':'Start workout');
  }else if(page==='workout'&&slot){
    const prev=previous(book,n);
    html=exerciseList(s)+(s.deadline?button('rest','Rest · <span id="rest-remaining"></span>','plain'):'')+eye('Exercise '+(lifts.slice(0,m+1).filter(lift=>!lift.removed).length)+' / '+lifts.filter(lift=>!lift.removed).length)+'<h1>'+safe(n)+'</h1><div class="row training"><span>'+(lifts[m].method??(m?'Accessory sets':'Reverse pyramid'))+'</span>'+(lifts[m].options.length>1?button('swap','⇄ Swap exercise','swap'):'')+'</div><table><thead><tr><th>Set</th><th>Target</th><th>Last time</th><th>Today</th></tr></thead><tbody>'+lifts[m].targets.map((target,j)=>{
      const row=s.sets[m][j];
      return '<tr class="'+(i===j?'current':'')+'"><td>0'+(j+1)+'</td><td>'+target+'</td><td>'+pastSet(prev,j)+'</td><td>'+(row?button('edit/'+m+'/'+j,'✓ '+row.weight+' × '+row.reps,'edit'):i===j?'Current':'—')+'</td></tr>';
    }).join('')+'</tbody></table><div class="entry">'+eye('Set 0'+(i+1)+' entry')+fields(s.drafts[m].weight,s.drafts[m].reps,units(n))+(units(n)==='kg added'?'<p class="hint">Enter 0 for bodyweight alone.</p>':'')+'</div>'+panel('Previous session',prev?'<h3>'+date(prev.ended)+'</h3><p>'+programmes[prev.programme].name+'</p><p>'+prev.rows.map(r=>r.weight+' '+units(n)+' × '+r.reps).join(' / ')+'</p>':'<h3>First time logging this lift</h3><p>Today’s sets will be here next time.</p>')+button('finish','Review and finish workout','finish');
    action=primary('log','Log set');
  }else if(page==='rest'&&slot){
    const last=s.sets[s.lastMove].at(-1);
    html=eye('Recovery')+'<h1>Rest timer</h1><p>✓ '+safe(last.name)+' · '+last.weight+' '+units(last.name)+' × '+last.reps+'</p><div class="dial"><div class="dialText"><div class="digits"></div><div id="dial-label" class="micro"></div></div></div><div class="controls">'+(s.restSeconds===15?[15,120,150,180]:[120,150,180]).map(v=>'<button class="adjust" aria-pressed="'+((s.restSeconds??book.restSeconds)===v)+'" data-action="duration/'+v+'">'+format(v)+'</button>').join('')+'</div>'+panel('Up next / Set 0'+(i+1),'<h2>'+safe(n)+'</h2><p>'+lifts[m].targets[i]+' target reps</p>')+button('edit/'+s.lastMove+'/'+(s.sets[s.lastMove].length-1),'Edit last set','plain')+exerciseList(s);
    action=primary('continue','Skip rest');
  }else if(page==='inspected'){
    html=exerciseList(s)+eye('Completed exercise')+'<h1>'+safe(activeName(s,inspected))+'</h1>'+s.sets[inspected].map((r,i)=>button('edit/'+inspected+'/'+i,'Set '+(i+1)+' · '+safe(r.name)+' · '+r.weight+' '+units(r.name)+' × '+r.reps+' · Edit','item')).join('');
    action=primary('resume','Back to session');
  }else if(page==='manage'){
    html=eye('This session only')+'<h1>Edit session</h1><p>Adjust the planned sets or exercises. Logged sets stay in your workout history.</p>'+lifts.map((lift,m)=>{
      const logged=s.sets[m].length,planned=lift.targets.length;
      const title='<h3>'+safe(activeName(s,m))+'</h3>';
      if(lift.removed)return panel('Removed from this session',title+'<p>'+logged+' logged</p>'+button('restore-lift/'+m,'Restore exercise','plain'));
      return panel('Exercise '+(m+1),title+'<p>'+planned+' planned · '+logged+' logged</p><div class="toolbar">'+
        '<button class="secondary" data-action="sets-minus/'+m+'" '+(planned<=Math.max(1,logged)?'disabled':'')+'>− Set</button>'+
        button('sets-plus/'+m,'+ Set')+button('remove-lift/'+m,'Remove exercise','plain')+'</div>');
    }).join('')+button('library','+ Add exercise','secondary');
    action=primary('resume','Back to workout');
  }else if(page==='library'){
    html=eye('This session only')+'<h1>Add exercise</h1><label class="picker-label">Exercise library<select id="exercise-choice">'+catalogue.map((lift,g)=>
      '<optgroup label="'+lift.options[0]+'">'+lift.options.map((name,i)=>'<option value="'+g+'/'+i+'">'+name+'</option>').join('')+'</optgroup>').join('')+
      '</select></label>'+button('append','Add selected exercise')+
      panel('Custom exercise','<label>Exercise name<input type="text" id="custom-name" maxlength="80" placeholder="e.g. Standing calf raise"></label>'+button('append-custom','Add custom exercise','plain'));
    action=primary('manage','Back to session editor');
  }else if(page==='swap'&&slot){
    html=eye('This session')+'<h1>Swap exercise</h1><p>Current lift: '+safe(n)+'. Choose an alternative for the remaining sets.</p>'+lifts[m].options.map((opt,j)=>{
      if(opt===n)return '';
      const h=previous(book,opt), row=h?.rows[0];
      return button('choose/'+j,'<span class="details"><strong>'+opt+'</strong><small>'+(row?'Last time · '+row.weight+' '+units(opt)+' × '+row.reps:'First time logging this lift')+'</small></span>'+(opt===n?'✓':'›'),'item');
    }).join('');
    action=primary('resume','Back to workout');
  }else if(page==='edit'){
    const [move,index]=editAt,row=s.sets[move][index];
    html=eye('Correct set 0'+(index+1))+'<h1>'+safe(row.name)+'</h1><div class="entry">'+fields(row.weight,row.reps,units(row.name))+'</div>'+button('resume','Cancel','plain');action=primary('save-edit','Save correction');
  }else if(page==='finish'){
    html=eye('Workout review')+'<h1>Finish workout?</h1><p>'+count(s)+' of '+activePlan.total+' working sets logged.</p>'+button('manage','Edit session','plain')+summary(s,true)+(slot?button('back-active','Back to session','plain'):'');
    action=primary('complete',count(s)?'Finish and save':'End empty workout');
  }else if(page==='detail'){
    const h=book.history.find(v=>v.id===detailId);
    html=eye(programmes[programmeOf(h)].name+' / '+slotLabel(h.slot))+'<h1>'+plan(h.slot,programmeOf(h)).title+'</h1><p>'+date(h.ended)+' · '+count(h)+' sets</p>'+summary(h,false);action=primary('home','Back to today');
  }else if(page==='data'){
    html=eye('Privacy & storage')+'<h1>My data</h1><div class="panel privacy"><h3>Stored on this device</h3><p>Your set history, unfinished workout and rest timer are saved in this app’s local database. Form has no account, analytics or workout upload.</p><p>GitHub Pages serves the app files and logs visitor IP addresses. Anyone with access to this unlocked app can see its journal.</p></div>'+panel('Offline access','<p id="offline">'+offlineLabel()+'</p>')+panel('Backup & transfer','<p>Save an encrypted copy before clearing site data, removing the app or changing phones. Keep the passphrase somewhere safe. Only you can unlock the file.</p><div class="toolbar">'+button('export','Create backup')+button('import','Restore backup')+'</div>')+
    '<div class="section"><h2>Workout history</h2></div>'+(book.history.length?[...book.history].reverse().map(h=>button('detail/'+h.id,plan(h.slot,programmeOf(h)).title+' · '+programmes[programmeOf(h)].name+' · '+slotLabel(h.slot)+' · '+date(h.ended)+' · '+count(h)+' sets','item')).join(''):'<p>No completed sessions yet.</p>');
  }else if(page==='export'||page==='import'){
    const out=page==='export';
    html=eye('Encrypted journal')+'<h1>'+(out?'Create backup':'Restore backup')+'</h1><p>'+(out?'Save a copy of all sessions, including your current workout. Choose a passphrase of at least 12 characters.':'Choose a Form backup and enter its passphrase. You can review the number of sessions before replacing this journal.')+'</p><div class="panel">'+(!out?'<label>Backup file<input id="file" type="file" accept=".json,application/json"></label>':'')+'<label>Passphrase<input id="password" type="password" autocomplete="'+(out?'new-password':'off')+'"></label>'+(out?'<label>Confirm passphrase<input id="confirmation" type="password" autocomplete="new-password"></label>':'')+'</div>'+button('data','Cancel','plain');
    action=primary(out?'encrypt':'decrypt',out?'Prepare encrypted file':'Unlock backup');
  }else if(page==='download'){
    html=eye('Encrypted backup')+'<h1>Save your file</h1><p>Save this encrypted journal to Files. Choose On My iPhone for a local copy, or a private location you control for recovery if you lose the phone.</p><div class="toolbar"><a class="secondary" id="download">Download backup</a></div>';action=primary('data','Done');
  }else if(page==='confirm-import'){
    html=eye('Restore backup')+'<h1>Replace this journal?</h1><p>This device has '+book.history.length+' saved sessions'+unfinishedSummary(book)+'. The backup contains '+restoreBook.history.length+' saved sessions'+unfinishedSummary(restoreBook)+'. Restoring replaces the current data.</p>'+button('data','Keep current journal','plain');action=primary('restore','Replace with backup');
  }
  main.innerHTML=html;footer.innerHTML=action;footer.hidden=!action;main.scrollTop=0;
  if(page==='download'){const a=document.querySelector('#download');a.href=backupUrl;a.download='form-journal_'+new Intl.DateTimeFormat('en-GB').format(new Date()).replaceAll('/','-')+'.json'}
  tick();
}
function tick(){
  if(!book?.active?.deadline)return;
  const remaining=Math.max(0,Math.ceil((book.active.deadline-Date.now())/1000));
  const badge=document.querySelector('#rest-remaining');if(badge)badge.textContent=remaining?format(remaining):'Ready';
  if(page!=='rest')return;
  document.querySelector('.digits').textContent=format(remaining);
  document.querySelector('#dial-label').textContent=remaining?'Remaining':'Ready for next set';
  document.querySelector('.dial').style.setProperty('--sweep',Math.min(100,remaining/(book.active.restSeconds??book.restSeconds)*100)+'%');
  const b=footer.querySelector('button');if(b)b.firstChild.textContent=remaining?'Skip rest':'Continue workout';
}
function offlineLabel(){return offline?'Ready to train offline on this device.':'Open online and keep the app open until offline setup is ready.'}
async function act(raw){
  const [a,arg,idx]=raw.split('/');
  if(writeFailure)throw Error('Reload the app to see the latest saved journal.');
  await writes;
  switch(a){
    case 'manage': case 'library': case 'home': case 'data': case 'swap': case 'finish': case 'export': case 'import':
      if(backupUrl){URL.revokeObjectURL(backupUrl);backupUrl=null}restoreBook=null;go(a);break;
    case 'programme':shownWeek=page==='preview'?weekOf(previewSlot):weekOf(book.active?.slot??nextPlanned(book)??35);go('programme');break;
    case 'switch':
      await enqueue(b=>switchProgramme(b,arg));shownWeek=weekOf(book.active?.slot??nextPlanned(book)??35);
      go('programme');break;
    case 'week':shownWeek=Number(arg);go('programme');break;
    case 'preview':previewSlot=Number(arg);go('preview');break;
    case 'lift':{
      const move=Number(arg),s=book.active;
      if(s.sets[move].length===sessionPlan(s).lifts[move].targets.length){inspected=move;go('inspected');break}
      await enqueue(b=>{b.active.selected=move;b.active.browsing=true});go('workout');break;
    }
    case 'sets-plus': case 'sets-minus': case 'remove-lift': case 'restore-lift':{
      const pos=main.scrollTop;
      await enqueue(b=>{
        const move=Number(arg);
        if(a.startsWith('sets-'))changeSetCount(b.active,move,a==='sets-plus'?1:-1);
        else setRemoved(b.active,move,a==='remove-lift');
      });
      go('manage');main.scrollTop=pos;break;
    }
    case 'append': case 'append-custom':{
      const [group,choice]=document.querySelector('#exercise-choice').value.split('/').map(Number);
      const custom=a==='append-custom'?document.querySelector('#custom-name').value.trim():'';
      if(a==='append-custom'&&!custom)throw Error('Enter an exercise name.');
      await enqueue(b=>addExercise(b.active,group,choice,custom));
      go('manage');break;
    }
    case 'rest':await enqueue(b=>{b.active.browsing=false});go('rest');break;
    case 'resume': go(resumePage());break;
    case 'start':
      if(!book.active)await enqueue(b=>{b.active=newSession(previewSlot,b.programme)});
      navigator.storage?.persist?.().catch(()=>{});go(resumePage());break;
    case 'log':{
      const entry=values();
      await enqueue(b=>{const s=b.active,{move}=nextSet(s);s.sets[move].push({...entry,name:activeName(s,move),loggedAt:Date.now()});s.drafts[move]=emptyDraft();s.lastMove=move;s.browsing=false;const rest=restAfterSet(s,move,b.restSeconds);s.restSeconds=rest||b.restSeconds;s.selected=nextSet(s)?.move??move;s.deadline=rest?Date.now()+rest*1000:0});
      go(resumePage());break;
    }
    case 'duration':
      await enqueue(b=>{b.active.deadline+=1000*(Number(arg)-(b.active.restSeconds??b.restSeconds));b.active.restSeconds=Number(arg);if(Number(arg)!==15)b.restSeconds=Number(arg)});go('rest');break;
    case 'continue':await enqueue(b=>{b.active.deadline=0});go('workout');break;
    case 'choose':await enqueue(b=>{const s=b.active,{move}=nextSet(s);chooseVariation(s,move,Number(arg))});go('workout');break;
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
  busy=true;main.setAttribute('aria-busy','true');
  try{await act(el.dataset.action)}catch(error){status.textContent=error.message}finally{busy=false;main.removeAttribute('aria-busy')}
});
main.addEventListener('input',event=>{
  const {id,value}=event.target;
  if(page==='workout'&&['weight','reps'].includes(id)){const move=nextSet(book.active).move;enqueue(b=>{b.active.drafts[move][id]=value}).catch(()=>{})}
});
setInterval(tick,500);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
try{
  ({revision,book}=await openJournal());go(book.active?resumePage():'home');
}catch{main.textContent='Your journal could not be opened. Check device storage and reopen Form. Your saved data has been left in place.'}
if('serviceWorker' in navigator){
  try{await navigator.serviceWorker.register('./sw.js');await navigator.serviceWorker.ready;offline=true;const el=document.querySelector('#offline');if(el)el.textContent=offlineLabel()}catch{if(page==='data')render()}
}
