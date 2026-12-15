import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createTunerReference,guitarPartials} from '../dist/tuner-reference.js';
import {TUNINGS,frequencyFor,detectPitch,centsFrom} from '../dist/tuner-model.js';

function fixture({pending=false,fail=false,hold=true}={}){
 const contexts=[],states=[];
 class AudioContext{
  constructor(){this.state='suspended';this.currentTime=10;this.sampleRate=48000;this.destination={};this.voices=[];this.gains=[];contexts.push(this);}
  resume(){if(fail)return Promise.reject(Error('Sound blocked'));if(pending)return new Promise(resolve=>{this.resumeNow=resolve;});this.state='running';return Promise.resolve();}
  close(){this.state='closed';return Promise.resolve();}
  createGain(){
   const gain={value:0,events:[],setValueAtTime(value,at){this.events.push(['set',value,at]);this.value=value;},linearRampToValueAtTime(value,at){this.events.push(['linear',value,at]);},exponentialRampToValueAtTime(value,at){this.events.push(['exponential',value,at]);},cancelScheduledValues(at){this.events.push(['cancel',at]);},setTargetAtTime(value,at,rate){this.events.push(['target',value,at,rate]);}};
   if(hold)gain.cancelAndHoldAtTime=at=>gain.events.push(['hold',at]);
   const node={gain,connect(target){this.target=target;},disconnect(){this.disconnected=true;}};this.gains.push(node);return node;
  }
  createOscillator(){const oscillator={frequency:{value:0},stops:[],connect(target){this.target=target;},disconnect(){this.disconnected=true;},start(at){this.started=at;},stop(at){this.stops.push(at);}};this.voices.push(oscillator);return oscillator;}
 }
 const reference=createTunerReference({AudioContext,onState:(...state)=>states.push(state)});
 return {reference,contexts,states,end(context=contexts.at(-1)){context.voices[0].onended();}};
}

test('a reference plays every preset and edited pitch at its actual octave, then releases the sound',async()=>{
 const h=fixture();assert.equal(h.contexts.length,0);
 for(const note of [...new Set([...TUNINGS.flatMap(t=>t.notes),21,38,95])]){
  assert.equal(await h.reference.play(note),true);const context=h.contexts.at(-1);
  const harmonics=Array.from({length:16},(_,i)=>i+1).filter(h=>frequencyFor(note)*h<context.sampleRate/2);
  assert.equal(context.voices.length,harmonics.length);assert.equal(context.voices[0].frequency.value,frequencyFor(note));
  assert.deepEqual(context.voices.map(v=>v.frequency.value),harmonics.map(harmonic=>frequencyFor(note)*harmonic));
  assert.ok(context.voices.every(v=>v.started===10&&v.stops[0]===16.02));assert.deepEqual(h.states.at(-1),['playing',note]);
  h.end();assert.equal(context.state,'closed');assert.ok(context.voices.every(v=>v.disconnected));assert.ok(context.gains.every(g=>g.disconnected));assert.deepEqual(h.states.at(-1),['stopped']);
 }
});

test('tapping another string fades the previous reference and its completion cannot clear the new note',async()=>{
 const h=fixture();await h.reference.play(40);const first=h.contexts[0];await h.reference.play(64);const second=h.contexts[1];
 assert.ok(first.voices.every(v=>v.stops.at(-1)===10.08));assert.ok(first.gains[0].gain.events.some(e=>e[0]==='target'));
 h.end(first);assert.equal(first.state,'closed');assert.deepEqual(h.states.at(-1),['playing',64]);assert.equal(second.state,'running');
 h.reference.stop();assert.deepEqual(h.states.at(-1),['stopped']);h.end(second);assert.equal(second.state,'closed');
});

test('Stop works without cancelAndHoldAtTime and releases every voice after the short fade',async()=>{
 const h=fixture({hold:false});await h.reference.play(45);const context=h.contexts[0];h.reference.stop();
 assert.ok(context.gains[0].gain.events.some(e=>e[0]==='cancel'));assert.ok(context.voices.every(v=>v.stops.at(-1)===10.08));
 h.end();assert.equal(context.state,'closed');h.reference.stop();
});

