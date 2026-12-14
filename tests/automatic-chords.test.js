import {test} from 'node:test';
import assert from 'node:assert/strict';
import {autoPlaceExplorerDraft,colourChoices,colourPresent,toggleExplorerColour,makeExplorer,explorerDraft,cycleExplorer,applyExploredChord} from '../dist/chord-explorer.js';
import {CHORD_CHOICES} from '../dist/chord-builder.js';
import {chordPanelFrame} from '../dist/chord-panel.js';
import {midi,spell,validateSong} from '../dist/music.js';
import {freshSong} from '../dist/notebook.js';
import {insertEvent} from '../dist/rhythm.js';
import {editorPhrase} from '../dist/editor-view.js';
import {insertVoicing,pendingHandNotes} from '../dist/voicings.js';
const pitches=notes=>notes.map(n=>spell(n));
const values=d=>d.notes.map(midi).sort((a,b)=>a-b);
const state={root:0,quality:'',octave:3,family:'full'};

test('each view has one colour label per pitch class, including existing suspended fourths and sixths',()=>{
 assert.deepEqual(colourChoices('compact').map(t=>t[0]),['4','7']);
 assert.deepEqual(colourChoices('expanded').map(t=>t[0]),['7','9','11','13']);
 for(const [quality,tone,pc] of [['sus4','11',5],['6','13',9]]){
  const session=makeExplorer({...state,quality}),before=values(explorerDraft(session));assert.equal(colourPresent(explorerDraft(session).notes,session.state,tone),true);
  toggleExplorerColour(session,tone);assert.equal(explorerDraft(session).notes.some(n=>midi(n)%12===pc),false);
  toggleExplorerColour(session,tone);assert.equal(explorerDraft(session).notes.filter(n=>midi(n)%12===pc).length,1);assert.equal(explorerDraft(session).notes.length,before.length);
 }
});

test('automatic treble/bass routing minimises ledger lines, follows the selected stave for Middle C, and never changes pitch',()=>{
 const notes=pitches([21,36,48,59,60,62,72,96,108]),draft={notes,label:'Free voicing',hands:[{staff:1,pitches:notes}]},before=structuredClone(draft);
 for(const preferred of [0,1]){
  const routed=autoPlaceExplorerDraft(draft,'grand',preferred),bass=routed.hands.find(g=>g.staff===1).pitches.map(midi),treble=routed.hands.find(g=>g.staff===0).pitches.map(midi);
  assert.deepEqual(bass,[21,36,48,59,...(preferred===1?[60]:[])]);assert.deepEqual(treble,[...(preferred===0?[60]:[]),62,72,96,108]);assert.deepEqual(routed.notes,notes);
 }
 assert.deepEqual(draft,before);
});

test('single-clef phrases keep the chosen clef for nearby notes in preview and when applying a chord',()=>{
 for(const clef of ['treble','bass','alto','tenor']){
  const s=freshSong(),p=s.phrases[0];p.clef=clef;
  const notes=clef==='treble'?[60,64,67]:clef==='bass'?[48,52,55]:[48,60,72],routed=autoPlaceExplorerDraft({notes:pitches(notes),label:'C'},clef);assert.equal(routed.hands,undefined);
  const preview=editorPhrase(p,{pending:routed.notes,pendingHands:routed.hands,cursor:{bar:0,beat:0,staff:0}});assert.equal(preview.clef,clef);
  const id=insertEvent(p,s,{bar:0,beat:0,staff:0},pitches([60]),1).id;applyExploredChord(p,s,id,routed);assert.equal(p.clef,clef);validateSong(s);
 }
});

test('cross-stave preview, playback pitches and committed music agree as a chord moves past Middle C',()=>{
 for(const notes of [[36,40,43],[55,60,64],[72,76,79]]){
  const s=freshSong(),p=s.phrases[0],routed=autoPlaceExplorerDraft({notes:pitches(notes),label:'C'},'grand'),cursor={bar:0,beat:1,staff:0};
  const preview=editorPhrase(p,{pending:routed.notes,pendingHands:routed.hands,cursor});
  insertVoicing(p,s,cursor,1,{id:'test',name:'C',chord:'C',reminder:'',notes:pendingHandNotes(routed.notes,routed.hands,'grand')});
  assert.deepEqual(p.events.map(e=>[e.staff,e.pitches.map(midi)]).sort(),preview.events.map(e=>[e.staff,e.pitches.map(midi)]).sort());validateSong(s);
 }
});

