import {test} from 'node:test';
import assert from 'node:assert/strict';
import {movePhrase,playingSequence,removePhrase} from '../dist/song-structure.js';
import {freshSong} from '../dist/notebook.js';
import {validateSong} from '../dist/music.js';

function setup(){const s=freshSong(),original=s.phrases[0];s.phrases=['intro','verse','bridge','ending'].map((id,i)=>({...structuredClone(original),id,name:id,x:0,y:i*100}));return s;}
test('moving tabs updates playback, persists with saved music and keeps printed positions unchanged',()=>{
 const s=setup(),before=JSON.stringify(s),positions=new Map(s.phrases.map(p=>[p.id,p.y]));
 assert.equal(movePhrase(s,'intro',3),true);
 assert.deepEqual(s.phrases.map(p=>p.id),['verse','bridge','ending','intro']);
 assert.deepEqual(playingSequence(s).map(p=>p.id),s.phrases.map(p=>p.id));
 assert.ok(s.phrases.every(p=>p.y===positions.get(p.id)));
 const saved=validateSong(JSON.parse(JSON.stringify(s)));assert.deepEqual(playingSequence(saved).map(p=>p.id),s.phrases.map(p=>p.id));
 assert.equal(movePhrase(s,'intro',0),true);assert.deepEqual(s.phrases,JSON.parse(before).phrases);
});
test('moving tabs keeps custom repetitions and omissions and retains other rows in order',()=>{
 const s=setup();s.playOrder=[{phrase:'intro',times:1},{phrase:'verse',times:2},{phrase:'intro',times:1},{phrase:'ending',times:3}];
 movePhrase(s,'ending',1);
 assert.deepEqual(s.playOrder,[{phrase:'intro',times:1},{phrase:'ending',times:3},{phrase:'verse',times:2},{phrase:'intro',times:1}]);
 movePhrase(s,'bridge',0);assert.equal(s.playOrder.some(r=>r.phrase==='bridge'),false);
 const before=structuredClone(s);for(const [id,index] of [['missing',0],['bridge',-1],['bridge',99],['bridge',0]])assert.equal(movePhrase(s,id,index),false);
 assert.deepEqual(s,before);
});

test('deleting a phrase removes its repeat occurrences and selects its nearest remaining neighbour',()=>{
 const s=setup();s.playOrder=[{phrase:'intro',times:1},{phrase:'verse',times:2},{phrase:'bridge',times:1},{phrase:'verse',times:1},{phrase:'ending',times:1}];
 assert.equal(removePhrase(s,'verse'),'bridge');
 assert.deepEqual(s.phrases.map(p=>p.id),['intro','bridge','ending']);
 assert.deepEqual(playingSequence(s).map(p=>p.id),['intro','bridge','ending']);
 assert.equal(removePhrase(s,'ending'),'bridge');assert.equal(removePhrase(s,'bridge'),'intro');
 assert.equal(removePhrase(s,'intro'),null);assert.deepEqual(s.phrases,[]);assert.deepEqual(s.playOrder,[]);
 assert.doesNotThrow(()=>validateSong(JSON.parse(JSON.stringify(s))));
});
