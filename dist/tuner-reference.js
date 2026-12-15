import {frequencyFor} from './tuner-model.js';

// A plucked string starts bright, then loses its upper harmonics faster than
// its fundamental. Keep every partial exactly in tune for comparing pitches.
export function guitarPartials(note,sampleRate){
 const fundamental=frequencyFor(note),pluck=.22,partials=[];
 const sustain=Math.max(1.2,Math.min(3.2,2.4*(82.4069/fundamental)**.18));
 for(let harmonic=1;harmonic<=16;harmonic++){
  const frequency=fundamental*harmonic;if(frequency>=sampleRate/2)break;
  const body=1/Math.sqrt(1+(frequency/3500)**4);
  const amplitude=body*Math.abs(Math.sin(Math.PI*harmonic*pluck))/harmonic**1.15;
  partials.push({frequency,amplitude,decay:sustain/(1+.45*(harmonic-1)**1.25)});
 }
 const total=partials.reduce((sum,p)=>sum+p.amplitude,0);
 return partials.map(p=>({...p,amplitude:p.amplitude/total}));
}

// One reference note at a time, independent of the microphone and notebook audio.
export function createTunerReference({AudioContext,onState}){
 let active=null,token=0;
 function release(session){
  if(!session||session.closed)return;session.closed=true;
  for(const {oscillator,gain} of session.voices){oscillator.disconnect();gain.disconnect();}
  session.master?.disconnect();
  if(session.context?.state!=='closed')try{Promise.resolve(session.context?.close()).catch(()=>{});}catch{}
 }
 function stop(){
  token++;const session=active;active=null;
  if(session?.voices.length){
   const now=session.context.currentTime,gain=session.master.gain;
   if(gain.cancelAndHoldAtTime)gain.cancelAndHoldAtTime(now);
   else{const level=gain.value;gain.cancelScheduledValues(now);gain.setValueAtTime(level,now);}
   gain.setTargetAtTime(.0001,now,.015);
   for(const {oscillator} of session.voices)oscillator.stop(now+.08);
  }else release(session);
  onState('stopped');
 }
 async function play(note){
  if(!Number.isInteger(note)||note<21||note>95)return false;
  stop();
  if(!AudioContext){onState('error','This browser cannot play reference notes. Try Chrome, Safari or Firefox.');return false;}
  const id=++token,session={context:null,master:null,voices:[],closed:false};active=session;
  onState('starting',note);
  try{
   const context=session.context=new AudioContext();await context.resume();
   if(id!==token)return false;
   const now=context.currentTime,end=now+6,master=session.master=context.createGain();
   master.gain.setValueAtTime(.5,now);master.gain.setValueAtTime(.5,end-.12);master.gain.exponentialRampToValueAtTime(.0001,end);
   master.connect(context.destination);
   guitarPartials(note,context.sampleRate).forEach(({frequency,amplitude,decay},index)=>{
    const oscillator=context.createOscillator(),gain=context.createGain();
    oscillator.type='sine';oscillator.frequency.value=frequency;
    gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime(amplitude,now+.003);
    gain.gain.setTargetAtTime(.0001,now+.003,decay);
    oscillator.connect(gain);gain.connect(master);session.voices.push({oscillator,gain});
    if(index===0)oscillator.onended=()=>{release(session);if(active===session){active=null;onState('stopped');}};
    oscillator.start(now);oscillator.stop(end+.02);
   });
   onState('playing',note);return true;
  }catch{
   if(id!==token)return false;active=null;
   for(const {oscillator} of session.voices)try{oscillator.stop();}catch{}
   release(session);onState('error','Sound could not start. Tap a string to try again, and check your device volume.');return false;
  }
 }
 return {play,stop};
}
