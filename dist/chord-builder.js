import {chordPitches,invertChord,midi,LETTERS,NAT,mod,spell} from './music.js';
import {keyboardPitch,keyboardLabel} from './editor-view.js';
export const CHORD_CHOICES=[['','Major'],['m','Minor'],['7','Dominant 7'],['maj7','Major 7'],['m7','Minor 7'],['m7♭5','Half-diminished 7'],['dim7','Diminished 7'],['9','Dominant 9'],['maj9','Major 9'],['m9','Minor 9'],['13','Dominant 13'],['6','Major 6'],['m6','Minor 6'],['sus2','Suspended 2'],['sus4','Suspended 4'],['dim','Diminished'],['aug','Augmented']];
export function chordChoices(mode='expanded'){return mode==='compact'?CHORD_CHOICES.slice(0,2):CHORD_CHOICES;}
export function builderQuality(quality,mode='expanded'){
 if(mode!=='compact')return quality;
 return /^(m(?!aj)|dim)/.test(quality)?'m':'';
}
const ordinal=n=>n===1?'1st':n===2?'2nd':n===3?'3rd':n+'th';
export function defaultBuilderState(key='C'){
  const root=mod(NAT[LETTERS.indexOf(key[0])]+(key.includes('#')?1:key.includes('b')?-1:0),12);
  return {root,quality:key.endsWith('m')?'m':'',inversion:0,octave:3,shape:'full',showTones:false,family:'all',includeInversions:false};
}
export function builderRoot(n,key='C',spelling='key'){return spelling==='key'?spell(n,key):keyboardPitch(n,spelling==='flat'?'F':'C');}
export function builderChord(state,key='C',spelling='key'){
  const root=builderRoot(12*(state.octave+1)+Number(state.root),key,spelling),rootNotes=chordPitches(root,state.quality,key),shape=state.shape||'full';
  const interval=n=>mod(midi(n)-midi(root),12),third=rootNotes.find(n=>[3,4].includes(interval(n))),seventh=rootNotes.find(n=>[9,10,11].includes(interval(n))),fifth=rootNotes.find(n=>[6,7,8].includes(interval(n)));
  let starting=rootNotes;
  if(shape==='shell'){
    if(!third)throw Error('Choose a major, minor or diminished chord for a shell.');
    starting=[root,third,seventh].filter(Boolean);
  }
  if(shape==='rootless'){
    if(!third||!seventh)throw Error('Choose a seventh or extended chord for a rootless shape.');
    starting=[third,seventh,rootNotes.find(n=>interval(n)===2)||spell(midi(root)+14,key),fifth].filter(Boolean).sort((a,b)=>midi(a)-midi(b));
  }
  const index=(Number(state.inversion)||0)%starting.length,notes=invertChord(starting,index);let hands;
  if(shape==='two-hand')hands=[{staff:1,pitches:[{...root,step:root.step-7},...(fifth?[{...fifth,step:fifth.step-7}]:[])]},{staff:0,pitches:notes}];
  const all=hands?hands.flatMap(h=>h.pitches):notes;
  if(all.some(n=>midi(n)<21||midi(n)>108))throw Error('Choose a different register for this voicing.');
  const tone=n=>({0:'1',2:'9',3:'♭3',4:'3',5:'4',6:'♭5',7:'5',8:'♯5',9:state.quality==='dim7'?'𝄫7':state.quality.includes('6')?'6':'13',10:'♭7',11:'7'}[interval(n)]||'');
  return {notes:all,hands,tones:all.map(tone),label:keyboardLabel(root)+state.quality+(index&&shape!=='rootless'&&shape!=='two-hand'?'/'+keyboardLabel(notes[0]):''),inversions:starting.map((n,i)=>({value:i,label:(i?ordinal(i)+' inversion':shape==='rootless'?'Starting position':'Root position')+' · '+keyboardLabel(n)+' bass'})),names:all.map(keyboardLabel).join(' · ')};
}
export function pianoOctaveFor(notes,current=3){
  if(!notes.length)return current;
  const low=Math.min(...notes.map(midi)),high=Math.max(...notes.map(midi)),base=12*(current+1);
  if(low>=base&&high<=base+24)return current;
  return Math.max(0,Math.min(7,Math.floor(low/12)-1));
}
