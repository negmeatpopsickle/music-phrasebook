import {test} from 'node:test';
import assert from 'node:assert/strict';
import {audition,stop,playback,setPlaybackTempo} from '../dist/audio.js';
import {spell} from '../dist/music.js';
import {freshSong} from '../dist/notebook.js';
import {insertEvent,cursorAt,tieEvents} from '../dist/rhythm.js';

// Record scheduled piano voices without needing a sound device in Node.
class AudioContext {
  static current;
  constructor(){AudioContext.current=this;this.state='running';this.currentTime=0;this.sampleRate=48000;this.oscillators=[];this.waiters=[];}
  createGain(){return {gain:{value:0,holds:[],targets:[],setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},cancelAndHoldAtTime(at){this.holds.push(at);},setTargetAtTime(value,at,rate){this.targets.push({value,at,rate});}},connect(){},disconnect(){}};}
  createOscillator(){const oscillator={frequency:{value:0},stops:[],connect(){},disconnect(){},start(at){this.startTime=at;},stop(at){this.stops.push(at);}};this.oscillators.push(oscillator);return oscillator;}
  resume(){return new Promise(resolve=>this.waiters.push(resolve));}
}
globalThis.window={AudioContext};

test('selection preview plays every chord pitch and replaces the previous sound for an individual tone',async()=>{
  await audition([60,64,67].map(n=>spell(n)),{replace:true});
  const ctx=AudioContext.current,first=ctx.oscillators.slice();
  assert.equal(first.length,21);
  for(const [index,n] of [60,64,67].entries())assert.ok(Math.abs(first[index*7].frequency.value-440*2**((n-69)/12))<.001);
  await audition([spell(64)],{replace:true});
  assert.ok(first.every(o=>o.stops.includes(undefined)));
  const latest=ctx.oscillators.slice(first.length);assert.equal(latest.length,7);assert.ok(Math.abs(latest[0].frequency.value-329.6275569)<.001);stop();
});
test('stopping a pending audio preview prevents it sounding after the audio context resumes',async()=>{
  const ctx=AudioContext.current;ctx.state='suspended';const before=ctx.oscillators.length;
  const pending=audition([spell(60)],{replace:true});stop();ctx.state='running';for(const resolve of ctx.waiters.splice(0))resolve();await pending;
  assert.equal(ctx.oscillators.length,before);
});

test('audio and visual callbacks schedule both repeat passes and continue to the next phrase',async()=>{
  const s=freshSong();s.tempo=60;const p=s.phrases[0];p.bars=3;p.repeat={start:1,end:1};for(let bar=0;bar<3;bar++)insertEvent(p,s,cursorAt(bar*4,s),[spell(60+bar)],1);
  const next=structuredClone(p);next.id='next';next.bars=1;delete next.repeat;next.events=next.events.filter(e=>e.bar===0);
  const ctx=AudioContext.current,start=ctx.oscillators.length,scheduled=[],realTimeout=globalThis.setTimeout;globalThis.setTimeout=(fn,ms)=>{scheduled.push({fn,ms});return 0;};
  try{await playback(s,[p,next],()=>{},()=>{});const attacks=ctx.oscillators.slice(start).filter((_,i)=>i%7===0);assert.deepEqual(attacks.map(o=>Number(o.startTime.toFixed(2))),[.08,4.08,8.08,12.08,16.08]);assert.deepEqual(scheduled.map(t=>Math.round(t.ms)),[80,4080,8080,12080,16080,20080]);}
  finally{stop();globalThis.setTimeout=realTimeout;}
});


test('muted automatic previews do not sound or interrupt existing voices; explicit Hear still works',async()=>{
  const ctx=AudioContext.current,before=ctx.oscillators.length;
  await audition([spell(60)],{enabled:false});
  assert.equal(ctx.oscillators.length,before);
  await audition([spell(64)],{replace:true});
  const sounding=ctx.oscillators.slice(before),stops=sounding.map(o=>o.stops.length);
  for(const pitches of [[60],[60,64,67],[67]])await audition(pitches.map(n=>spell(n)),{enabled:false,replace:true});
  assert.equal(ctx.oscillators.length,before+7);
  assert.deepEqual(sounding.map(o=>o.stops.length),stops);
  await audition([spell(67)],{enabled:true,replace:true});
  assert.equal(ctx.oscillators.length,before+14);
  assert.ok(sounding.every(o=>o.stops.includes(undefined)));stop();
});

test('automatic previews stay silent for multiple selections while one chord and explicit playback still sound',async()=>{
 const ctx=AudioContext.current,start=ctx.oscillators.length;
 for(const selectionCount of [2,3,12])await audition([60,64,67,65,69,72].map(n=>spell(n)),{enabled:true,replace:true,selectionCount});assert.equal(ctx.oscillators.length,start);
 await audition([60,64,67].map(n=>spell(n)),{enabled:true,replace:true,selectionCount:1});assert.equal(ctx.oscillators.length,start+21);stop();
 const s=freshSong(),p=s.phrases[0];insertEvent(p,s,cursorAt(0,s),[60,64,67].map(n=>spell(n)),1);insertEvent(p,s,cursorAt(1,s),[65,69,72].map(n=>spell(n)),1);
 const beforePlay=ctx.oscillators.length,realTimeout=globalThis.setTimeout;globalThis.setTimeout=()=>0;
 try{await playback(s,[p],()=>{},()=>{});assert.equal(ctx.oscillators.length,beforePlay+42);const attacks=ctx.oscillators.slice(beforePlay).filter((_,i)=>i%7===0);assert.ok(attacks[3].startTime>attacks[0].startTime);}
 finally{stop();globalThis.setTimeout=realTimeout;}
});

