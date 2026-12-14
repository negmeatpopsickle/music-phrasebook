import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshSong} from '../dist/notebook.js';
import {midi,spell,geometry,staffAtPoint,pointToNote,validateSong} from '../dist/music.js';
import {insertEvent,cursorAt} from '../dist/rhythm.js';
import {toggleChordPitch,pianoEditNotes} from '../dist/editor-view.js';
import {snapInsertion,insertionPosition,insertionAtPoint,insertionStops,insertRest} from '../dist/insertion.js';
const setup=()=>{const s=freshSong(),p=s.phrases[0];p.clef='grand';p.bars=4;return[s,p];};
const add=(p,s,at,length=1,notes=[60],staff=0)=>insertEvent(p,s,cursorAt(at,s,staff),notes.map(n=>spell(n)),length).id;

test('editing a selected chord toggles chromatic pitches without changing rhythm or later music',()=>{
  const [s,p]=setup(),id=add(p,s,0,2,[60,64,67]),later=add(p,s,8,2,[62,65,69]),e=p.events.find(e=>e.id===id),before=structuredClone(p);e.pitches=toggleChordPitch(e.pitches,spell(61,'Db'));assert.deepEqual(e.pitches.map(midi),[60,64,67,61]);e.pitches=toggleChordPitch(e.pitches,spell(64));assert.deepEqual(e.pitches.map(midi),[60,67,61]);
  assert.deepEqual(p.events.find(e=>e.id===later),before.events.find(e=>e.id===later));assert.deepEqual({...e,pitches:before.events[0].pitches},before.events[0]);assert.equal(p.bars,4);validateSong(s);
});
test('chord keys and an individually selected tone use independent copies of the saved pitches',()=>{
  const pitches=[60,64,67].map(n=>spell(n)),all=pianoEditNotes(pitches),one=pianoEditNotes(pitches,1);assert.deepEqual(all.map(midi),[60,64,67]);assert.deepEqual(one.map(midi),[64]);all[0].alter=1;assert.equal(midi(pitches[0]),60);assert.throws(()=>toggleChordPitch(one,spell(64)),/at least one note/);assert.deepEqual(one.map(midi),[64]);
});
test('each treble and bass stave remains targetable across wrapped systems with large ledger extents',()=>{
  const [s,p]=setup();for(let i=0;i<32;i++)add(p,s,i*.5,.5,[28+i%3],1);add(p,s,0,2,[84,88,91],0);const g=geometry(p,s,{maxWidth:650});assert.ok(g.rows.length>1);
  for(const row of g.rows)for(const [staff,top] of row.staffTops.entries())for(const offset of [5,20,35]){assert.deepEqual(staffAtPoint(g,top+offset),{row,staff});assert.equal(pointToNote(g,p,s,row.bars[0].x+25,top+offset).staff,staff);}
});
test('a deliberate treble target stays in the chosen later bar despite earlier unfinished bars',()=>{
  const [s,p]=setup();add(p,s,0,2,[60,64,67]);for(let i=0;i<32;i++)add(p,s,i*.5,.5,[48+i%3],1);const g=geometry(p,s,{maxWidth:650}),at={bar:2,beat:2,staff:0},pos=insertionPosition(g,p,s,at);
  assert.deepEqual(insertionAtPoint(g,p,s,pos.x,pos.y+20),at);assert.deepEqual(snapInsertion(p,s,at),at);const before=structuredClone(p.events);insertRest(p,s,at,1);assert.equal(p.events.at(-1).bar,2);assert.equal(p.events.at(-1).beat,2);assert.deepEqual(p.events.filter(e=>before.some(n=>n.id===e.id)),before);validateSong(s);
});
test('empty rest space offers distinct beat targets while held notes retain boundary-only targets',()=>{
  const [s,p]=setup();p.bars=2;const g=geometry(p,s),positions=[];assert.deepEqual(insertionStops(p,s,0,0),[0,24,48,72,96]);
  for(let beat=0;beat<4;beat++){const at={bar:0,beat,staff:0},pos=insertionPosition(g,p,s,at);positions.push(pos.x);assert.deepEqual(insertionAtPoint(g,p,s,pos.x,pos.y+20),at);}assert.ok(positions.every((x,i)=>!i||x>positions[i-1]));
  add(p,s,0,4);assert.deepEqual(insertionStops(p,s,0,0),[0,96]);
});