test('a selected chord spanning both staves can move to treble without leaving its old bass notes behind',()=>{
 const s=freshSong(),p=s.phrases[0],lower=insertEvent(p,s,{bar:0,beat:1,staff:1},pitches([48,55]),1).id,upper=insertEvent(p,s,{bar:0,beat:1,staff:0},pitches([60,64,67]),1).id,later=insertEvent(p,s,{bar:0,beat:3,staff:1},pitches([43]),1).id,before=structuredClone(p.events.find(e=>e.id===later));
 applyExploredChord(p,s,[lower,upper],autoPlaceExplorerDraft({notes:pitches([72,76,79]),label:'C'},'grand'));
 assert.equal(p.events.filter(e=>e.beat===1).length,1);assert.equal(p.events.find(e=>e.beat===1).staff,0);assert.deepEqual(p.events.find(e=>e.id===later),before);validateSong(s);
});

test('inversion Next moves the bottom note up an octave, with Previous restoring each version',()=>{
 const session=makeExplorer({...state,includeInversions:true}),expected=[[48,52,55],[52,55,60],[55,60,64],[60,64,67],[64,67,72]];
 for(let i=0;i<expected.length;i++){assert.deepEqual(values(explorerDraft(session)),expected[i]);if(i<expected.length-1)cycleExplorer(session,1);}
 for(let i=expected.length-2;i>=0;i--){cycleExplorer(session,-1);assert.deepEqual(values(explorerDraft(session)),expected[i]);}
});

test('major, minor, suspended, diminished, augmented and extended inversions all rotate one note at a time',()=>{
 for(const root of [0,1,6,11])for(const [quality] of CHORD_CHOICES){
  const session=makeExplorer({...state,root,quality,includeInversions:true});session.index=0;
  for(let i=0;i<session.versions.length-1;i++){
   const before=values(explorerDraft(session));cycleExplorer(session,1);const after=values(explorerDraft(session)),removed=before.filter(n=>!after.includes(n)),added=after.filter(n=>!before.includes(n));
   assert.equal(removed.length,1,quality);assert.equal(added.length,1,quality);assert.equal(added[0]-removed[0],12,quality);
  }
 }
});

test('a full chord keeps its octave doubling outside inversion mode and shows distinct tones in inversion mode',()=>{
 const ordinary=explorerDraft(makeExplorer(state)),inverted=explorerDraft(makeExplorer({...state,includeInversions:true}));
 assert.deepEqual(values(ordinary),[48,52,55,60]);assert.deepEqual(values(inverted),[48,52,55]);
});

test('the entire builder fits normal phone, tablet and desktop viewports without depending on note content',()=>{
 for(const viewport of [{width:320,height:640},{width:768,height:600},{width:1440,height:900}])for(const compact of [false,true])for(const top of [80,250,450]){
  const anchor={left:viewport.width-100,top,bottom:top+44},frame=chordPanelFrame(anchor,viewport,compact);
  assert.ok(frame.left>=8);assert.ok(frame.left+frame.width<=viewport.width-8);assert.ok(frame.top>=8);assert.ok(frame.top+frame.height<=viewport.height-8);
  assert.deepEqual(chordPanelFrame(anchor,viewport,compact),frame);
 }
});


test('a missing clef is added only when it avoids excessive ledger lines, preserving existing music',()=>{
 for(const [clef,nearby,far] of [['bass',[60,64,65],[72,76,79]],['treble',[55,57,60],[36,40,43]]]){
  assert.equal(autoPlaceExplorerDraft({notes:pitches(nearby)},clef).hands,undefined);
  const s=freshSong(),p=s.phrases[0];p.clef=clef;const keep=insertEvent(p,s,{bar:0,beat:3,staff:0},pitches(nearby),1).id,id=insertEvent(p,s,{bar:0,beat:0,staff:0},pitches(nearby),1).id;
  const routed=autoPlaceExplorerDraft({notes:pitches(far),label:'C'},clef);assert.ok(routed.hands);
  const preview=editorPhrase(p,{pending:routed.notes,pendingHands:routed.hands,cursor:{bar:0,beat:1,staff:0}});assert.equal(preview.clef,'grand');
  applyExploredChord(p,s,id,routed);assert.equal(p.clef,'grand');assert.deepEqual(p.events.find(e=>e.id===keep).pitches.map(midi),nearby);assert.equal(p.events.find(e=>e.id===keep).staff,clef==='bass'?1:0);validateSong(s);
 }
});

test('new inversion suggestions retain added seventh and ninth tones and move exactly one note by an octave',()=>{
 for(const tone of ['7','9']){
  const session=makeExplorer({...state,includeInversions:true});toggleExplorerColour(session,tone);
  for(let i=0;i<5;i++){
   const before=values(explorerDraft(session));cycleExplorer(session,1);const after=values(explorerDraft(session)),removed=before.filter(n=>!after.includes(n)),added=after.filter(n=>!before.includes(n));
   assert.equal(colourPresent(explorerDraft(session).notes,session.state,tone),true);assert.equal(removed.length,1);assert.equal(added.length,1);assert.equal(added[0]-removed[0],12);
   cycleExplorer(session,-1);assert.deepEqual(values(explorerDraft(session)),before);cycleExplorer(session,1);
  }
 }
});
