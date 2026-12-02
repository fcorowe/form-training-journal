// Slot 0 is week 1, day 1. Keep published exercise names and prescriptions stable for saved journals.
const days = [
  {title:'Chest & arms', day:'Tuesday', reason:'Start with the incline press while your shoulders and triceps are fresh. Curls, pushdowns and raises follow.',
   lifts:[
    [['Incline barbell press','Incline dumbbell press','Incline machine press','Incline Smith machine press','Incline kettlebell press','Incline cable chest press','Neutral-grip incline dumbbell press'],['4–6','6–8','6–8']],
    [['Cable curl','Dumbbell curl','Barbell curl','EZ-bar curl','Kettlebell curl','Machine preacher curl','Incline dumbbell curl'],['8–10','10–12']],
    [['Rope pushdown','Cable bar pushdown','Single-arm cable pushdown','Dumbbell overhead triceps extension','EZ-bar lying triceps extension','Machine triceps extension','Kettlebell overhead triceps extension'],['8–10','10–12']],
    [['Standing lateral raise','Cable lateral raise','Machine lateral raise','Seated dumbbell lateral raise','Single-arm kettlebell lateral raise','Incline dumbbell lateral raise','Cuff cable lateral raise'],['10–12','12–15']]
   ]},
  {title:'Legs & traps',day:'Thursday',reason:'Start with the main knee-dominant lift. Keep the hip hinge early enough to perform it with control, then finish with leg curls and shrugs.',
   lifts:[
    [['Leg press','Hack squat','Goblet squat','Front squat','Smith machine squat','Double kettlebell front squat','Belt squat'],['6–8','8–10','10–12']],
    [['Barbell Romanian deadlift','Dumbbell Romanian deadlift','Double kettlebell Romanian deadlift','Smith machine Romanian deadlift','Cable pull-through','Trap-bar Romanian deadlift','Single-leg dumbbell Romanian deadlift'],['8–10','8–10']],
    [['Seated leg curl','Lying leg curl','Standing machine leg curl','Ankle-strap cable leg curl','Slider leg curl','Stability ball leg curl','Banded leg curl'],['10–12','10–12']],
    [['Dumbbell shrug','Barbell shrug','Kettlebell shrug','Trap-bar shrug','Smith machine shrug','Cable shrug','Machine shrug'],['10–12','10–12']]
   ]},
  {title:'Shoulders & back',day:'Saturday',reason:'Start with the shoulder press for pressing strength. Follow with a vertical pull and a row, then finish with rear-delt work.',
   lifts:[
    [['Seated dumbbell shoulder press','Machine shoulder press','Standing barbell overhead press','Smith machine shoulder press','Double kettlebell overhead press','Single-arm cable shoulder press','Standing dumbbell shoulder press'],['6–8','8–10','10–12']],
    [['Lat pulldown','Neutral-grip lat pulldown','Single-arm cable lat pulldown','Plate-loaded lat pulldown','Underhand lat pulldown','Half-kneeling cable lat pulldown','Straight-arm cable pulldown'],['8–10','8–10']],
    [['Chest-supported machine row','Seated cable row','Chest-supported dumbbell row','Barbell bent-over row','Single-arm kettlebell row','T-bar row','Single-arm dumbbell row'],['8–12','8–12']],
    [['Reverse pec deck','Cable rear-delt fly','Bent-over dumbbell reverse fly','Chest-supported dumbbell reverse fly','Single-arm cable reverse fly','Band reverse fly','Cable rear-delt row'],['12–15','12–15']]
   ]}
];
export const catalogue=days.flatMap(day=>day.lifts.map(([options,targets])=>({options,targets})));
// New families are appended so existing catalogue choices keep their meaning.
catalogue.push(
  {options:['Weighted pull-up','Bodyweight pull-up','Weighted chin-up','Bodyweight chin-up','Neutral-grip pull-up','Band-assisted pull-up','Assisted pull-up machine'],targets:['3–5','4–6','6–8']},
  {options:['Dumbbell Bulgarian split squat','Bodyweight Bulgarian split squat','Smith machine split squat','Kettlebell split squat','Barbell split squat','Dumbbell reverse lunge','Goblet split squat'],targets:['6–8','8–10']},
  {options:['Hanging knee raise','Hanging leg raise','Captain’s chair knee raise','Reverse crunch','Cable crunch','Machine abdominal crunch','Weighted floor crunch'],targets:['10–15','10–15']}
);
catalogue.push(
  {options:['Machine chest press','Barbell bench press','Flat dumbbell press','Smith machine bench press','Plate-loaded chest press','Cable chest press','Neutral-grip flat dumbbell press'],targets:['4–6','6–8','8–10']},
  {options:['Angled machine calf raise','Standing machine calf raise','Seated machine calf raise','Leg press calf raise','Smith machine calf raise','Single-leg dumbbell calf raise','Standing bodyweight calf raise'],targets:['10–12','10–12','10–12','10–12']},
  {options:['Machine leg extension','Single-leg machine extension','Cable leg extension','Banded leg extension','Reverse Nordic curl','Assisted sissy squat','Spanish squat'],targets:['8–10','8–10','8–10','8–10']},
  {options:['Incline dumbbell triceps extension','Flat dumbbell triceps extension','Incline EZ-bar triceps extension','Incline cable triceps extension','Overhead rope triceps extension','Single-arm overhead cable extension','Single-arm dumbbell triceps extension'],targets:['8–10','10–12','13–15']}
);
export const programmes={
  physique:{name:'Greek God Physique',description:'Chest and arms, legs and traps, then shoulders and back each week.'},
  strength:{name:'Strength Accelerator',description:'Two workouts alternate across three training days. Week 1 runs A/B/A and week 2 runs B/A/B.'},
  thor:{name:'Thor: Shoulder Focused',description:'Chest, biceps and shoulders on day one. Legs, calves and traps on day two. Shoulders, back and triceps on day three.'}
};
export const programmeOf=s=>s.programme??'physique';
export const validProgramme=id=>typeof id==='string'&&Object.hasOwn(programmes,id);
const strengthDays=[
  {title:'A · Chest, shoulders, triceps & abs',reason:'Start with the incline press, then overhead press while fresh. Follow with lateral raises, triceps and abs.',
   exercises:['Incline barbell press','Standing barbell overhead press','Standing lateral raise','Dumbbell overhead triceps extension','Hanging knee raise']},
  {title:'B · Back, biceps & legs',reason:'Start with the pull-up for a consistent strength comparison. Train split squats and hip hinges next, then finish with curls and rear delts.',
   exercises:['Weighted pull-up','Dumbbell Bulgarian split squat','Barbell Romanian deadlift','Incline dumbbell curl','Bent-over dumbbell reverse fly']}
];
function namedPlan(template){
  const lifts=template.exercises.map(name=>{
    const family=catalogue.find(lift=>lift.options.includes(name));
    return {...family,defaultChoice:family.options.indexOf(name)};
  });
  return {title:template.title,reason:template.reason,lifts};
}
const thorDays=[
  {title:'Upper · Chest, biceps & shoulders',reason:'Start with the incline press, follow with the machine press and curls, then finish with rear and side delts.',
   exercises:['Incline dumbbell press','Machine chest press','Incline dumbbell curl','Bent-over dumbbell reverse fly','Standing lateral raise'],
   targets:[['4–6','6–8','8–10'],['4–6','6–8','8–10'],['4–6','6–8','8–10'],['13–15','4–6','4–6','4–6'],['13–15','4–6','4–6','4–6']],
   methods:['Reverse pyramid','Reverse pyramid','Reverse pyramid','Rest-pause','Rest-pause']},
  {title:'Lower · Legs, calves & traps',reason:'Start with calves, then split squats. Follow with leg extensions, leg curls and shrugs. Log split squat reps per side.',
   exercises:['Angled machine calf raise','Dumbbell Bulgarian split squat','Machine leg extension','Lying leg curl','Cable shrug'],
   targets:[Array(4).fill('10–12'),Array(4).fill('8–10'),Array(4).fill('8–10'),Array(3).fill('8–10'),Array(3).fill('10–12')],
   methods:Array(5).fill('Ascending sets')},
  {title:'Upper · Shoulders, back & triceps',reason:'Press overhead first, then pull down. Follow with triceps extensions, rows and incline lateral raises.',
   exercises:['Seated dumbbell shoulder press','Lat pulldown','Incline dumbbell triceps extension','Seated cable row','Incline dumbbell lateral raise'],
   targets:[['6–8','8–10','10–12'],['6–8','8–10','10–12'],['8–10','10–12','13–15'],['10–12','10–12'],['6–8','8–10','10–12']],
   methods:['Reverse pyramid','Reverse pyramid','Reverse pyramid','Straight sets','Reverse pyramid']}
];
function thorPlan(slot){
  const template=thorDays[slot%3];
  const day=namedPlan(template);
  day.lifts=day.lifts.map((lift,i)=>({...lift,targets:template.targets[i],method:template.methods[i]}));
  return day;
}
export const sessionCount=36;
export const validSlot=n=>Number.isInteger(n)&&n>=0&&n<sessionCount;
export const weekOf=slot=>Math.floor(slot/3)+1;
export function phase(week){
  if(week===4||week===8)return {title:'Recovery week',cue:'Use a comfortable load, leave several reps in reserve and follow the reduced set counts.'};
  if(week<=3)return {title:'Establish your baseline',cue:'Choose loads you can control. Add a clean rep when you can and keep one or two reps in reserve.'};
  if(week<12)return {title:week<=7?'Build reps':'Build strength',cue:'Build each set to the top of its rep range with good form. Then use the smallest available weight increase and work up again.'};
  return {title:'Review your progress',cue:'Repeat the main lifts with comparable form and rest. Compare your weight and reps with your first week.'};
}
export function plan(slot,programme='physique'){
  const day=days[(slot??0)%3],week=weekOf(slot??0),recovery=week===4||week===8;
  let template;
  if(programme==='thor')template=thorPlan(slot);
  else if(programme==='strength')template=namedPlan(strengthDays[slot%2]);
  else template={...day,lifts:day.lifts.map(([options,targets])=>({options,targets,defaultChoice:0}))};
  const lifts=template.lifts.map((lift,i)=>({...lift,prescribedTargets:lift.targets,targets:recovery?lift.targets.slice(0,i===0?2:1):lift.targets}));
  return {...template,day:day.day,week,phase:phase(week),lifts,total:lifts.reduce((sum,lift)=>sum+lift.targets.length,0)};
}
export const slotLabel=slot=>slot==null?'Earlier workout':'Week '+weekOf(slot)+' · Day '+(slot%3+1);
export function savedSlots(book){
  return new Set(book.history.filter(h=>programmeOf(h)===book.programme&&validSlot(h.slot)).map(h=>h.slot));
}
export function nextPlanned(book){
  const saved=savedSlots(book);
  for(let i=0;i<sessionCount;i++)if(!saved.has(i))return i;
  return null;
}
