import {writeChordLabel} from './chord-labels.js';
import {builderChord,builderRoot,defaultBuilderState,builderQuality,CHORD_CHOICES} from './chord-builder.js';
import {midi,spell,uid,invertChord} from './music.js';
import {chordHarmony} from './chord-harmony.js';
import {validateRhythm} from './score-model.js';

export const COLOUR_TONES=[['4',5,3],['7',11,6],['9',14,8],['11',17,10],['13',21,12]];
export function colourChoices(mode='expanded'){return COLOUR_TONES.filter(([tone])=>(mode==='compact'?['4','7']:['7','9','11','13']).includes(tone));}
// One representative of each pitch class gives audible inversions rather than extra doubled roots.
export function closedChord(notes){
 const sorted=structuredClone(notes).sort((a,b)=>midi(a)-midi(b)),low=midi(sorted[0]),seen=new Set();
 return sorted.filter(n=>{const pc=midi(n)%12;if(seen.has(pc))return false;seen.add(pc);while(midi(n)>=low+12)n.step-=7;return true;}).sort((a,b)=>midi(a)-midi(b));
}
const signature=d=>JSON.stringify(d.hands?d.hands.filter(g=>g.pitches.length).map(g=>[g.staff,g.pitches.map(midi).sort((a,b)=>a-b)]).sort((a,b)=>a[0]-b[0]):d.notes.map(midi).sort((a,b)=>a-b));
function customised(session,draft){const base=session.versions[session.index];draft.custom=signature(base)!==signature(draft)||base.label!==draft.label;return draft;}

export function explorerSettings(label,notes,key='C'){
 const state=defaultBuilderState(key),harmony=chordHarmony(label);
 if(harmony){state.root=harmony.root;const quality=harmony.quality.replace('b5','♭5');if(CHORD_CHOICES.some(([q])=>q===quality))state.quality=quality;}
 if(notes.length)state.octave=Math.max(2,Math.min(5,Math.floor(Math.min(...notes.map(midi))/12)-1));
 return state;
}

export function chordVersions(state,key='C'){
 const versions=[],seen=new Set(),base=builderChord({...state,shape:'full',inversion:0},key),label=base.label;
 function add(id,name,info,family='full',inversion=0){
  const notes=[...info.notes].sort((a,b)=>midi(a)-midi(b));
  if(!notes.length||notes.some(n=>midi(n)<21||midi(n)>108))return;
  if(family==='full'&&midi(notes[0])%12!==midi(base.notes[0])%12)inversion=Math.max(1,inversion);
  const draft={id,name,label,family,inversion,notes:structuredClone(notes),...(info.hands?{hands:structuredClone(info.hands)}:{}),...(info.rotationNotes?{rotationNotes:structuredClone(info.rotationNotes)}:{}),...(info.rotationHands?{rotationHands:structuredClone(info.rotationHands)}:{})},stamp=signature(draft);
  if(seen.has(stamp))return;seen.add(stamp);versions.push(draft);
 }
 const rotating=closedChord(base.notes);
 for(let i=0;i<rotating.length;i++){
  const notes=invertChord(rotating,i),rotationNotes=structuredClone(notes);
  if(i===0){notes.splice(0,notes.length,...structuredClone(base.notes));const octave={...base.notes[0],step:base.notes[0].step+7};if(!notes.some(n=>midi(n)===midi(octave)))notes.push(octave);}
  add('close-'+i,'Full chord'+(i?' · inversion '+i:''),{notes,rotationNotes},'full',i);
 }
 for(let i=0;i<base.notes.length;i++){
  let info;try{info=builderChord({...state,shape:'full',inversion:i},key);}catch{continue;}const open=structuredClone(info.notes);
  if(open.length>=3){open[1].step+=7;const octave={...open[0],step:open[0].step+7};if(!open.some(n=>midi(n)===midi(octave)))open.push(octave);add('open-'+i,'Full chord · open'+(i?' inversion '+i:''),{notes:open},'full',i);}
  if(info.notes.length>=4){const drop=structuredClone(info.notes);drop[drop.length-2].step-=7;add('drop2-'+i,'Full chord · drop 2'+(i?' inversion '+i:''),{notes:drop},'full',i);}
 }
 const root=base.notes[0],interval=n=>(midi(n)-midi(root)+120)%12,third=base.notes.find(n=>[3,4].includes(interval(n))),fifth=base.notes.find(n=>[6,7,8].includes(interval(n))),upper=base.notes.filter(n=>midi(n)-midi(root)>=12),seventh=base.notes.find(n=>((n.step-root.step)%7+7)%7===6),ninth=colourPitch(state,'9',key);
 if(third){
  const shell=[root,third,seventh||colourPitch(state,'7',key)];
  for(let i=0;i<shell.length;i++){const notes=invertChord(shell,i),hands=[{staff:1,pitches:[notes[0]]},{staff:0,pitches:notes.slice(1)}];add('shell-'+i,'Shell'+(i?' · inversion '+i:''),{notes,hands},'shell',i);}
  const rootless=[third,fifth,seventh,ninth].filter(Boolean).filter((n,i,a)=>a.findIndex(v=>midi(v)===midi(n))===i).sort((a,b)=>midi(a)-midi(b));
  for(let i=0;i<rootless.length;i++)try{add('rootless-'+i,'Rootless'+(i?' · inversion '+i:''),{notes:invertChord(rootless,i)},'rootless',i);}catch{}
 }
 const right=upper.length&&third&&seventh?[third,seventh,upper.at(-1)]:seventh&&third?[third,fifth||root,seventh]:base.notes.slice(0,3);
 const upperClosed=closedChord(right);
 for(let i=0;i<upperClosed.length;i++)try{
  const bass=[{...root,step:root.step-7},...(fifth?[{...fifth,step:fifth.step-7}]:[])],rotationHands=[{staff:1,pitches:bass},{staff:0,pitches:invertChord(upperClosed,i)}],hands=i?rotationHands:[{staff:1,pitches:bass},{staff:0,pitches:right}];
  add('two-hand-'+i,'Split chord'+(i?' · upper inversion '+i:''),{notes:hands.flatMap(g=>g.pitches),hands,rotationNotes:rotationHands.flatMap(g=>g.pitches),rotationHands},'two-hand',i);
 }catch{}

 return versions;
}

