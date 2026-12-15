import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createTunerMicrophone} from '../dist/tuner-microphone.js';
function fixture(getUserMedia){
 const states=[],frames=new Map(),samples=[],contexts=[],tracks=[];let serial=0,constraints;
 class AudioContext{
  constructor(){this.state='running';this.sampleRate=48000;this.connections=[];contexts.push(this);}
  async resume(){}
  async close(){this.state='closed';}
  createMediaStreamSource(){return {connect:node=>this.connections.push(node),disconnect(){}};}
  createAnalyser(){return {fftSize:0,getFloatTimeDomainData:buffer=>buffer.fill(.1),disconnect(){}};}
 }
 const stream=()=>{const track={stopped:false,stop(){this.stopped=true;},addEventListener(type,fn){this[type]=fn;}};tracks.push(track);return {getTracks:()=>[track]};};
 const mic=createTunerMicrophone({AudioContext,mediaDevices:{getUserMedia:args=>{constraints=args;return getUserMedia?getUserMedia(stream):Promise.resolve(stream());}},onState:(...state)=>states.push(state),onData:(buffer,rate)=>samples.push({size:buffer.length,rate}),requestFrame:fn=>{frames.set(++serial,fn);return serial;},cancelFrame:id=>frames.delete(id)});
 return {mic,states,frames,samples,contexts,tracks,constraints:()=>constraints,advance(time){const queued=[...frames.values()];frames.clear();queued.forEach(fn=>fn(time));}};
}
test('the microphone starts only on request, analyses locally and releases tracks, animation and context on Stop',async()=>{
 const h=fixture();assert.equal(h.contexts.length,0);assert.equal(h.mic.running(),false);await h.mic.start();
 assert.equal(h.mic.running(),true);assert.equal(h.states.at(-1)[0],'listening');assert.equal(h.constraints().video,false);assert.equal(h.constraints().audio.echoCancellation,false);
 assert.equal(h.contexts[0].connections.length,1);h.advance(0);assert.deepEqual(h.samples,[{size:8192,rate:48000}]);h.advance(20);assert.equal(h.samples.length,1);h.advance(60);assert.equal(h.samples.length,2);
 h.mic.stop();assert.ok(h.tracks.every(t=>t.stopped));assert.equal(h.contexts[0].state,'closed');assert.equal(h.frames.size,0);assert.equal(h.mic.running(),false);
});
test('permission denial closes the audio context and leaves a retryable error',async()=>{
 const h=fixture(()=>Promise.reject(Object.assign(new Error('denied'),{name:'NotAllowedError'})));assert.equal(await h.mic.start(),false);
 assert.equal(h.contexts[0].state,'closed');assert.equal(h.mic.running(),false);assert.equal(h.states.at(-1)[0],'error');assert.match(h.states.at(-1)[1],/site settings/);
});
test('cancelling while a permission request is pending stops any stream returned later',async()=>{
 let resolve,stream;const h=fixture(makeStream=>new Promise(r=>{resolve=r;stream=makeStream();}));const pending=h.mic.start();await Promise.resolve();
 h.mic.stop();resolve(stream);assert.equal(await pending,false);assert.ok(h.tracks.every(t=>t.stopped));assert.equal(h.contexts[0].state,'closed');assert.equal(h.frames.size,0);assert.equal(h.states.at(-1)[0],'stopped');
});
test('disconnecting the input stops the tuner and frees resources',async()=>{
 const h=fixture();await h.mic.start();h.tracks[0].ended();assert.equal(h.mic.running(),false);assert.equal(h.contexts[0].state,'closed');assert.match(h.states.at(-1)[1],/disconnected/);
});
