import {test} from 'node:test';
import assert from 'node:assert/strict';
import {playbackPlan,playbackFrame,selectedRange,selectedPlayback} from '../dist/playback-state.js';
import {pianoViewport,WHITE_KEYS,pianoOverview} from '../dist/piano-range.js';
import {freshSong} from '../dist/notebook.js';
import {insertEvent,cursorAt,selectedItems} from '../dist/rhythm.js';
import {spell,phraseSVG} from '../dist/music.js';
const setup=()=>{const s=freshSong(),p=s.phrases[0];p.clef='grand';p.bars=2;return[s,p];};
const add=(p,s,at,length,staff,n=60)=>insertEvent(p,s,cursorAt(at,s,staff),[spell(n)],length).id;

test('visual playback retains held right-hand notes while successive left-hand notes sound',()=>{
 const [s,p]=setup(),right=add(p,s,0,4,0),left=add(p,s,0,1,1,48),next=add(p,s,1,1,1,50),plan=playbackPlan(s,[p]);
 assert.deepEqual(new Set(playbackFrame(plan,.5).events),new Set([right,left]));
 assert.deepEqual(new Set(playbackFrame(plan,1.5).events),new Set([right,next]));
 assert.deepEqual(playbackFrame(plan,2.5).events,[right]);assert.equal(playbackFrame(plan,8),null);
 const svg=phraseSVG(p,s,null,playbackFrame(plan,.5));assert.equal((svg.match(/note sounding/g)||[]).length,2);
});
test('a selected passage plays both hands, clips sustained notes and keeps exact triplet boundaries',()=>{
 const [s,p]=setup();add(p,s,0,4,0);const a=add(p,s,3,1/3,1,48),b=add(p,s,3+1/3,1/3,1,50);add(p,s,3+2/3,1/3,1,52);
 const items=selectedItems(p,s,[a,b],{written:true}),range=selectedRange(p,s,items),plan=playbackPlan(s,[p],range);
 assert.equal(range.from,3);assert.ok(Math.abs(range.to-(3+2/3))<1e-8);assert.ok(Math.abs(plan.length-2/3)<1e-8);
 assert.equal(plan.events.length,3);assert.equal(plan.events[0].start,0);assert.equal(Boolean(plan.events[0].tieFrom),false);
 assert.equal(playbackFrame(plan,.1).bar,0);assert.ok(Math.abs(playbackFrame(plan,.1).beat-3.1)<1e-8);assert.equal(playbackFrame(plan,.1).events.length,2);
});
test('a playing cursor follows written bar repeats and advances across phrases',()=>{
 const [s,p]=setup();p.repeat={start:0,end:0};add(p,s,0,1,0);const next=structuredClone(p);next.id='next';delete next.repeat;
 const plan=playbackPlan(s,[p,next]);assert.equal(plan.length,20);
 assert.deepEqual([.2,4.2,8.2,12.2,16.2].map(t=>[playbackFrame(plan,t).phrase,playbackFrame(plan,t).bar]),[[p.id,0],[p.id,0],[p.id,1],['next',0],['next',1]]);
 const partial=playbackPlan(s,[p],{phrase:p.id,from:3,to:5});assert.equal(partial.length,2);assert.equal(playbackFrame(partial,.5).bar,0);assert.equal(playbackFrame(partial,1.5).bar,1);
});
test('88-key overview reaches both piano limits and accurately represents a partial viewport',()=>{
 assert.equal(WHITE_KEYS.length,52);assert.equal(WHITE_KEYS[0],21);assert.equal(WHITE_KEYS.at(-1),108);
 assert.deepEqual(pianoViewport(0,150,520),{left:0,size:150/520,value:0});const end=pianoViewport(10000,150,520);assert.equal(end.value,1000);assert.ok(Math.abs(end.left+end.size-1)<1e-9);
 assert.deepEqual(pianoViewport(10,600,520),{left:0,size:1,value:0});
 const svg=pianoOverview();assert.equal((svg.match(/<rect /g)||[]).length,89); // 88 keys + viewport
});