// Compact is an octave-only triad builder. Keep the existing chord intact on
// entry (including its exact voicing) until a new root/type is chosen.
export function makeCompactExplorer(state,key='C',initial=null){
 const simple={...state,quality:builderQuality(state.quality,'compact'),family:'full',shape:'full',inversion:0,includeInversions:false};
 const registers=[2,3,4,5],versions=registers.flatMap(o=>{
  const built=builderChord({...simple,octave:o},key),shift=n=>({...n,step:n.step+(o-simple.octave)*7});
  const notes=initial?.notes?.length?initial.notes.map(shift):built.notes;
  if(notes.some(n=>midi(n)<21||midi(n)>108))return [];
  return [{id:'compact@'+o,octave:o,family:'full',inversion:0,name:'Chord',label:initial?.label||built.label,notes,...(initial?.hands?{hands:initial.hands.map(g=>({...g,pitches:g.pitches.map(shift)}))}:{})}];
 });
 const session={state:simple,initialOctave:simple.octave,key,allVersions:versions,versions,index:Math.max(0,versions.findIndex(v=>v.octave===simple.octave)),edits:{}};
 return session;
}

export function makeExplorer(state,key='C',initial=null){
 const registers=[2,3,4,5],byOctave=new Map(registers.map(o=>[o,chordVersions({...state,octave:o},key)])),order=[...new Set([...byOctave.get(state.octave),...[...byOctave.values()].flat()].map(v=>v.id))];
 const versions=order.flatMap(id=>registers.flatMap(o=>{const v=byOctave.get(o).find(v=>v.id===id);return v?[{...v,id:o===state.octave?id:id+'@'+o,octave:o}]:[];}));
 if(initial?.notes.length){const originals=registers.flatMap(o=>{const shift=n=>({...n,step:n.step+(o-state.octave)*7}),notes=initial.notes.map(shift);if(notes.some(n=>midi(n)<21||midi(n)>108))return [];return [{id:o===state.octave?'original':'original@'+o,octave:o,family:'original',inversion:0,name:'Your chord',label:initial.label||versions[0].label,notes,...(initial.hands?{hands:initial.hands.map(g=>({...g,pitches:g.pitches.map(shift)}))}:{})}];});versions.unshift(...originals);}
 const session={state:structuredClone(state),initialOctave:state.octave,key,allVersions:versions,versions,index:Math.max(0,versions.findIndex(v=>v.octave===state.octave)),edits:{}};filterExplorer(session,state.family||'all',state.includeInversions===true);return session;
}
export function filterExplorer(session,family='all',inversions=false){
 const current=session.versions[session.index]?.id,choose=f=>session.allVersions.filter(v=>(f==='all'||v.family===f)&&(inversions||!v.inversion)&&(!inversions||v.family!=='full'||v.id.startsWith('close-')));
 let versions=choose(family);if(!versions.length){family='full';versions=choose(family);}
 if(inversions){
  const families=['original','full','two-hand','shell','rootless'];
  versions=versions.map(v=>v.rotationNotes?{...v,notes:structuredClone(v.rotationNotes),...(v.rotationHands?{hands:structuredClone(v.rotationHands)}:{})}:v).sort((a,b)=>families.indexOf(a.family)-families.indexOf(b.family)||a.octave-b.octave||a.inversion-b.inversion);
 }
 const same=versions.findIndex(v=>v.id===current),register=versions.findIndex(v=>v.octave===session.state.octave);
 session.state.family=family;session.state.includeInversions=inversions;session.versions=versions;session.index=same>=0?same:Math.max(0,register);return explorerDraft(session);
}
function draftKey(session,version){return version.id+(session.state.includeInversions&&version.rotationNotes?':inversions':'');}
export function explorerDraft(session){
 const version=session.versions[session.index];
 const key=draftKey(session,version),draft=session.edits[key]??(session.edits[key]=structuredClone(version));session.state.octave=draft.octave;return draft;
}
export function cycleExplorer(session,direction){
 const current=explorerDraft(session);
 session.index=((session.index+direction)%session.versions.length+session.versions.length)%session.versions.length;
 const version=session.versions[session.index],key=draftKey(session,version);
 // New inversion suggestions rotate the edited chord, including added colours.
 // Already visited versions keep their own edits.
 if(session.state.includeInversions&&current.custom&&!session.edits[key]&&version.family===current.family){
  const notes=structuredClone(current.notes).sort((a,b)=>midi(a)-midi(b));
  if(notes.length){const moved=direction>0?notes.shift():notes.pop();moved.step+=direction>0?7:-7;notes.push(moved);notes.sort((a,b)=>midi(a)-midi(b));
   if(notes.every(n=>midi(n)>=21&&midi(n)<=108)){
    const unique=[...new Map(notes.map(n=>[midi(n),n])).values()],root=Number(session.state.root),classes=[...new Set(unique.map(n=>(midi(n)-root+120)%12))].sort((a,b)=>a-b),inversion=classes.indexOf((midi(unique[0])-root+120)%12);
    session.edits[key]={...structuredClone(version),notes:unique,label:current.label,custom:true,inversion,name:version.name.split(' · ')[0]+(inversion?' · inversion '+inversion:''),octave:Math.floor(midi(unique[0])/12)-1};delete session.edits[key].hands;
   }
  }
 }
 return explorerDraft(session);
}
export function editExplorer(session,notes,hands,label){
 const draft=explorerDraft(session);draft.notes=structuredClone(notes);draft.label=label;
 if(hands)draft.hands=structuredClone(hands);else delete draft.hands;
 return customised(session,draft);
}
export function resetExplorer(session){session.edits={};session.index=Math.max(0,session.versions.findIndex(v=>v.octave===session.initialOctave));return explorerDraft(session);}

