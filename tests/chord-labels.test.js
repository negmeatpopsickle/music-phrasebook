import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshSong} from '../dist/notebook.js';
import {spell,midi,phraseSVG,validateSong} from '../dist/music.js';
import {insertEvent,duplicateEvents,cursorAt} from '../dist/rhythm.js';
import {copyMusic,pasteMusic} from '../dist/editing.js';
import {applyExploredChord} from '../dist/chord-explorer.js';
import {toggleChordPitch} from '../dist/editor-view.js';
import {writeChordLabel} from '../dist/chord-labels.js';
const add=(p,s,at,notes,staff=0,length=4)=>insertEvent(p,s,cursorAt(at,s,staff),notes.map(n=>spell(n,'Bb')),length).id;
function turnaround(){
 const s=freshSong();s.key='Bb';const p=s.phrases[0];p.clef='grand';p.bars=4;
 const ids=[[60,63,67,70],[60,63,67,69],[60,62,65,69],[60,62,65,69]].map((notes,i)=>add(p,s,i*4,notes));
 p.chords=['Cm7','F9','B♭maj9','B♭maj9'].map((text,bar)=>({bar,beat:0,text}));return {s,p,ids};
}

test('duplicating bass accompaniment across a named turnaround never copies treble chord names',()=>{
 const {s,p}=turnaround(),labels=structuredClone(p.chords);let bass=add(p,s,0,[48,55],1);
 for(let bar=1;bar<4;bar++){
  bass=duplicateEvents(p,s,[bass])[0];assert.deepEqual(p.chords,labels);
  const e=p.events.find(e=>e.id===bass);assert.equal(e.bar,bar);assert.equal(e.staff,1);e.pitches=toggleChordPitch(e.pitches,spell(46,'Bb'));
  assert.deepEqual(p.chords,labels);
 }
 assert.equal((phraseSVG(p,s).match(/class="chord-label"/g)||[]).length,4);validateSong(s);
});
test('ordinary manual notes and pitch edits never infer new stave names',()=>{
 const s=freshSong(),p=s.phrases[0];p.clef='grand';const id=add(p,s,0,[48,51,55],1);
 duplicateEvents(p,s,[id]);p.events[0].pitches=toggleChordPitch(p.events[0].pitches,spell(58,'Bb'));
 assert.deepEqual(p.chords,[]);validateSong(s);
});
test('duplicating or pasting one tone of a named chord does not label the new single note',()=>{
 const {s,p,ids}=turnaround(),labels=structuredClone(p.chords),clip=copyMusic(p,s,[ids[0]],0);
 assert.deepEqual(clip.chords,[]);pasteMusic(p,s,cursorAt(0,s,1),clip);assert.deepEqual(p.chords,labels);
 const single=duplicateEvents(p,s,[ids[0]],0)[0];assert.equal(p.events.find(e=>e.id===single).pitches.length,1);
 assert.equal(p.chords.filter(c=>c.text==='Cm7').length,1);validateSong(s);
});
test('duplicating a whole labelled chord still carries its chosen name',()=>{
 const s=freshSong(),p=s.phrases[0],id=add(p,s,0,[60,64,67]);writeChordLabel(p,{bar:0,beat:0},'My C voicing');duplicateEvents(p,s,[id]);
 assert.deepEqual(p.chords.map(c=>[c.bar,c.text]),[[0,'My C voicing'],[1,'My C voicing']]);validateSong(s);
});
test('an explicitly labelled bass-only chord retains its name when copied',()=>{
 const s=freshSong(),p=s.phrases[0];p.clef='grand';const id=add(p,s,0,[36,40,43],1);writeChordLabel(p,{bar:0,beat:0},'C');duplicateEvents(p,s,[id]);
 assert.deepEqual(p.chords.map(c=>[c.bar,c.text]),[[0,'C'],[1,'C']]);validateSong(s);
});
test('old overlapping labels show only the original name and are consolidated on the next timeline edit',()=>{
 const {s,p}=turnaround();p.chords.push({bar:1,beat:0,text:'Cm7'},{bar:2,beat:0,text:'F9'});
 const before=structuredClone(p.chords),svg=phraseSVG(p,s);assert.equal((svg.match(/class="chord-label"/g)||[]).length,4);assert.deepEqual(p.chords,before);
 add(p,s,0,[48],1);assert.deepEqual(p.chords.map(c=>c.text),['Cm7','F9','B♭maj9','B♭maj9']);validateSong(s);
});
test('builder application replaces all competing labels at its onset with exactly the chosen name',()=>{
 const {s,p,ids}=turnaround();p.chords.push({bar:1,beat:0,text:'Cm7'});const bass=add(p,s,4,[41],1),notes=p.events.find(e=>e.id===bass).pitches.map(midi);
 p.chords.push({bar:1,beat:0,text:'Cm7'});
 applyExploredChord(p,s,ids[1],{notes:[57,60,63,67].map(n=>spell(n,'Bb')),label:'F9'});
 assert.deepEqual(p.chords.filter(c=>c.bar===1),[{bar:1,beat:0,text:'F9'}]);assert.deepEqual(p.events.find(e=>e.id===bass).pitches.map(midi),notes);
 writeChordLabel(p,{bar:1,beat:0},'');assert.deepEqual(p.chords.filter(c=>c.bar===1),[]);validateSong(s);
});
