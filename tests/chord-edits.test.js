import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshSong} from '../dist/notebook.js';
import {spell,phraseSVG,validateSong,geometry} from '../dist/music.js';
import {insertEvent,cursorAt,resizeEvents} from '../dist/rhythm.js';
import {measureLedger,withVisibleGaps,eventTicks} from '../dist/score-model.js';
import {chordPitchAt} from '../dist/editing.js';
const fixed={written:true,ripple:false};
const setup=()=>{const s=freshSong(),p=s.phrases[0];p.clef='grand';p.bars=4;return[s,p];};
const add=(p,s,at,length=1,notes=[60],staff=0)=>insertEvent(p,s,cursorAt(at,s,staff),notes.map(n=>spell(n)),length).id;

test('lengthening separated treble minims consumes automatic rests without moving a later system or the bass',()=>{
  const [s,p]=setup(),ids=[add(p,s,0,2,[61,65,68]),add(p,s,8,2,[61,65,68])];s.key='Db';
  for(let bar=0;bar<4;bar++){for(let i=0;i<3;i++)add(p,s,bar*4+i/3,1/3,[48+i],1);add(p,s,bar*4+1,1,[48],1);add(p,s,bar*4+2,2,[51],1);}
  p.chords=[{bar:0,beat:0,text:'Db'},{bar:2,beat:0,text:'Db'}];const before=structuredClone(p),g=geometry(p,s,{maxWidth:1000});
  resizeEvents(p,s,ids,4,fixed);
  assert.equal(p.bars,4);assert.deepEqual(p.events.filter(e=>!ids.includes(e.id)),before.events.filter(e=>!ids.includes(e.id)));assert.deepEqual(p.chords,before.chords);
  assert.deepEqual(p.events.filter(e=>ids.includes(e.id)).map(e=>[e.bar,e.beat,e.duration]),[[0,0,4],[2,0,4]]);assert.equal(measureLedger(p,s,0).remaining,0);assert.equal(measureLedger(p,s,2).remaining,0);assert.equal(geometry(p,s,{maxWidth:1000}).rows.length,g.rows.length);validateSong(s);
});
test('an in-place duration collision fails atomically instead of shifting or erasing later music',()=>{
  const [s,p]=setup(),a=add(p,s,0,1,[60,64]),b=add(p,s,1,1,[62,65]);p.chords=[{bar:0,beat:1,text:'Dm'}];const before=structuredClone(p);
  assert.throws(()=>resizeEvents(p,s,[a],2,fixed),/rest space/);assert.deepEqual(p,before);
  assert.throws(()=>resizeEvents(p,s,[a,b],2,fixed),/rest space/);assert.deepEqual(p,before);
});
test('shortening a chord leaves following attacks and labels fixed and restores automatic rests',()=>{
  const [s,p]=setup(),a=add(p,s,0,4,[60,64]),b=add(p,s,4,4,[62,65]);p.chords=[{bar:1,beat:0,text:'Dm'}];const next=structuredClone(p.events.find(e=>e.id===b));resizeEvents(p,s,[a],2,fixed);
  assert.deepEqual(p.events.find(e=>e.id===b),next);assert.equal(p.chords[0].bar,1);assert.equal(p.chords[0].beat,0);assert.equal(withVisibleGaps(p,s).events.filter(e=>e.implicitGap&&e.bar===0&&e.staff===0).reduce((n,e)=>n+eventTicks(e),0),48);validateSong(s);
});
test('in-place lengthening across a bar line uses ties without moving later attacks',()=>{
  const [s,p]=setup(),a=add(p,s,3,1,[60,64]),b=add(p,s,8,1,[62]);const next=structuredClone(p.events.find(e=>e.id===b));resizeEvents(p,s,[a],2,fixed);
  const parts=p.events.filter(e=>e.tieGroup);assert.equal(parts.length,2);assert.deepEqual(parts.map(e=>[e.bar,e.beat,e.duration]),[[0,3,1],[1,0,1]]);assert.deepEqual(p.events.find(e=>e.id===b),next);validateSong(s);
});
test('individual chord-tone targeting follows engraved head positions and highlights just that tone',()=>{
  const heads=[{x:100,y:80,pitch:2},{x:112,y:85,pitch:0},{x:100,y:95,pitch:1}];assert.equal(chordPitchAt(heads,{x:112,y:84}),0);assert.equal(chordPitchAt(heads,{x:102,y:94}),1);assert.equal(chordPitchAt([],{x:0,y:0}),null);
  const [s,p]=setup(),id=add(p,s,0,2,[67,60,64]),svg=phraseSVG(p,s,{event:id,events:[id],pitch:2});assert.match(svg,/selected pitch-selection/);assert.equal((svg.match(/head hollow active-pitch/g)||[]).length,1);assert.match(svg,/head hollow active-pitch" data-pitch="2"/);
});
test('automatic rests are full ink and still recalculate as the measure fills',()=>{
  const [s,p]=setup();p.bars=1;add(p,s,0,2);let svg=phraseSVG(p,s);assert.match(svg,/\.implicit-gap\{cursor:pointer\}/);assert.doesNotMatch(svg,/\.implicit-gap\{opacity:/);assert.equal(withVisibleGaps(p,s).events.filter(e=>e.implicitGap&&e.staff===0).reduce((n,e)=>n+eventTicks(e),0),48);
  add(p,s,2,2);assert.equal(withVisibleGaps(p,s).events.filter(e=>e.implicitGap&&e.staff===0).length,0);
});
