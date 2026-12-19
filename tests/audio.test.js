import {test} from 'node:test';
import assert from 'node:assert/strict';
import {audition,stop,playback,setPlaybackTempo} from '../dist/audio.js';
import {spell} from '../dist/music.js';
import {freshSong} from '../dist/notebook.js';
import {insertEvent,cursorAt,tieEvents} from '../dist/rhythm.js';
import {prepareProfiles,activeProfile,addProfile,selectProfile} from '../dist/profiles.js';

// Record scheduled piano voices without needing a sound device in Node.
class AudioContext {
  static current;
  constructor(){AudioContext.current=this;this.state='running';this.currentTime=0;this.sampleRate=48000;this.oscillators=[];this.gains=[];this.waiters=[];}
  createGain(){const node={disconnected:false,gain:{value:0,holds:[],targets:[],setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},cancelAndHoldAtTime(at){this.holds.push(at);},setTargetAtTime(value,at,rate){this.targets.push({value,at,rate});}},connect(){},disconnect(){this.disconnected=true;}};this.gains.push(node);return node;}
  createOscillator(){const oscillator={frequency:{value:0},stops:[],connect(){},disconnect(){},start(at){this.startTime=at;},stop(at){this.stops.push(at);}};this.oscillators.push(oscillator);return oscillator;}
  resume(){return new Promise((resolve,reject)=>this.waiters.push({resolve,reject}));}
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
  const pending=audition([spell(60)],{replace:true});stop();ctx.state='running';for(const {resolve} of ctx.waiters.splice(0))resolve();await pending;
  assert.equal(ctx.oscillators.length,before);
});

test('audio schedules only a short buffer and follows repeat passes into the next phrase',async()=>{
  const s=freshSong();s.tempo=60;const p=s.phrases[0];p.bars=3;p.repeat={start:1,end:1};for(let bar=0;bar<3;bar++)insertEvent(p,s,cursorAt(bar*4,s),[spell(60+bar)],1);
  const next=structuredClone(p);next.id='next';next.bars=1;delete next.repeat;next.events=next.events.filter(e=>e.bar===0);
  const ctx=AudioContext.current,start=ctx.oscillators.length;
  await livePlayback(s,[p,next],({advance,pending,events,ended})=>{
   assert.equal(ctx.oscillators.length-start,7);assert.equal(pending.size,1);
   advance(16.08);
   const attacks=ctx.oscillators.slice(start).filter((_,i)=>i%7===0);
   assert.deepEqual(attacks.map(o=>Number(o.startTime.toFixed(2))),[.08,4.08,8.08,12.08,16.08]);
   assert.deepEqual(events.map(e=>e.phrase),[p.id,p.id,p.id,p.id,next.id]);
   assert.equal(ended(),0);advance(20.08);assert.equal(ended(),1);
  });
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
  for(;;){
   const next=[...pending].sort((a,b)=>a[1].at-b[1].at)[0];
   if(!next||next[1].at>time+1e-10)break;
   ctx.currentTime=next[1].at;pending.delete(next[0]);next[1].fn();
  }
  ctx.currentTime=time;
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
  advance(7.08);
  const attacks=ctx.oscillators.slice(before+7).filter((_,i)=>i%7===0&&!ctx.oscillators[before+7+i].stops.includes(undefined));
  assert.deepEqual(attacks.map(o=>Number(o.startTime.toFixed(2))),[3.08,5.08,7.08]);assert.deepEqual(events.map(e=>e.phrase),[p.id,p.id,p.id,'next']);
  const stale=[...pending.values()].map(t=>t.fn);stop();stale.forEach(fn=>fn());advance(20);assert.equal(ended(),0);assert.equal(setPlaybackTempo(80),false);
 });
});

