import {test} from 'node:test';
import assert from 'node:assert/strict';
import {audition,stop,playback} from '../dist/audio.js';
import {spell} from '../dist/music.js';
import {freshSong} from '../dist/notebook.js';
import {insertEvent,cursorAt} from '../dist/rhythm.js';

// Record scheduled piano voices without needing a sound device in Node.
class AudioContext {
  static current;
  constructor(){AudioContext.current=this;this.state='running';this.currentTime=0;this.sampleRate=48000;this.oscillators=[];this.waiters=[];}
  createGain(){return {gain:{value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){}},connect(){},disconnect(){}};}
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
