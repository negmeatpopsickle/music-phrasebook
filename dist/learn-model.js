import {emptySong,spell,pitchName} from './music.js';
export const LEARN_NOTES=[60,62,64,65,67];
export const MELODY_NOTES=Array.from({length:25},(_,i)=>48+i);
export function learningPitch(note,spelling='sharp'){return spell(note,spelling==='flat'?'F':'C');}
export function learningNoteName(note,spelling='sharp'){return pitchName(learningPitch(note,spelling));}
export function learningKeyboard(challenge=false){
  const notes=challenge?LEARN_NOTES:MELODY_NOTES;
  const white=notes.filter(n=>![1,3,6,8,10].includes(n%12));
  const black=challenge?[]:notes.filter(n=>[1,3,6,8,10].includes(n%12)).map(note=>({note,left:white.filter(n=>n<note).length/white.length*100}));
  return {white,black};
}
export const MAX_LEARN_NOTES=32;
export const CHALLENGES=[
  {id:'steps',title:'Climb three steps',prompt:'Make three notes. Start anywhere, then go one white key higher each time.'},
  {id:'home',title:'Come home to C',prompt:'Make a four-note melody. Let the last note be middle C.'},
  {id:'copy',title:'Copy a little phrase',prompt:'Look at these three notes, then make the same phrase below.',target:[60,64,62]}
];
export function validNotes(notes){return Array.isArray(notes)&&notes.length<=MAX_LEARN_NOTES&&notes.every(n=>MELODY_NOTES.includes(n));}
export function learningSong(notes,title='My melody',spelling='sharp'){
  if(!validNotes(notes))throw Error('Choose notes between C3 and C5.');
  const s=emptySong();s.title=title.trim()||'My melody';s.tempo=72;
  const p=s.phrases[0];p.name='My melody';p.clef=notes.some(n=>n<60)?'grand':'treble';p.bars=Math.max(1,Math.ceil(notes.length/4));
  p.events=notes.map((n,i)=>({id:'learn-note-'+i,bar:Math.floor(i/4),beat:i%4,duration:1,staff:n<60?1:0,pitches:[learningPitch(n,spelling)],lyric:''}));
  return s;
}
export function checkChallenge(index,notes){
  const c=CHALLENGES[index]||CHALLENGES[0];
  const length=c.id==='home'?4:3;
  if(notes.length!==length)return {complete:false,message:`Make ${length} notes first. You can tap a note to change it, or remove one.`};
  if(c.id==='steps'){
    const positions=notes.map(n=>LEARN_NOTES.indexOf(n));
    const complete=positions.every(n=>n>=0)&&positions[1]===positions[0]+1&&positions[2]===positions[1]+1;
    return {complete,message:complete?'You made a little staircase of notes. Hear how it climbs.':'Try moving to the very next white key each time.'};
  }
  if(c.id==='home'){const complete=notes.at(-1)===60;return {complete,message:complete?'Your melody found its way home to middle C.':'Try changing the last note to middle C.'};}
  const complete=notes.every((n,i)=>n===c.target[i]);
  return {complete,message:complete?'You read the phrase and made it yourself.':'Look at the first note that differs. Show names can help.'};
}
export function readAttempt(notes,index,note){
  if(!notes.length||index>=notes.length)return {correct:false,index,complete:notes.length>0&&index>=notes.length};
  const correct=notes[index]===note,next=correct?index+1:index;
  return {correct,index:next,complete:next===notes.length};
}
export function restoreLearning(raw){
  const fresh={melody:{title:'My melody',notes:[],savedId:null,spelling:'sharp'},challenge:{title:'My little phrase',notes:[],savedId:null,spelling:'sharp'},challengeIndex:0};
  try{const data=JSON.parse(raw);for(const key of ['melody','challenge']){const d=data?.[key];if(d&&validNotes(d.notes))fresh[key]={notes:d.notes,spelling:d.spelling==='flat'?'flat':'sharp',title:typeof d.title==='string'?d.title.slice(0,100):fresh[key].title,savedId:typeof d.savedId==='string'&&/^[-a-zA-Z0-9_]{1,100}$/.test(d.savedId)?d.savedId:null};}if(Number.isInteger(data?.challengeIndex)&&data.challengeIndex>=0&&data.challengeIndex<CHALLENGES.length)fresh.challengeIndex=data.challengeIndex;}catch{}
  return fresh;
}
