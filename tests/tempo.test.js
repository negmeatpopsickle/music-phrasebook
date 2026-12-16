import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stepTempo,beatClock} from '../dist/tempo.js';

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

test('tempo changes preserve the current beat through repeated speed-ups and slow-downs',()=>{
 const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-10);
 const clock=beatClock(60,.08);
 close(clock.beatAt(.58),.5);clock.setTempo(120,.58);
 close(clock.beatAt(.58),.5);assert.ok(Math.abs(clock.timeAt(1)-.83)<1e-10);
 close(clock.beatAt(1.08),1.5);clock.setTempo(30,1.08);
 close(clock.beatAt(1.08),1.5);close(clock.timeAt(2),2.08);
 close(clock.beatAt(2.08),2);close(clock.timeAt(4),6.08);
 for(const value of [0,19,301,NaN,Infinity])assert.throws(()=>clock.setTempo(value,2.08));
 close(clock.beatAt(2.08),2);
});
test('changing tempo before the first note preserves the start lead',()=>{
 const clock=beatClock(60,.08);clock.setTempo(120,.02);
 assert.equal(clock.timeAt(0),.08);assert.equal(clock.timeAt(1),.58);
});

test('the same editable number and step buttons serve both modes, without a second active slider',async()=>{
 const {readFileSync}=await import('node:fs');
 const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8'),workspace=readFileSync(new URL('../dist/workspace.js',import.meta.url),'utf8'),app=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8'),css=readFileSync(new URL('../dist/workspace.css',import.meta.url),'utf8');
 assert.match(html,/<button id="tempo-slower".*?<input id="practice-tempo" type="number" min="20" max="300".*?<button id="tempo-faster"/s);
 assert.doesNotMatch(html,/tempo-compact|compact-tempo/);
 assert.match(workspace,/q\('\.tempo-compact'\)\?\.remove\(\)/);
 assert.match(css,/body\[data-controls\] \.song-line \.tempo-control\{display:flex\}/);
 assert.doesNotMatch(app,/compact-tempo|tempoSliderEditing/);
 assert.match(app,/#practice-tempo'\)\.onchange/);
});
