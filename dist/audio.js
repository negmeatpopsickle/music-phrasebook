import {playbackPlan,playbackFrame} from './playback-state.js';
import {near} from './rhythm.js';
import {midi} from './music.js';
let ctx,voices=[],timers=[],generation=0,animation=null;
export async function audioReady(){if(!ctx)ctx=new(window.AudioContext||window.webkitAudioContext)();if(ctx.state!=='running')await ctx.resume();return ctx;}
export function stop(){generation++;if(animation!=null){cancelAnimationFrame(animation);animation=null;}for(let v of voices){try{v.stop()}catch{}}voices=[];for(let t of timers)clearTimeout(t);timers=[];}
// A local, additive piano voice: a percussive attack and individually decaying partials.
export function piano(n,when=0,duration=.8,volume=.18){if(!ctx)return;let t=Math.max(ctx.currentTime,when),freq=440*2**((n-69)/12),len=Math.min(8,Math.max(.15,duration+.35));const master=ctx.createGain();master.gain.value=volume;master.connect(ctx.destination);[1,.42,.21,.13,.075,.04,.025].forEach((amp,i)=>{if(freq*(i+1)>ctx.sampleRate/2)return;let osc=ctx.createOscillator(),env=ctx.createGain();osc.type='sine';osc.frequency.value=freq*(i+1)*(1+.00007*i*i);env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(amp,t+.004);env.gain.exponentialRampToValueAtTime(Math.max(.0001,amp*.12),t+Math.min(duration,.9/(1+i*.25)));env.gain.exponentialRampToValueAtTime(.0001,t+len);if(duration<len-.05){env.gain.setTargetAtTime(.0001,t+duration,.075);}osc.connect(env);env.connect(master);osc.start(t);osc.stop(t+len+.02);voices.push(osc);osc.onended=()=>{voices=voices.filter(v=>v!==osc);osc.disconnect();env.disconnect();};});}
export async function audition(pitches,{replace=false,enabled=true,selectionCount=0}={}){if(!enabled||selectionCount>1)return;if(replace)stop();const token=generation;await audioReady();if(token!==generation)return;pitches.forEach(p=>piano(midi(p),ctx.currentTime,.9,.16/Math.sqrt(Math.max(1,pitches.length))));}
export async function playback(song,phrases,onEvent,onEnd,{onFrame,range}={}){
 stop();const token=generation;await audioReady();if(token!==generation)return;
 const sec=60/song.tempo,origin=ctx.currentTime+.08,plan=playbackPlan(song,phrases,range);
 for(const e of plan.events){
  if(!e.tieFrom){let end=e.end,next=e,guard=0;
   while(next.tieTo&&guard++<128){next=plan.events.find(n=>n.phrase===e.phrase&&n.tieGroup===e.tieGroup&&n.tieFrom&&near(n.start,end));if(!next)break;end=next.end;}
   for(const n of e.pitches)piano(midi(n),origin+e.start*sec,(end-e.start)*sec*.94,.2/Math.sqrt(Math.max(1,e.pitches.length)));
  }
  timers.push(setTimeout(()=>{if(token===generation)onEvent(e.phrase,e.id);},(.08+e.start*sec)*1000));
 }
 if(onFrame){const frame=()=>{if(token!==generation)return;onFrame(playbackFrame(plan,(ctx.currentTime-origin)/sec));animation=requestAnimationFrame(frame);};frame();}
 timers.push(setTimeout(()=>{if(token===generation)onEnd();},(.08+plan.length*sec)*1000));
}
