// Legacy file fields "hand: left/right" identify stave positions only; the player chooses fingering.
import {insertEvent} from './rhythm.js';
const noteMidi=n=>(Math.floor(n.step/7)+1)*12+[0,2,4,5,7,9,11][(n.step%7+7)%7]+n.alter;
export function pendingHandNotes(notes,groups,clef,staff=0){
 return notes.map(n=>{const assigned=groups?.find(g=>g.pitches.some(p=>noteMidi(p)===noteMidi(n)))?.staff;
  return {...n,hand:groups?(assigned??staff)===1?'left':'right':clef==='bass'||staff===1?'left':'right'};
 });
}
export function validVoicing(v){return Boolean(v&&typeof v.id==='string'&&/^[-a-zA-Z0-9_]{1,100}$/.test(v.id)&&typeof v.name==='string'&&v.name.length>0&&v.name.length<=100&&typeof v.reminder==='string'&&v.reminder.length<=400&&typeof v.chord==='string'&&v.chord.length<=100&&Array.isArray(v.notes)&&v.notes.length>0&&v.notes.length<=24&&['left','right'].every(hand=>v.notes.filter(n=>n?.hand===hand).length<=16)&&v.notes.every(n=>n&&['left','right'].includes(n.hand)&&Number.isInteger(n.step)&&Number.isInteger(n.alter)&&Math.abs(n.alter)<=2&&noteMidi(n)>=21&&noteMidi(n)<=108));}
export function captureVoicing(p,items,pitch=null){
 if(!items.length||items.some(i=>i.at!==items[0].at))throw Error('Select notes or chords that start together.');
 const notes=items.flatMap(item=>item.event.pitches.filter((_,i)=>items.length!==1||pitch==null||i===pitch).map(n=>({...n,hand:p.clef==='bass'||item.event.staff===1?'left':'right'})));
 if(!notes.length)throw Error('Select a piano note or chord first.');
 const e=items[0].event,label=p.chords.find(c=>c.bar===e.bar&&Math.abs(c.beat-e.beat)<1e-6)?.text||'';
 return {id:crypto.randomUUID(),name:label||'My voicing',chord:label,reminder:'',notes};
}
export function mergeVoicings(existing=[],incoming=[]){
 if(!Array.isArray(incoming)||incoming.length>500||incoming.some(v=>!validVoicing(v)))throw Error('Invalid saved voicing collection.');
 const out=structuredClone(existing);for(const v of incoming){if(out.some(n=>JSON.stringify({...n,id:''})===JSON.stringify({...v,id:''})))continue;out.push({...structuredClone(v),id:out.some(n=>n.id===v.id)?crypto.randomUUID():v.id});}if(out.length>500)throw Error('The combined collection would exceed 500 voicings.');return out;
}
export function insertVoicing(p,s,cursor,duration,v){
 if(!validVoicing(v))throw Error('Choose a saved voicing.');
 const hasLeft=v.notes.some(n=>n.hand==='left'),hasRight=v.notes.some(n=>n.hand==='right');
 if((hasLeft&&p.clef!=='bass')||(hasRight&&p.clef==='bass')){
  if(p.clef==='bass')p.events.forEach(e=>e.staff=1);p.clef='grand';
 }
 let end=cursor.bar*(s.time[0]*4/s.time[1])+cursor.beat;
 for(const hand of ['right','left']){const pitches=v.notes.filter(n=>n.hand===hand).map(({step,alter})=>({step,alter}));if(!pitches.length)continue;
 const staff=p.clef==='grand'&&hand==='left'?1:0;const result=insertEvent(p,s,{...cursor,staff},pitches,duration);end=Math.max(end,result.end);}
 if(v.chord.trim()&&!p.chords.some(c=>c.bar===cursor.bar&&Math.abs(c.beat-cursor.beat)<1e-6))p.chords.push({bar:cursor.bar,beat:cursor.beat,text:v.chord});
 return {end};
}
