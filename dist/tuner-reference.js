import {frequencyFor} from './tuner-model.js';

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
   master.gain.setValueAtTime(.0001,now);master.gain.linearRampToValueAtTime(.18,now+.015);
   master.gain.exponentialRampToValueAtTime(.12,now+.15);master.gain.setValueAtTime(.12,end-.3);master.gain.exponentialRampToValueAtTime(.0001,end);
   master.connect(context.destination);
   [1,.22,.07].forEach((amplitude,index)=>{
    const oscillator=context.createOscillator(),gain=context.createGain();
    oscillator.type='sine';oscillator.frequency.value=frequencyFor(note)*(index+1);gain.gain.value=amplitude;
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
