import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TUNINGS,frequencyFor,noteName,centsFrom,tuningState,validTuning,closestString,detectPitch} from '../dist/tuner-model.js';
const signal=(frequency,rate,{noise=0,amplitude=.3,harmonics=false,offset=0}={})=>{
 let seed=1234567;return Float32Array.from({length:8192},(_,i)=>{seed=(1664525*seed+1013904223)>>>0;const phase=2*Math.PI*frequency*i/rate;return offset+amplitude*(Math.sin(phase)+(harmonics?.9*Math.sin(2*phase)+.5*Math.sin(3*phase):0))+noise*(seed/4294967296-.5);});
};
test('default tuning is standard guitar and saved/custom tunings are isolated from the presets',()=>{
 const initial=tuningState(null);assert.equal(initial.preset,'guitar');assert.deepEqual(initial.notes,[40,45,50,55,59,64]);initial.notes[0]=38;assert.equal(TUNINGS[0].notes[0],40);
 assert.equal(tuningState({preset:'guitar',notes:initial.notes}).preset,'custom');assert.deepEqual(tuningState({preset:'custom',notes:[23,28,33,38,43]}).notes,[23,28,33,38,43]);
 for(const notes of [[],[NaN],[40.5],[20],[96],Array(13).fill(60),'bad']){assert.equal(validTuning(notes),false);assert.equal(tuningState({notes}).preset,'guitar');}
});
test('note names, frequencies and cents preserve octave differences and flat/sharp direction',()=>{
 assert.equal(frequencyFor(69),440);assert.equal(noteName(40),'E2');assert.equal(noteName(28),'E1');assert.equal(noteName(58),'B♭3');
 assert.ok(Math.abs(centsFrom(frequencyFor(40)*2**(17/1200),40)-17)<1e-8);assert.ok(centsFrom(80,40)<0);
 assert.equal(closestString(frequencyFor(40),TUNINGS[0].notes),0);assert.equal(closestString(frequencyFor(64),TUNINGS[0].notes),5);
 assert.equal(closestString(0,[40]),null);assert.equal(closestString(440,[]),null);
});
test('pitch detection finds guitar, bass, ukulele and violin fundamentals at common device sample rates',()=>{
 for(const rate of [44100,48000])for(const note of [...new Set([...TUNINGS.flatMap(t=>t.notes),21,23,24,83,88,95])]){
  const frequency=frequencyFor(note),pitch=detectPitch(signal(frequency,rate),rate);assert.ok(pitch,noteName(note));
  assert.ok(Math.abs(1200*Math.log2(pitch.frequency/frequency))<5,`${noteName(note)} at ${rate}: ${pitch?.frequency}`);assert.ok(pitch.confidence>.85);
 }
});
test('harmonics, modest noise and a DC offset do not turn an open guitar string into its octave',()=>{
 for(const note of TUNINGS[0].notes){const frequency=frequencyFor(note),pitch=detectPitch(signal(frequency,48000,{harmonics:true,noise:.02,offset:.12}),48000);assert.ok(pitch);assert.ok(Math.abs(1200*Math.log2(pitch.frequency/frequency))<5,noteName(note));}
});
test('silence, constant input and non-periodic noise do not produce a confident pitch',()=>{
 for(const buffer of [new Float32Array(8192),new Float32Array(8192).fill(.15),signal(0,48000,{amplitude:0,noise:.2})])assert.equal(detectPitch(buffer,48000),null);
 assert.equal(detectPitch(new Float32Array(128),48000),null);assert.equal(detectPitch(new Float32Array(8192),0),null);
});
test('an intentionally flat or sharp string retains the measured cents direction',()=>{
 for(const cents of [-35,24]){const original=frequencyFor(45)*2**(cents/1200),pitch=detectPitch(signal(original,48000),48000);assert.ok(pitch);assert.ok(Math.abs(centsFrom(pitch.frequency,45)-cents)<3);}
});
