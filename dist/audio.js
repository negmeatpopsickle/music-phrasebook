import {playbackPlan,playbackFrame} from './playback-state.js';
import {near} from './rhythm.js';
import {midi} from './music.js';
import {beatClock} from './tempo.js';
let ctx,voices=new Set(),timer=null,generation=0,animation=null,activePlayback=null;
// Keep a short buffer on the audio thread, rather than allocating every
// oscillator for a whole song on the UI thread (especially on older tablets).
const LOOKAHEAD=2.5,TICK_MS=80;
export async function audioReady(){
 if(!ctx||ctx.state==='closed')ctx=new(window.AudioContext||window.webkitAudioContext)();
 const context=ctx;
 if(context.state!=='running'){
  let timeout;
  try{await Promise.race([context.resume(),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Audio did not resume.')),3000);})]);}
  finally{clearTimeout(timeout);}
  if(context.state!=='running')throw Error('Audio is unavailable.');
 }
 return context;
}
function clearTransport(){
 if(timer!=null){clearTimeout(timer);timer=null;}
 if(animation!=null){cancelAnimationFrame(animation);animation=null;}
 activePlayback=null;
}
export function stop(){generation++;clearTransport();for(const voice of voices){try{voice.stop();}catch{}}voices.clear();}
async function readyFor(token){
 try{const context=await audioReady();return token===generation?context:null;}
 catch(error){if(token===generation)throw error;return null;}
}
// A local, additive piano voice: a percussive attack and individually decaying partials.
export function piano(n,when=0,duration=.8,volume=.18){
 if(!ctx||ctx.state!=='running')return;const context=ctx,t=Math.max(context.currentTime,when),freq=440*2**((n-69)/12),len=Math.min(8,Math.max(.15,duration+.35)),partials=[];
 const master=context.createGain();master.gain.value=volume;master.connect(context.destination);let remaining=0;
 [1,.42,.21,.13,.075,.04,.025].forEach((amp,i)=>{
  if(freq*(i+1)>context.sampleRate/2)return;
  const osc=context.createOscillator(),env=context.createGain();osc.type='sine';osc.frequency.value=freq*(i+1)*(1+.00007*i*i);
  env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(amp,t+.004);env.gain.exponentialRampToValueAtTime(Math.max(.0001,amp*.12),t+Math.min(duration,.9/(1+i*.25)));env.gain.exponentialRampToValueAtTime(.0001,t+len);
  if(duration<len-.05)env.gain.setTargetAtTime(.0001,t+duration,.075);
  osc.connect(env);env.connect(master);osc.start(t);osc.stop(t+len+.02);voices.add(osc);remaining++;partials.push({osc,env,i});
  osc.onended=()=>{voices.delete(osc);osc.disconnect();env.disconnect();if(--remaining===0)master.disconnect();};
 });
 if(!remaining)master.disconnect();
 return {
  cancel(){for(const {osc} of partials)try{osc.stop();}catch{}},
  retime(end){
   // Hold the current envelope level: changing speed never attacks the note again
   // or changes oscillator frequency. Only its remaining decay/release changes.
   const now=Math.max(context.currentTime,t+.004),release=Math.max(now,end);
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
export async function audition(pitches,{replace=false,enabled=true,selectionCount=0}={}){if(!enabled||selectionCount>1)return;if(replace)stop();const token=generation,context=await readyFor(token);if(!context)return;const when=context.currentTime;pitches.forEach(p=>piano(midi(p),when,.9,.16/Math.sqrt(Math.max(1,pitches.length))));}
export function setPlaybackTempo(tempo){
 if(!activePlayback||!Number.isFinite(tempo)||tempo<20||tempo>300)return false;
 activePlayback.retime(tempo);return true;
}
export async function playback(song,phrases,onEvent,onEnd,{onFrame,range,onInterrupt}={}){
 stop();const token=generation,context=await readyFor(token);if(!context)return;
 const plan=playbackPlan(song,phrases,range),clock=beatClock(song.tempo,context.currentTime+.08);
 const notes=plan.events.filter(e=>!e.tieFrom&&e.pitches.length).map(e=>{
  let end=e.end,next=e,guard=0;
  while(next.tieTo&&guard++<128){next=plan.events.find(n=>n.phrase===e.phrase&&n.tieGroup===e.tieGroup&&n.tieFrom&&near(n.start,end));if(!next)break;end=next.end;}
  return {event:e,start:e.start,end:e.start+(end-e.start)*(e.staccato===true&&!e.tieTo?0.45:0.94),handles:null,when:null};
 });
 let nextNote=0,nextEvent=0,revision=0;
 const scheduled=new Set();
 const current=()=>token===generation&&activePlayback===session;
 function tick(){
  if(!current())return;
  if(context.state!=='running'){stop();onInterrupt?.();return;}
  const now=context.currentTime,beat=clock.beatAt(now);
  // Audio time, not elapsed wall time, determines attacks and completion.
  // A suspended context or delayed UI timer cannot finish a phrase early.
  for(const index of scheduled)if(notes[index].end<=beat){scheduled.delete(index);notes[index].handles=null;}
  while(nextNote<notes.length&&clock.timeAt(notes[nextNote].start)<=now+LOOKAHEAD){
   const index=nextNote++,note=notes[index];
   if(note.end<=beat)continue;
   note.when=Math.max(now,clock.timeAt(note.start));
   note.handles=note.event.pitches.map(n=>piano(midi(n),note.when,Math.max(.001,clock.timeAt(note.end)-note.when),.2/Math.sqrt(note.event.pitches.length)));
   scheduled.add(index);
  }
  while(nextEvent<plan.events.length&&clock.timeAt(plan.events[nextEvent].start)<=now+1e-8){
   const e=plan.events[nextEvent++];onEvent?.(e.phrase,e.id);if(!current())return;
  }
  if(now+1e-8>=clock.timeAt(plan.length)){clearTransport();onEnd?.();return;}
  const version=revision,nextBoundary=Math.min(clock.timeAt(plan.length),nextEvent<plan.events.length?clock.timeAt(plan.events[nextEvent].start):Infinity);
  timer=setTimeout(()=>{if(current()&&version===revision){timer=null;tick();}},Math.min(TICK_MS,Math.max(1,(nextBoundary-now)*1000)));
 }
 const session={retime(tempo){
  if(!current())return;
  if(timer!=null){clearTimeout(timer);timer=null;}
  revision++;
  const now=context.currentTime,beat=clock.beatAt(now);
  clock.setTempo(tempo,now);
  for(const index of scheduled){
   const note=notes[index];
   if(note.when>now){note.handles.forEach(v=>v?.cancel());note.handles=null;scheduled.delete(index);nextNote=Math.min(nextNote,index);}
   else if(note.end>beat)note.handles.forEach(v=>v?.retime(clock.timeAt(note.end)));
  }
  tick();
 }};
 activePlayback=session;tick();
 // Visual feedback can run at 30 Hz; sound timing stays on the audio clock.
 if(onFrame&&current()){
  let last=-Infinity;
  const frame=()=>{if(!current())return;const now=context.currentTime;if(now-last>=1/30||last===-Infinity){last=now;onFrame(playbackFrame(plan,clock.beatAt(now)));}if(current())animation=requestAnimationFrame(frame);};
  frame();
 }
}