test('finished or cancelled piano partials disconnect their shared gain',async()=>{
 const ctx=AudioContext.current,offset=ctx.gains.length,first=ctx.oscillators.length;
 await audition([spell(60)]);
 const master=ctx.gains[offset],partials=ctx.oscillators.slice(first);
 assert.equal(partials.length,7);assert.equal(master.disconnected,false);
 stop();partials.slice(0,-1).forEach(o=>o.onended());assert.equal(master.disconnected,false);
 partials.at(-1).onended();assert.equal(master.disconnected,true);
 assert.ok(ctx.gains.slice(offset).every(node=>node.disconnected));
});

test('three profile notebooks play independently even if the previous Play was waiting for audio',async()=>{
 const state=prepareProfiles(null),first=state.activeProfile,second=addProfile(state,'Second'),third=addProfile(state,'Third');
 for(const [id,n] of [[first,60],[second,65],[third,72]]){
  const book=selectProfile(state,id,()=>{}),song=freshSong();insertEvent(song.phrases[0],song,cursorAt(0,song),[spell(n)],1);book.songs.music={song};book.active='music';
 }
 const playBook=()=>{const {song}=activeProfile(state).notebook.songs.music;return playback(song,song.phrases,()=>{},()=>{});};
 const ctx=AudioContext.current,before=ctx.oscillators.length;
 ctx.state='suspended';const stale=playBook();
 stop();selectProfile(state,second,()=>{});
 ctx.state='running';await playBook();
 ctx.waiters.shift().reject(Error('Old audio resume failed'));await stale;
 assert.equal(ctx.oscillators.length-before,7);
 assert.ok(Math.abs(ctx.oscillators[before].frequency.value-440*2**((65-69)/12))<.001);
 stop();const cancelled=ctx.oscillators.slice(before);
 selectProfile(state,first,()=>{});await playBook();
 assert.ok(cancelled.every(o=>o.stops.includes(undefined)));
 assert.ok(Math.abs(ctx.oscillators.at(-7).frequency.value-440*2**((60-69)/12))<.001);
 stop();selectProfile(state,third,()=>{});await playBook();
 assert.ok(Math.abs(ctx.oscillators.at(-7).frequency.value-440*2**((72-69)/12))<.001);
 assert.equal(Object.keys(state.profiles).length,3);stop();
});

test('an interrupted context cancels playback without a false end or loop and the next Play resumes cleanly',async()=>{
 const s=freshSong(),p=s.phrases[0],ctx=AudioContext.current;insertEvent(p,s,cursorAt(0,s),[spell(60)],4);
 const original={setTimeout,clearTimeout};let step,ended=0,interrupted=0;
 globalThis.setTimeout=fn=>{step=fn;return 1;};globalThis.clearTimeout=()=>{};
 try{
  await playback(s,[p],()=>{},()=>ended++,{onInterrupt:()=>interrupted++});
  const old=step;ctx.state='interrupted';step();old();
  assert.equal(ended,0);assert.equal(interrupted,1);assert.equal(setPlaybackTempo(90),false);
  ctx.state='running';const first=ctx.oscillators.length;
  await playback(s,[p],()=>{},()=>ended++);
  assert.equal(ctx.oscillators.length-first,7);
 }finally{stop();ctx.state='running';Object.assign(globalThis,original);}
});

test('a late scheduler callback does not end playback ahead of the audio clock',async()=>{
 const s=freshSong(),ctx=AudioContext.current,p=s.phrases[0];s.tempo=60;
 for(let beat=0;beat<4;beat++)insertEvent(p,s,cursorAt(beat,s),[spell(60+beat)],1);
 const original={setTimeout,clearTimeout};let step,ended=0;
 globalThis.setTimeout=fn=>{step=fn;return 1;};globalThis.clearTimeout=()=>{};
 try{
  ctx.currentTime=0;await playback(s,[p],()=>{},()=>ended++);
  step();assert.equal(ended,0);ctx.currentTime=3.5;step();assert.equal(ended,0);
  ctx.currentTime=4.08;step();assert.equal(ended,1);
 }finally{stop();Object.assign(globalThis,original);}
});