test('selected playback excludes unselected chords and the other hand, preserving lengths and gaps',()=>{
 const [s,p]=setup(),a=add(p,s,1,.5,0),b=add(p,s,3,1,0,67);
 add(p,s,0,4,1,48);add(p,s,2,.5,0,64);
 const before=structuredClone(s),range=selectedPlayback(p,s,selectedItems(p,s,[b,a],{written:true})),plan=playbackPlan(s,[p],range);
 assert.deepEqual(plan.events.map(e=>e.id),[a,b]);assert.equal(plan.length,3);
 assert.deepEqual(plan.events.map(e=>[e.start,e.end]),[[0,.5],[2,3]]);
 assert.deepEqual(playbackFrame(plan,1).events,[]);assert.deepEqual(s,before);
 assert.equal(selectedPlayback(p,s,[]),null);
});

test('an individual chord tone plays alone and an isolated tied continuation starts a fresh attack',()=>{
 const [s,p]=setup(),id=add(p,s,3,2,0),first=p.events.find(e=>e.id===id);
 first.pitches=[spell(60),spell(64),spell(67)];const continuation=p.events.find(e=>e.tieFrom);continuation.pitches=structuredClone(first.pitches);
 const range=selectedPlayback(p,s,selectedItems(p,s,[continuation.id],{written:true}),1),plan=playbackPlan(s,[p],range);
 assert.equal(plan.events.length,1);assert.deepEqual(plan.events[0].pitches,[spell(64)]);
 assert.equal(Boolean(plan.events[0].tieFrom),false);assert.equal(plan.events[0].tieTo,false);assert.equal(plan.length,1);
 const joined=playbackPlan(s,[p],selectedPlayback(p,s,selectedItems(p,s,[first.id,continuation.id],{written:true})));
 assert.equal(joined.events[0].tieTo,true);assert.equal(joined.events[1].tieFrom,true);assert.equal(joined.length,2);
});

test('cursor playback starts both staves at the cursor and clips earlier sustains',async()=>{
 const {cursorPlayback}=await import('../dist/playback-state.js');
 const [s,p]=setup();add(p,s,0,4,0);const bass=add(p,s,2,1,1,48);add(p,s,4,1,0,67);
 const range=cursorPlayback(p,s,{bar:0,beat:2}),plan=playbackPlan(s,[p],range);
 assert.equal(plan.length,6);assert.equal(plan.events[0].start,0);assert.equal(plan.events[0].end,2);assert.equal(Boolean(plan.events[0].tieFrom),false);
 assert.ok(plan.events.some(e=>e.id===bass&&e.start===0));assert.equal(playbackFrame(plan,.5).beat,2.5);
 assert.equal(cursorPlayback(p,s,{bar:0,beat:0}),null);assert.equal(cursorPlayback(p,s,{bar:2,beat:0}).from,8);
});
test('cursor playback follows later repeat signs while explicit selections keep their own range',async()=>{
 const {cursorPlayback}=await import('../dist/playback-state.js');
 const [s,p]=setup();p.repeat={start:0,end:1};for(let bar=0;bar<2;bar++)add(p,s,bar*4,1,0);
 const plan=playbackPlan(s,[p],cursorPlayback(p,s,{bar:1,beat:0}));assert.equal(plan.length,12);
 assert.deepEqual([.2,4.2,8.2].map(t=>playbackFrame(plan,t).bar),[1,0,1]);
 const selected=selectedPlayback(p,s,selectedItems(p,s,[p.events[0].id],{written:true}));assert.equal(playbackPlan(s,[p],selected).length,1);
});


test('piano keys display exactly the sounding chord in playback and restore the editable selection afterwards',async()=>{
 const {highlightedPianoKeys}=await import('../dist/piano-range.js');
 const selection=[60,64,67],sounding=[62,65,69,69];
 assert.deepEqual([...highlightedPianoKeys(selection,sounding,false)],selection);
 assert.deepEqual([...highlightedPianoKeys(selection,sounding,true)],[62,65,69]);
 assert.deepEqual([...highlightedPianoKeys(selection,[],true)],[]);
 assert.deepEqual([...highlightedPianoKeys(selection,[],false)],selection);
});
