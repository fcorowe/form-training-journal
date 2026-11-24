// Slot 0 is week 1, day 1. Keep published exercise names and prescriptions stable for saved journals.
const days = [
  {title:'Chest & arms', day:'Tuesday', reason:'Start with the incline press while your shoulders and triceps are fresh. Curls, pushdowns and raises follow.',
   lifts:[
    [['Incline barbell press','Incline dumbbell press','Incline machine press'],['4–6','6–8','6–8']],
    [['Cable curl','Dumbbell curl'],['8–10','10–12']],
    [['Rope pushdown','Cable bar pushdown'],['8–10','10–12']],
    [['Standing lateral raise','Cable lateral raise','Machine lateral raise'],['10–12','12–15']]
   ]},
  {title:'Legs & traps',day:'Thursday',reason:'Start with the main knee-dominant lift. Keep the hip hinge early enough to perform it with control, then finish with leg curls and shrugs.',
   lifts:[
    [['Leg press','Hack squat','Goblet squat'],['6–8','8–10','10–12']],
    [['Barbell Romanian deadlift','Dumbbell Romanian deadlift'],['8–10','8–10']],
    [['Seated leg curl','Lying leg curl'],['10–12','10–12']],
    [['Dumbbell shrug','Barbell shrug'],['10–12','10–12']]
   ]},
  {title:'Shoulders & back',day:'Saturday',reason:'Start with the shoulder press for pressing strength. Follow with a vertical pull and a row, then finish with rear-delt work.',
   lifts:[
    [['Seated dumbbell shoulder press','Machine shoulder press'],['6–8','8–10','10–12']],
    [['Lat pulldown','Neutral-grip lat pulldown'],['8–10','8–10']],
    [['Chest-supported machine row','Seated cable row'],['8–12','8–12']],
    [['Reverse pec deck','Cable rear-delt fly'],['12–15','12–15']]
   ]}
];
export const sessionCount=36;
export const validSlot=n=>Number.isInteger(n)&&n>=0&&n<sessionCount;
export const weekOf=slot=>Math.floor(slot/3)+1;
export function phase(week){
  if(week===4||week===8)return {title:'Recovery week',cue:'Use a comfortable load, leave several reps in reserve and follow the reduced set counts.'};
  if(week<=3)return {title:'Establish your baseline',cue:'Choose loads you can control. Add a clean rep when you can and keep one or two reps in reserve.'};
  if(week<12)return {title:week<=7?'Build reps':'Build strength',cue:'Build each set to the top of its rep range with good form. Then use the smallest available weight increase and work up again.'};
  return {title:'Review your progress',cue:'Repeat the main lifts with comparable form and rest. Compare your weight and reps with your first week.'};
}
export function plan(slot){
  const day=days[(slot??0)%3],week=weekOf(slot??0),recovery=week===4||week===8;
  const lifts=day.lifts.map(([options,targets],i)=>({options,targets:recovery?targets.slice(0,i===0?2:1):targets}));
  return {...day,week,phase:phase(week),lifts,total:lifts.reduce((sum,lift)=>sum+lift.targets.length,0)};
}
export const slotLabel=slot=>slot==null?'Earlier workout':'Week '+weekOf(slot)+' · Day '+(slot%3+1);
export function nextPlanned(book){
  const saved=new Set(book.history.map(h=>h.slot));
  for(let i=0;i<sessionCount;i++)if(!saved.has(i))return i;
  return null;
}
