import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshSong} from '../dist/notebook.js';
import {spell,validateSong,geometry,fitPhraseSpacing} from '../dist/music.js';
import {insertEvent,cursorAt,tieEvents} from '../dist/rhythm.js';
import {measureLedger,validateRhythm} from '../dist/score-model.js';
import {selectionBox,notesInBox,copyMusic,pasteMusic,clipboardText,parseMusicClipboard} from '../dist/editing.js';
const setup=()=>{const s=freshSong(),p=s.phrases[0];p.bars=1;return[s,p];};
const add=(p,s,at,length=1,notes=[60],staff=0)=>insertEvent(p,s,cursorAt(at,s,staff),notes.map(n=>spell(n)),length).id;

test('drag rectangles select intersecting chord tones, individual written events and separate systems',()=>{
  const targets=[{id:'chord',heads:[{x:100,y:70},{x:100,y:80},{x:110,y:90}]},{id:'next',heads:[{x:160,y:80}]},{id:'bass',heads:[{x:100,y:190}]},{id:'line2',heads:[{x:100,y:370}]}];
  assert.deepEqual(notesInBox(targets,selectionBox({x:90,y:65},{x:170,y:100})),['chord','next']);
  assert.deepEqual(notesInBox(targets,selectionBox({x:170,y:100},{x:90,y:65})),['chord','next']);
  assert.deepEqual(notesInBox(targets,{x:105,y:88,width:10,height:5}),['chord']);
  assert.deepEqual(notesInBox(targets,{x:80,y:60,width:50,height:330}),['chord','bass','line2']);
});
test('copy and paste preserve chords, rests, lyrics, labels, written triplets and internal ties',()=>{
  const [s,p]=setup();p.clef='grand';const ids=[add(p,s,0,1/3,[60,64,67]),add(p,s,1/3,1/3,[60,64,67]),add(p,s,2/3,1/3,[])];tieEvents(p,s,ids.slice(0,2));p.events[0].lyric='Hello';p.chords=[{bar:0,beat:0,text:'Cmaj7'}];
  const before=structuredClone(p),clip=copyMusic(p,s,ids),decoded=parseMusicClipboard(clipboardText(clip));assert.deepEqual(p,before);assert.equal(decoded.span,24);
  const pasted=pasteMusic(p,s,cursorAt(1,s),decoded),events=p.events.filter(e=>pasted.ids.includes(e.id));assert.equal(events.length,3);assert.equal(events[0].beat,1);assert.equal(events[0].lyric,'Hello');assert.deepEqual(events[0].pitches,before.events[0].pitches);assert.equal(events[0].notation.timeModification.actual,3);assert.equal(events[2].pitches.length,0);assert.equal(events[0].tieGroup,events[1].tieGroup);assert.notEqual(events[0].tieGroup,before.events[0].tieGroup);assert.ok(events.every(e=>!ids.includes(e.id)&&!('pasteBatch' in e)));assert.ok(p.chords.some(c=>c.beat===1&&c.text==='Cmaj7'));validateRhythm(p,s);validateSong(s);
});
test('copy one end of a tie or one chord tone pastes just that written note as a new attack',()=>{
  const [s,p]=setup(),a=add(p,s,0,.5,[60,64]),b=add(p,s,.5,.5,[60,64]);tieEvents(p,s,[a,b]);const clip=copyMusic(p,s,[b],1);assert.equal(clip.span,12);assert.equal(clip.events.length,1);assert.equal(clip.events[0].pitches.length,1);assert.ok(!clip.events[0].tieFrom&&!clip.events[0].tieTo);const result=pasteMusic(p,s,cursorAt(1,s),clip);assert.equal(p.events.find(e=>e.id===result.ids[0]).duration,.5);
});
test('pasting inserts a whole block, ripples later notes, ties across bar lines and supports other meters',()=>{
  const [s,p]=setup(),id=add(p,s,0,2,[60,64]);const clip=copyMusic(p,s,[id]);const after=add(p,s,2,1,[67]);p.chords=[{bar:0,beat:2,text:'G'}];pasteMusic(p,s,cursorAt(2,s),clip);assert.equal(p.events.find(e=>e.id===after).bar,1);assert.equal(p.chords[0].bar,1);validateRhythm(p,s);
  const [other,q]=setup();other.time=[3,4];const result=pasteMusic(q,other,cursorAt(2,other),clip);assert.equal(result.end,4);assert.equal(q.bars,2);assert.equal(result.ids.length,2);assert.ok(q.events.some(e=>e.tieTo));validateSong(other);
});
test('copying both hands retains alignment; a single bass selection can paste into the right hand',()=>{
  const [s,p]=setup();p.clef='grand';const a=add(p,s,0,2,[60],0),b=add(p,s,0,1,[48],1);const clip=copyMusic(p,s,[a,b]);const result=pasteMusic(p,s,cursorAt(2,s,1),clip);assert.deepEqual(p.events.filter(e=>result.ids.includes(e.id)).map(e=>[e.staff,e.beat]),[[0,2],[1,2]]);
  const [other,q]=setup();assert.throws(()=>pasteMusic(q,other,cursorAt(0,other),clip),/bass stave/);const bass=copyMusic(p,s,[b]);pasteMusic(q,other,cursorAt(0,other),bass);assert.equal(q.events[0].staff,0);assert.deepEqual(q.events[0].pitches,[spell(48)]);
});
test('paste consumes available empty time and rejects malformed or over-capacity input atomically',()=>{
  const [s,p]=setup(),a=add(p,s,0,1),b=add(p,s,3,1,[64]),clip=copyMusic(p,s,[a]);pasteMusic(p,s,cursorAt(1,s),clip);assert.equal(p.events.find(e=>e.id===b).beat,3);assert.equal(measureLedger(p,s,0).gapTicks,24);
  for(const text of ['hello','PIANO_PHRASE_SELECTION\n{}',clipboardText({...clip,events:[{...clip.events[0],pitches:[{step:0,alter:0}]}]}),clipboardText({...clip,events:[{...clip.events[0],duration:.0001}]})])assert.equal(parseMusicClipboard(text),null);
  p.bars=32;const before=structuredClone(p);assert.throws(()=>pasteMusic(p,s,cursorAt(128,s),clip),/32 bars/);assert.deepEqual(p,before);
});
test('spacing compacts two dense bars to one line without changing the music and round-trips',()=>{
  const [s,p]=setup();p.bars=2;for(let i=0;i<16;i++)add(p,s,i*.5,.5,[60+i%5]);const before=structuredClone(p.events);assert.equal(geometry(p,s,{maxWidth:500}).rows.length,2);p.noteSpacing=fitPhraseSpacing(p,s,500);assert.ok(p.noteSpacing<1&&p.noteSpacing>=.45);assert.equal(geometry(p,s,{maxWidth:500}).rows.length,1);assert.deepEqual(p.events,before);assert.equal(validateSong(JSON.parse(JSON.stringify(s))).phrases[0].noteSpacing,p.noteSpacing);
  p.noteSpacing=1;assert.equal(geometry(p,s,{maxWidth:500}).rows.length,2);p.noteSpacing=.1;assert.throws(()=>validateSong(s),/spacing/);
});