export function colourPitch(state,tone,key='C'){
 const choice=COLOUR_TONES.find(([name])=>name===tone);if(!choice)throw Error('Choose a colour tone.');
 const seventh=state.quality==='dim7'?9:state.quality.startsWith('maj')||['','6','sus2','sus4','aug'].includes(state.quality)?11:10,interval=tone==='7'?seventh:choice[1];
 const root=builderRoot(12*(state.octave+1)+Number(state.root),key),step=root.step+choice[2],alter=midi(root)+interval-midi({step,alter:0});
 return Math.abs(alter)<=2?{step,alter}:spell(midi(root)+interval,key);
}
function matchesColour(note,target){return (midi(note)-midi(target))%12===0&&((note.step-target.step)%7+7)%7===0;}
export function colourPresent(notes,state,tone,key='C'){const target=colourPitch(state,tone,key);return notes.some(n=>matchesColour(n,target));}
export function routeExplorerDraft(draft,clef,staff=0,useBoth=false){
 const routed=structuredClone(draft);if(routed.hands&&clef!=='grand'&&!useBoth)delete routed.hands;return routed;
}
// Register describes pitch; placement describes the stave independently.
export function placeExplorerDraft(draft,placement='right'){
 const routed=structuredClone(draft),notes=[...routed.notes].sort((a,b)=>midi(a)-midi(b));
 if(placement==='both'){
  routed.hands=routed.hands?.some(g=>g.staff===1&&g.pitches.length)&&routed.hands?.some(g=>g.staff===0&&g.pitches.length)?routed.hands:[{staff:1,pitches:notes.slice(0,1)},{staff:0,pitches:notes.slice(1)}];
 }else routed.hands=[{staff:placement==='left'?1:0,pitches:notes}];
 return routed;
}
export function autoPlaceExplorerDraft(draft,clef='grand',preferredStaff=0){
 const routed=structuredClone(draft);delete routed.hands;
 const ledger=(step,low,high)=>Math.max(0,Math.floor((low-step)/2),Math.floor((step-high)/2));
 if(clef!=='grand'){
  if(!['treble','bass'].includes(clef))return routed;
  const low=clef==='bass'?18:30,high=clef==='bass'?26:38,otherLow=clef==='bass'?30:18,otherHigh=clef==='bass'?38:26;
  if(!routed.notes.some(n=>ledger(n.step,low,high)>2&&ledger(n.step,otherLow,otherHigh)<ledger(n.step,low,high)))return routed;
  preferredStaff=clef==='bass'?1:0;
 }
 routed.hands=[0,1].map(staff=>({staff,pitches:routed.notes.filter(n=>{const treble=ledger(n.step,30,38),bass=ledger(n.step,18,26);return (treble===bass?preferredStaff:treble<bass?0:1)===staff;})})).filter(g=>g.pitches.length);
 return routed;
}
// Automatic placement may use a free stave, but an edit must never collide
// with an unselected accompaniment. Keep the voicing in its selected stave
// when the other stave is already occupied during the edited note's duration.
export function placeExplorerEdit(draft,phrase,targetId,preferredStaff=0){
 const routed=autoPlaceExplorerDraft(draft,phrase.clef,preferredStaff),ids=new Set(Array.isArray(targetId)?targetId:[targetId]),targets=phrase.events.filter(e=>ids.has(e.id)),target=targets[0];
 if(!target||!routed.hands)return routed;
 const physicalStaff=e=>phrase.clef==='bass'?1:e.staff;
 const occupied=routed.hands.some(group=>phrase.events.some(e=>!ids.has(e.id)&&physicalStaff(e)===group.staff&&e.bar===target.bar&&e.beat<target.beat+target.duration-1e-8&&e.beat+e.duration>target.beat+1e-8));
 if(occupied)routed.hands=[{staff:physicalStaff(target),pitches:structuredClone(routed.notes)}];
 return routed;
}
export function toggleExplorerColour(session,tone){
 const draft=explorerDraft(session),note=colourPitch(session.state,tone,session.key),present=draft.notes.some(n=>matchesColour(n,note));
 if(present){draft.notes=draft.notes.filter(n=>!matchesColour(n,note));if(draft.hands)for(const group of draft.hands)group.pitches=group.pitches.filter(n=>!matchesColour(n,note));}
 else{draft.notes.push(note);if(draft.hands){let right=draft.hands.find(g=>g.staff===0);if(!right){right={staff:0,pitches:[]};draft.hands.push(right);}right.pitches.push({...note});}}
 draft.notes.sort((a,b)=>midi(a)-midi(b));return customised(session,draft);
}

