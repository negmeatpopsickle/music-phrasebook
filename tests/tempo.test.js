import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stepTempo,tempoDescription} from '../dist/tempo.js';

test('simple speed controls make reversible five BPM changes without rounding a saved tempo',()=>{
 for(const tempo of [62,80,127,202]){
  assert.equal(stepTempo(tempo,1),tempo+5);
  assert.equal(stepTempo(tempo,-1),tempo-5);
  assert.equal(stepTempo(stepTempo(tempo,1),-1),tempo);
 }
});
test('simple speed controls respect the same limits as numeric tempo',()=>{
 assert.equal(stepTempo(20,-1),20);assert.equal(stepTempo(23,-1),20);
 assert.equal(stepTempo(300,1),300);assert.equal(stepTempo(298,1),300);
});
test('speed descriptions cover the supported tempo range without changing the saved value',()=>{
 for(const [tempo,label] of [[20,'Very slow'],[62,'Slow'],[80,'Steady'],[127,'Lively'],[180,'Fast'],[300,'Very fast']])assert.equal(tempoDescription(tempo),label);
});
