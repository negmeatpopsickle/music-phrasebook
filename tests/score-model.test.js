import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshSong} from '../dist/notebook.js';
import {spell,phraseSVG,validateSong,rebar} from '../dist/music.js';
import {insertEvent,cursorAt,endCursor,tieEvents,closeMeasureGaps,resizeEvents,tripletEvents,logicalEvent} from '../dist/rhythm.js';
import {TICKS,eventTicks,measureLedger,checkMeasure,validateRhythm,upgradeRhythm,withVisibleGaps,writtenRhythm} from '../dist/score-model.js';
const setup=()=>{const s=freshSong(),p=s.phrases[0];p.clef='grand';p.bars=1;s.key='Db';return [s,p];};
const add=(p,s,at,d,notes=[48],staff=1)=>insertEvent(p,s,cursorAt(at,s,staff),notes.map(n=>spell(n,'Db')),d);
function opening(p,s){add(p,s,0,2,[61,65,68],0);const a=add(p,s,0,1/3,[50]),b=add(p,s,1/3,1/3,[50]);add(p,s,2/3,1/3,[47]);tieEvents(p,s,[a.id,b.id]);}

test('screenshot rhythm: tied triplet, two crotchets, quaver rest leaves another quaver',()=>{
  const [s,p]=setup();opening(p,s);add(p,s,1,1);add(p,s,2,1,[51]);const rest=add(p,s,3,.5,[]);
  let l=measureLedger(p,s,0,1);assert.equal(l.used,84);assert.equal(l.remaining,12);assert.equal(l.gapTicks,0);assert.equal(checkMeasure(l,s).complete,false);
  assert.deepEqual(endCursor(p,s,1),{bar:0,beat:3.5,staff:1});
  const last=add(p,s,rest.end,.5,[57]);assert.equal(last.end,4);assert.equal(p.bars,1);l=measureLedger(p,s,0,1);assert.equal(l.used,96);assert.equal(checkMeasure(l,s).complete,true);
  assert.deepEqual(p.events.find(e=>e.id===last.id).notation,{type:'eighth',dots:0});validateRhythm(p,s);validateSong(s);
});
test('legacy silent half-beat is visible, preserved until repair, then leaves half a beat',()=>{
  const [s,p]=setup();opening(p,s);add(p,s,1.5,1);add(p,s,2.5,1,[51]);add(p,s,3.5,.5,[]);
  // Old portable files have no explicit written rhythm. Upgrade changes no timing.
  for(const e of p.events)delete e.notation;
  const before=structuredClone(p),positions=p.events.map(e=>[e.id,e.bar,e.beat,e.duration]);upgradeRhythm(p);
  assert.deepEqual(p.events.map(e=>[e.id,e.bar,e.beat,e.duration]),positions);
  let l=measureLedger(p,s,0,1);assert.equal(l.used,84);assert.equal(l.remaining,0);assert.equal(l.gapTicks,12);
  assert.equal(withVisibleGaps(p,s).events.filter(e=>e.internalGap).length,1);assert.match(phraseSVG(p,s),/class="implicit-gap internal-rest"/);
  const right=structuredClone(p.events.filter(e=>e.staff===0));const cursor=closeMeasureGaps(p,s,0,1);
  assert.equal(cursor.beat,3.5);l=measureLedger(p,s,0,1);assert.equal(l.remaining,12);assert.equal(l.gapTicks,0);assert.deepEqual(p.events.filter(e=>e.staff===0),right);assert.equal(p.events.filter(e=>!e.pitches.length).length,1);
  add(p,s,cursor.beat,.5,[57]);assert.equal(checkMeasure(measureLedger(p,s,0,1),s).complete,true);
  // Undo snapshots retain the original absolute timing and explicit rest.
  assert.equal(measureLedger(before,s,0,1).gapTicks,12);
});
test('gap insertion consumes empty time before rippling following music and its labels',()=>{
  const [s,p]=setup();const next=add(p,s,2,1,[60],0);p.chords=[{bar:0,beat:2,text:'C'}];
  add(p,s,1,.5,[62],0);assert.equal(logicalEvent(p,s,next.id).at,48);assert.equal(p.chords[0].beat,2);
  add(p,s,1.5,1,[64],0);assert.equal(logicalEvent(p,s,next.id).at,60);assert.equal(p.chords[0].beat,2.5);validateRhythm(p,s);
});
test('a rest-led final triplet survives save, reload, resizing and independent-hand checks',()=>{
  const [s,p]=setup();opening(p,s);add(p,s,1,1);add(p,s,2,1,[51]);const ids=[add(p,s,3,.5,[]).id,add(p,s,3.5,.5,[57]).id,add(p,s,4,.5,[48]).id];tripletEvents(p,s,ids);
  const restored=validateSong(JSON.parse(JSON.stringify(s))),q=restored.phrases[0];validateRhythm(q,restored);assert.equal(checkMeasure(measureLedger(q,restored,0,1),restored).complete,true);
  assert.equal(q.events.filter(e=>e.notation.timeModification).length,6);assert.equal(q.events.find(e=>e.id===ids[0]).pitches.length,0);
  resizeEvents(q,restored,[ids[2]],2/3);validateRhythm(q,restored);assert.equal(q.bars,2);const rebared=rebar(restored,[6,8]);validateRhythm(rebared.phrases[0],rebared);
});
test('written/performed mismatch, overlaps and overfilled measures are rejected',()=>{
  const [s,p]=setup();add(p,s,0,1);p.events[0].notation=writtenRhythm(.5);assert.throws(()=>eventTicks(p.events[0]),/disagree/);
  p.events[0].notation=writtenRhythm(1);p.events.push({...structuredClone(p.events[0]),id:'overlap',beat:.5});assert.throws(()=>validateRhythm(p,s),/overlaps/);
  p.events.pop();p.events[0].beat=3.5;assert.throws(()=>validateRhythm(p,s),/exceeds/);
});
test('dotted and triplet rests agree with native engine in simple and compound meters',()=>{
  for(const time of [[4,4],[3,4],[6,8],[5,8],[3,16]]){const [s,p]=setup();s.time=time;let at=0;const end=time[0]*4/time[1];while(at+1/3<=end+1e-6)at=add(p,s,at,1/3,[]).end;validateRhythm(p,s);assert.equal(measureLedger(p,s,0,1).end,Math.round(at*TICKS));}
  const [s,p]=setup();add(p,s,0,1.5,[]);add(p,s,1.5,.75);assert.equal(checkMeasure(measureLedger(p,s,0,1),s).used,54);
});
test('rejected insertion leaves the original score and written values untouched',()=>{
  const [s,p]=setup();p.bars=32;add(p,s,127,1);const before=structuredClone(p);assert.throws(()=>add(p,s,127,.5),/32 bars/);assert.deepEqual(p,before);
});
