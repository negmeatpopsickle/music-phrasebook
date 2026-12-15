import {playbackPlan,playbackFrame} from './playback-state.js';
import {near} from './rhythm.js';
import {midi} from './music.js';
import {beatClock} from './tempo.js';
let ctx,voices=[],timers=[],generation=0,animation=null,activePlayback=null;
export async function audioReady(){if(!ctx)ctx=new(window.AudioContext||window.webkitAudioContext)();if(ctx.state!=='running')await ctx.resume();return ctx;}
export function stop(){generation++;activePlayback=null;if(animation!=null){cancelAnimationFrame(animation);animation=null;}for(let v of voices){try{v.stop()}catch{}}voices=[];for(let t of timers)clearTimeout(t);timers=[];}
// A local, additive piano voice: a percussive attack and individually decaying partials.
export function piano(n,when=0,duration=.8,volume=.18){
 if(!ctx)return;const t=Math.max(ctx.currentTime,when),freq=440*2**((n-69)/12),len=Math.min(8,Math.max(.15,duration+.35)),partials=[];
 const master=ctx.createGain();master.gain.value=volume;master.connect(ctx.destination);
 [1,.42,.21,.13,.075,.04,.025].forEach((amp,i)=>{
  if(freq*(i+1)>ctx.sampleRate/2)return;
  const osc=ctx.createOscillator(),env=ctx.createGain();osc.type='sine';osc.frequency.value=freq*(i+1)*(1+.00007*i*i);
  env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(amp,t+.004);env.gain.exponentialRampToValueAtTime(Math.max(.0001,amp*.12),t+Math.min(duration,.9/(1+i*.25)));env.gain.exponentialRampToValueAtTime(.0001,t+len);
  if(duration<len-.05)env.gain.setTargetAtTime(.0001,t+duration,.075);
  osc.connect(env);env.connect(master);osc.start(t);osc.stop(t+len+.02);voices.push(osc);partials.push({osc,env,i});
  osc.onended=()=>{voices=voices.filter(v=>v!==osc);osc.disconnect();env.disconnect();};
 });
 return {
  cancel(){for(const {osc} of partials)try{osc.stop();}catch{}},
  retime(end){
   // Hold the current envelope level: changing speed never attacks the note again
   // or changes oscillator frequency. Only its remaining decay/release changes.
   const now=Math.max(ctx.currentTime,t+.004),release=Math.max(now,end);
   for(const {osc,env,i} of partials){
    const gain=env.gain;
    if(gain.cancelAndHoldAtTime)gain.cancelAndHoldAtTime(now);
    else{const level=gain.value;gain.cancelScheduledValues(now);gain.setValueAtTime(Math.max(.0001,level),now);}
    gain.setTargetAtTime(.0001,now,.6/(1+i*.25));gain.setTargetAtTime(.0001,release,.075);
    osc.stop(Math.min(t+8,release+.35)+.02);
   }
  }
 };
}
export async function audition(pitches,{replace=false,enabled=true,selectionCount=0}={}){if(!enabled||selectionCount>1)return;if(replace)stop();const token=generation;await audioReady();if(token!==generation)return;pitches.forEach(p=>piano(midi(p),ctx.currentTime,.9,.16/Math.sqrt(Math.max(1,pitches.length))));}
export function setPlaybackTempo(tempo){
 if(!activePlayback||!Number.isFinite(tempo)||tempo<20||tempo>300)return false;
 activePlayback.clock.setTempo(tempo,ctx.currentTime);activePlayback.schedule();return true;
}
export async function playback(song,phrases,onEvent,onEnd,{onFrame,range}={}){
 stop();const token=generation;await audioReady();if(token!==generation)return;
 const plan=playbackPlan(song,phrases,range),clock=beatClock(song.tempo,ctx.currentTime+.08),notified=new Set();
 const notes=plan.events.filter(e=>!e.tieFrom&&e.pitches.length).map(e=>{
  let end=e.end,next=e,guard=0;
  while(next.tieTo&&guard++<128){next=plan.events.find(n=>n.phrase===e.phrase&&n.tieGroup===e.tieGroup&&n.tieFrom&&near(n.start,end));if(!next)break;end=next.end;}
  return {event:e,start:e.start,end:e.start+(end-e.start)*(e.staccato===true&&!e.tieTo?0.45:0.94),handles:null,when:null};
 });
 const session={clock,revision:0,schedule(){
  for(const timer of timers)clearTimeout(timer);timers=[];
  const revision=++session.revision,now=ctx.currentTime,beat=clock.beatAt(now),current=()=>token===generation&&activePlayback===session&&session.revision===revision;
  for(const note of notes){
   if(note.handles&&note.when>now){note.handles.forEach(v=>v.cancel());note.handles=null;}
   if(note.handles){if(note.end>beat)note.handles.forEach(v=>v.retime(clock.timeAt(note.end)));continue;}
   if(note.end<=beat)continue;
   note.when=Math.max(now,clock.timeAt(note.start));
   note.handles=note.event.pitches.map(n=>piano(midi(n),note.when,Math.max(.001,clock.timeAt(note.end)-note.when),.2/Math.sqrt(note.event.pitches.length)));
  }
  plan.events.forEach((e,index)=>{if(!notified.has(index))timers.push(setTimeout(()=>{if(current()){notified.add(index);onEvent?.(e.phrase,e.id);}},Math.max(0,(clock.timeAt(e.start)-now)*1000)));});
  timers.push(setTimeout(()=>{if(current()){activePlayback=null;onEnd();}},Math.max(0,(clock.timeAt(plan.length)-now)*1000)));
 }};
 activePlayback=session;session.schedule();
 if(onFrame){const frame=()=>{if(token!==generation||activePlayback!==session)return;onFrame(playbackFrame(plan,clock.beatAt(ctx.currentTime)));animation=requestAnimationFrame(frame);};frame();}
}
