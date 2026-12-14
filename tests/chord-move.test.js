import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chordMoveItems,chordDropPosition,moveChord,nextOpenBeat} from '../dist/chord-move.js';
import {freshSong} from '../dist/notebook.js';
import {insertEvent,cursorAt,logicalEvent} from '../dist/rhythm.js';
import {spell,validateSong,geometry,midi} from '../dist/music.js';
import {insertionPosition} from '../dist/insertion.js';
const setup=()=>{const s=freshSong(),p=s.phrases[0];p.clef='grand';p.bars=2;return [s,p];};
const add=(p,s,at,length=1,staff=0,notes=[60,64,67])=>insertEvent(p,s,cursorAt(at,s,staff),notes.map(n=>spell(n)),length).id;

test('dragging a labelled chord keeps its pitches, duration and text and leaves other music in place',()=>{
 const [s,p]=setup(),id=add(p,s,0),other=add(p,s,3,1,0,[62]);p.chords=[{bar:0,beat:0,text:'C'},{bar:0,beat:3,text:'Dm'}];
 p.events.find(e=>e.id===id).lyric='Hello';const untouched=structuredClone(p.events.find(e=>e.id===other));
 moveChord(p,s,id,{bar:0,beat:2});const moved=p.events.find(e=>e.id===id);
 assert.deepEqual(moved.pitches.map(midi),[60,64,67]);assert.equal(moved.duration,1);assert.equal(moved.beat,2);assert.equal(moved.lyric,'Hello');
 assert.deepEqual(p.events.find(e=>e.id===other),untouched);assert.deepEqual(p.chords.map(c=>[c.beat,c.text]),[[2,'C'],[3,'Dm']]);validateSong(s);
});
test('a labelled voicing split over both staves moves together, with independent bass untouched',()=>{
 const [s,p]=setup(),high=add(p,s,0),low=add(p,s,0,1,1,[48]),bass=add(p,s,3,1,1,[50]);p.chords=[{bar:0,beat:0,text:'C'}];
 assert.equal(chordMoveItems(p,s,high).length,2);moveChord(p,s,low,{bar:0,beat:1});
 for(const id of [high,low])assert.equal(p.events.find(e=>e.id===id).beat,1);
 assert.equal(p.events.find(e=>e.id===bass).beat,3);assert.equal(p.chords[0].beat,1);validateSong(s);
});
test('moving an independent bass note keeps a treble chord and its label in place',()=>{
 const [s,p]=setup(),treble=add(p,s,0,2),bass=add(p,s,0,1,1,[48]);p.chords=[{bar:0,beat:0,text:'C'}];
 moveChord(p,s,bass,{bar:0,beat:2});assert.equal(p.events.find(e=>e.id===treble).beat,0);assert.equal(p.chords[0].beat,0);validateSong(s);
});
test('overlaps, occupied chord labels and moving beyond either phrase limit reject atomically',()=>{
 const [s,p]=setup(),id=add(p,s,0),other=add(p,s,2);p.chords=[{bar:0,beat:0,text:'C'},{bar:0,beat:1,text:'G'}];const before=structuredClone(p);
 for(const target of [{bar:0,beat:2},{bar:0,beat:1},{bar:-1,beat:0},{bar:32,beat:0}]){assert.throws(()=>moveChord(p,s,id,target));assert.deepEqual(p,before);}
 assert.ok(other);
});
test('crossing a bar line preserves the complete held chord and rebuilds its ties',()=>{
 const [s,p]=setup(),id=add(p,s,2,2);p.chords=[{bar:0,beat:2,text:'C'}];moveChord(p,s,id,{bar:0,beat:3});
 const chord=logicalEvent(p,s,id);assert.equal(chord.at/24,3);assert.equal(chord.length/24,2);assert.equal(chord.ids.length,2);
 assert.deepEqual(p.events.map(e=>e.pitches.map(midi)),[[60,64,67],[60,64,67]]);assert.ok(p.events[0].tieTo);assert.ok(p.events[1].tieFrom);validateSong(s);
 moveChord(p,s,p.events[1].id,{bar:1,beat:1});assert.equal(logicalEvent(p,s,id).at/24,4);assert.equal(logicalEvent(p,s,id).length/24,2);validateSong(s);
});
test('drop positions follow the note subdivision and preserve the original stave',()=>{
 const [s,p]=setup(),g=geometry(p,s),at=insertionPosition(g,p,s,{bar:0,beat:2.5,staff:0}),point={x:at.x,y:g.rows[0].staffTops[0]+20};
 assert.equal(chordDropPosition(g,p,s,point,{duration:.5,staff:1}).beat,2.5);assert.equal(chordDropPosition(g,p,s,point,{duration:.5,staff:1}).staff,1);
 assert.ok(Number.isInteger(chordDropPosition(g,p,s,point,{duration:1,staff:0}).beat));
});
test('builder cursor advances through occupied time in both visible staves, without editing it',()=>{
 const [s,p]=setup();add(p,s,0);add(p,s,1,1);add(p,s,2,1,1,[48]);const before=structuredClone(p);
 assert.equal(nextOpenBeat(p,s,1),3);assert.deepEqual(p,before);
 p.clef='treble';assert.equal(nextOpenBeat(p,s,1),2);assert.equal(nextOpenBeat(p,s,7),7);
});