// A deterministic audio clock exercises scheduled notes, animation and callbacks
// together. No wall-clock waits or sound device are needed.
async function livePlayback(song,phrases,run,range){
 const ctx=AudioContext.current,original={setTimeout,clearTimeout,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame};
 const pending=new Map(),frames=new Map(),events=[],visual=[];let serial=0,ended=0;ctx.currentTime=0;
 globalThis.setTimeout=(fn,ms)=>{const id=++serial;pending.set(id,{fn,at:ctx.currentTime+ms/1000});return id;};
 globalThis.clearTimeout=id=>pending.delete(id);
 globalThis.requestAnimationFrame=fn=>{const id=++serial;frames.set(id,fn);return id;};globalThis.cancelAnimationFrame=id=>frames.delete(id);
 const advance=time=>{
  ctx.currentTime=time;
  for(const [id,timer] of [...pending].sort((a,b)=>a[1].at-b[1].at))if(timer.at<=time+1e-10&&pending.has(id)){pending.delete(id);timer.fn();}
  const queued=[...frames.values()];frames.clear();queued.forEach(fn=>fn());
 };
 try{await playback(song,phrases,(phrase,id)=>events.push({phrase,id}),()=>ended++,{range,onFrame:frame=>visual.push(frame)});await run({ctx,advance,pending,events,visual,ended:()=>ended});}
 finally{stop();Object.assign(globalThis,original);}
}
const closeTo=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,`${actual} != ${expected}`);

test('live speed changes preserve held notes, retime future notes and keep the cursor and end callback in sync',async()=>{
 const s=freshSong();s.tempo=60;const p=s.phrases[0];
 const ids=[0,1,2].map(beat=>insertEvent(p,s,cursorAt(beat,s),[spell(60+beat)],1).id),before=AudioContext.current.oscillators.length;
 await livePlayback(s,[p],({ctx,advance,pending,events,visual,ended})=>{
  const original=ctx.oscillators.slice(before),held=original.slice(0,7),future=original.slice(7);
  advance(.58);assert.equal(events[0].id,ids[0]);const stale=[...pending.values()].map(t=>t.fn);
  assert.equal(setPlaybackTempo(120),true);
  assert.ok(held.every(o=>!o.stops.includes(undefined)));assert.ok(future.every(o=>o.stops.includes(undefined)));
  assert.equal(ctx.oscillators.slice(before).filter(o=>o.startTime===.08).length,held.length);
  closeTo(held[0].stops.at(-1),1.17);
  const faster=ctx.oscillators.slice(before+original.length);closeTo(faster[0].startTime,.83);closeTo(faster[7].startTime,1.33);
  stale.forEach(fn=>fn());assert.equal(events.length,1);assert.equal(ended(),0);
  advance(1.08);closeTo(visual.at(-1).beat,1.5);assert.deepEqual(events.map(e=>e.id),ids.slice(0,2));
  const second=faster.slice(0,7),secondFrequency=second[0].frequency.value;
  assert.equal(setPlaybackTempo(30),true);assert.ok(second.every(o=>!o.stops.includes(undefined)));assert.equal(second[0].frequency.value,secondFrequency);
  closeTo(ctx.oscillators.at(-7).startTime,2.08);
  advance(2.33);assert.deepEqual(events.map(e=>e.id),ids);assert.equal(ended(),0);
  advance(6.08);assert.equal(ended(),1);assert.equal(setPlaybackTempo(90),false);
 });
});

test('tied notes in a clipped passage keep one attack when the tempo changes',async()=>{
 const s=freshSong();s.tempo=60;const p=s.phrases[0];p.bars=2;
 const ids=[0,4].map(beat=>insertEvent(p,s,cursorAt(beat,s),[spell(60)],4).id);tieEvents(p,s,ids);
 const before=AudioContext.current.oscillators.length;
 await livePlayback(s,[p],({ctx,advance,ended})=>{
  assert.equal(ctx.oscillators.length-before,7);advance(2.08);setPlaybackTempo(120);
  assert.equal(ctx.oscillators.length-before,7);closeTo(ctx.oscillators[before].stops.at(-1),3.8);
  advance(3.57);assert.equal(ended(),0);advance(3.58);assert.equal(ended(),1);
 },{phrase:p.id,from:1,to:6});
});

test('repeat passes and following phrases retain their order after live tempo changes; Stop cancels the retimed run',async()=>{
 const s=freshSong();s.tempo=60;const p=s.phrases[0];p.bars=2;p.repeat={start:0,end:0};
 for(let bar=0;bar<2;bar++)insertEvent(p,s,cursorAt(bar*4,s),[spell(60+bar)],1);
 const next=structuredClone(p);next.id='next';next.bars=1;delete next.repeat;next.events=next.events.filter(e=>e.bar===0);
 const before=AudioContext.current.oscillators.length;
 await livePlayback(s,[p,next],({ctx,advance,pending,events,ended})=>{
  advance(2.08);setPlaybackTempo(120);
  const attacks=ctx.oscillators.slice(before+28).filter((_,i)=>i%7===0);
  assert.deepEqual(attacks.map(o=>Number(o.startTime.toFixed(2))),[3.08,5.08,7.08]);
  advance(7.08);assert.deepEqual(events.map(e=>e.phrase),[p.id,p.id,p.id,'next']);
  const stale=[...pending.values()].map(t=>t.fn);stop();stale.forEach(fn=>fn());advance(20);assert.equal(ended(),0);assert.equal(setPlaybackTempo(80),false);
 });
});