test('stopping or switching views while sound is starting prevents a late note',async()=>{
 const h=fixture({pending:true}),play=h.reference.play(40);const context=h.contexts[0];h.reference.stop();context.resumeNow();
 assert.equal(await play,false);assert.equal(context.voices.length,0);assert.equal(context.state,'closed');assert.deepEqual(h.states.at(-1),['stopped']);
});

test('quick taps before audio resumes only play the latest string',async()=>{
 const h=fixture({pending:true}),first=h.reference.play(40),second=h.reference.play(64);
 h.contexts[0].resumeNow();h.contexts[1].resumeNow();assert.equal(await first,false);assert.equal(await second,true);
 assert.equal(h.contexts[0].voices.length,0);assert.equal(h.contexts[0].state,'closed');assert.deepEqual(h.states.at(-1),['playing',64]);h.reference.stop();h.end();
});

test('unavailable or blocked sound reports a retryable error and closes any context',async()=>{
 const states=[],unsupported=createTunerReference({onState:(...state)=>states.push(state)});
 assert.equal(await unsupported.play(40),false);assert.equal(states.at(-1)[0],'error');
 const h=fixture({fail:true});assert.equal(await h.reference.play(40),false);assert.equal(h.contexts[0].state,'closed');assert.equal(h.states.at(-1)[0],'error');
});

test('invalid reference notes cannot start audio',async()=>{
 const h=fixture();for(const note of [NaN,20,96,40.5,'40',undefined])assert.equal(await h.reference.play(note),false);assert.equal(h.contexts.length,0);
});

test('guitar plucks lose brightness as they ring, while keeping a longer fundamental and headroom',()=>{
 for(const note of [28,40,45,64,76,95]){
  const partials=guitarPartials(note,48000);
  assert.ok(partials.reduce((sum,p)=>sum+p.amplitude,0)<=1.00000001);
  const brightness=time=>partials.slice(3).reduce((sum,p)=>sum+(p.amplitude*Math.exp(-time/p.decay))**2,0)/(partials[0].amplitude*Math.exp(-time/partials[0].decay))**2;
  assert.ok(brightness(.8)<brightness(.02)/4,`upper harmonics lingered for ${note}`);
  assert.ok(partials[0].decay>partials.at(-1).decay*3);
 }
});

test('the rendered pluck retains the target pitch during its attack and sustain, including custom extremes',()=>{
 for(const rate of [44100,48000])for(const note of [21,28,40,45,64,69,76,95]){
  const partials=guitarPartials(note,rate);assert.ok(partials.every(p=>p.frequency<rate/2));
  for(const start of [.03,.8,2]){
   const samples=Float32Array.from({length:8192},(_,i)=>{
    const time=start+i/rate;
    return .5*partials.reduce((value,p)=>value+(.0001+(p.amplitude-.0001)*Math.exp(-(time-.003)/p.decay))*Math.sin(2*Math.PI*p.frequency*time),0);
   });
   const detected=detectPitch(samples,rate);assert.ok(detected,`No pitch for ${note} at ${start}s / ${rate}`);
   assert.ok(Math.abs(centsFrom(detected.frequency,note))<5,`Pitch drift for ${note} at ${start}s / ${rate}: ${detected.frequency}`);
  }
 }
});

test('the guitar audio engine schedules a short pluck and a separate natural decay for every harmonic',async()=>{
 const h=fixture();await h.reference.play(40);const context=h.contexts[0],envelopes=context.gains.slice(1).map(node=>node.gain.events);
 assert.ok(envelopes.every(events=>events.some(e=>e[0]==='linear'&&e[2]===10.003)));
 const decays=envelopes.map(events=>events.find(e=>e[0]==='target'));
 assert.ok(decays.every(event=>event[1]===.0001&&event[2]===10.003));assert.ok(decays[0][3]>decays.at(-1)[3]*3);
 h.reference.stop();h.end();
});