// Replacing a written chord retains its rhythm and all unselected music.
// Validate a copy first so a conflict in the other stave cannot erase anything.
export function applyExploredChord(p,s,targetId,draft){
 if(!draft.notes.length)throw Error('Choose at least one note.');
 const copy=structuredClone(p),targetIds=Array.isArray(targetId)?targetId:[targetId],targets=copy.events.filter(e=>targetIds.includes(e.id)),target=targets[0];if(!target||targets.length!==targetIds.length||targets.some(e=>e.bar!==target.bar||Math.abs(e.beat-target.beat)>1e-8||e.duration!==target.duration))throw Error('Choose notes that start together with the same length.');
 const originalStaff=copy.clef==='bass'?1:target.staff;
 let groups=draft.hands?structuredClone(draft.hands):[{staff:originalStaff,pitches:structuredClone(draft.notes)}];groups=groups.filter(g=>g.pitches.length);
 if(groups.some(g=>g.pitches.length>16||g.pitches.some(n=>midi(n)<21||midi(n)>108)))throw Error('Choose notes within the piano range.');
 const needsGrand=groups.some(g=>g.staff===1)&&copy.clef!=='bass'||groups.some(g=>g.staff===0)&&copy.clef==='bass';
 if(needsGrand){if(copy.clef==='bass')copy.events.forEach(e=>e.staff=1);copy.clef='grand';}
 copy.events=copy.events.filter(e=>!targetIds.includes(e.id));
 const ties=new Set(targets.map(e=>e.tieGroup).filter(Boolean));for(const e of copy.events)if(ties.has(e.tieGroup)){delete e.tieGroup;e.tieFrom=false;e.tieTo=false;}
 const ids=[];
 for(const group of groups){
  const staff=copy.clef==='grand'?group.staff:0,source=targets.find(e=>(p.clef==='bass'?1:e.staff)===group.staff),id=source?.id||(groups.length===1?target.id:uid()),e={...(source||target),id,staff,pitches:group.pitches,lyric:source?.lyric||(groups.length===1?target.lyric:''),tieFrom:false,tieTo:false};
  delete e.tieGroup;copy.events.push(e);ids.push(id);
 }
 writeChordLabel(copy,target,draft.label);
 validateRhythm(copy,s);Object.assign(p,copy);return ids;
}
