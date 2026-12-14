import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stepTempo} from '../dist/tempo.js';

test('tempo buttons make reversible five BPM changes without rounding a saved tempo',()=>{
 for(const tempo of [62,80,127,202]){
  assert.equal(stepTempo(tempo,1),tempo+5);
  assert.equal(stepTempo(tempo,-1),tempo-5);
  assert.equal(stepTempo(stepTempo(tempo,1),-1),tempo);
 }
});
test('tempo buttons respect the same limits as numeric tempo',()=>{
 assert.equal(stepTempo(20,-1),20);assert.equal(stepTempo(23,-1),20);
 assert.equal(stepTempo(300,1),300);assert.equal(stepTempo(298,1),300);
});
