import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshSong} from '../dist/notebook.js';
import {spell,midi,validateSong} from '../dist/music.js';
import {insertEvent,cursorAt} from '../dist/rhythm.js';
import {validateRhythm} from '../dist/score-model.js';
import {chordVersions,placeExplorerEdit,autoPlaceExplorerDraft,applyExploredChord} from '../dist/chord-explorer.js';
const add=(p,s,at,length,staff,notes)=>insertEvent(p,s,cursorAt(at,s,staff),notes.map(n=>spell(n,s.key)),length).id;
const version=(quality='maj7',octave=3)=>chordVersions({root:5,quality,octave},'Bb').find(v=>v.id==='close-0');

test('editing a chord retains its length and accompaniment when automatic register placement would overlap another stave',()=>{
 const s=freshSong();s.key='Bb';const p=s.phrases[0];p.clef='grand';p.bars=2;
 add(p,s,0,2,0,[60,63,67,70]);const f=add(p,s,2,2,0,[53,57,60,63]),bass=add(p,s,2,2,1,[41]),next=add(p,s,4,4,0,[58,62,65,69]);p.chords=[{bar:0,beat:0,text:'Cm7'},{bar:0,beat:2,text:'F7'},{bar:1,beat:0,text:'Bbmaj7'}];
 const before=structuredClone(p),draft=version();assert.throws(()=>applyExploredChord(structuredClone(p),s,f,autoPlaceExplorerDraft(draft,p.clef)),/overlap/);
 const placed=placeExplorerEdit(draft,p,f);assert.deepEqual(placed.hands.map(g=>g.staff),[0]);applyExploredChord(p,s,f,placed);
 const edited=p.events.find(e=>e.id===f),original=before.events.find(e=>e.id===f);assert.deepEqual({...edited,pitches:original.pitches},{...original,tieFrom:false,tieTo:false});assert.deepEqual(edited.pitches,draft.notes);
 for(const id of [bass,next])assert.deepEqual(p.events.find(e=>e.id===id),before.events.find(e=>e.id===id));assert.equal(p.bars,2);validateSong(s);validateRhythm(p,s);
});
test('placement checks the whole edited duration, including a later note or explicit rest on the other stave',()=>{
 for(const notes of [[41],[]]){const s=freshSong(),p=s.phrases[0];p.clef='grand';const f=add(p,s,0,4,0,[60,64,67]),other=add(p,s,3,1,1,notes),keep=structuredClone(p.events.find(e=>e.id===other)),draft=version();
  applyExploredChord(p,s,f,placeExplorerEdit(draft,p,f));assert.deepEqual(p.events.find(e=>e.id===other),keep);assert.equal(p.events.find(e=>e.id===f).duration,4);validateRhythm(p,s);
 }
});
test('free staves and simultaneous selected parts still accept automatic placement without shifting adjacent notes',()=>{
 const s=freshSong(),p=s.phrases[0];p.clef='grand';const treble=add(p,s,0,2,0,[60,64,67]),bass=add(p,s,0,2,1,[48]),later=add(p,s,2,2,1,[43]),keep=structuredClone(p.events.find(e=>e.id===later)),draft=version();
 const placed=placeExplorerEdit(draft,p,[treble,bass]);assert.deepEqual(placed.hands.map(g=>g.staff),[0,1]);applyExploredChord(p,s,[treble,bass],placed);assert.deepEqual(p.events.find(e=>e.id===later),keep);validateRhythm(p,s);
 const alone=freshSong(),q=alone.phrases[0];q.clef='treble';const id=add(q,alone,0,1,0,[60,64,67]);applyExploredChord(q,alone,id,placeExplorerEdit(version('maj7',2),q,id));assert.equal(q.clef,'grand');validateSong(alone);
});
test('a bass-stave chord can be edited without colliding with an unselected treble part',()=>{
 const s=freshSong(),p=s.phrases[0];p.clef='grand';const id=add(p,s,0,2,1,[48,52,55]),other=add(p,s,0,2,0,[60]),keep=structuredClone(p.events.find(e=>e.id===other)),draft=version('9',4);
 const placed=placeExplorerEdit(draft,p,id,1);assert.deepEqual(placed.hands.map(g=>g.staff),[1]);applyExploredChord(p,s,id,placed);assert.deepEqual(p.events.find(e=>e.id===other),keep);validateRhythm(p,s);
});
test('F major seventh and F dominant ninth retain their different sevenths in the key of Bb',()=>{
 const major=version(),dominant=chordVersions({root:5,quality:'9',octave:3},'Bb').find(v=>v.id==='rootless-0');
 assert.ok(major.notes.some(n=>midi(n)%12===4));assert.ok(!major.notes.some(n=>midi(n)%12===3));assert.deepEqual(dominant.notes.map(midi),[57,60,63,67]);assert.equal(dominant.label,'F9');
});
