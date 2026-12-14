import test from 'node:test';
import assert from 'node:assert/strict';
import {freshSong} from '../dist/notebook.js';
import {spell,midi,validateSong,transposed,geometry,phraseSVG} from '../dist/music.js';
import {songOrder,playingSequence,moveOrder,duplicatePhrase} from '../dist/song-structure.js';
import {captureVoicing,insertVoicing,mergeVoicings} from '../dist/voicings.js';
import {builderChord} from '../dist/chord-builder.js';
import {selectedItems,insertEvent} from '../dist/rhythm.js';
import {pageLayout,pagePhraseSVG} from '../dist/page-layout.js';
import {copyMusic,pasteMusic} from '../dist/editing.js';
import {copyBarAfter} from '../dist/repeats.js';
function fixture(){const s=freshSong(),p=s.phrases[0];p.clef='grand';p.chords=[{bar:0,beat:0,text:'Cmaj7'}];insertEvent(p,s,{bar:0,beat:0,staff:0},[60,64,67,71].map(n=>spell(n)),2);return {s,p};}
test('older song metadata remains readable but diagrams no longer appear or reserve space',()=>{
 const {s,p}=fixture();p.reminder='Keep the top E';const before=geometry(p,s);p.chords[0].guitar={custom:true,frets:[-1,3,2,0,1,0]};p.reminder='Keep the top E';
 const saved=validateSong(JSON.parse(JSON.stringify(s))),svg=pagePhraseSVG(pageLayout(saved)[0].pieces[0],saved);
 assert.doesNotMatch(svg,/guitar-diagram/);assert.match(svg,/Keep the top E/);assert.equal(geometry(p,s,{guitar:true}).height,before.height);
 assert.deepEqual(transposed(s,1).phrases[0].events[0].pitches.map(midi),p.events[0].pitches.map(n=>midi(n)+1));
});
test('playing order and repeat counts stay independent of printed coordinates',()=>{
 const {s,p}=fixture(),copy=duplicatePhrase(s,p.id);s.playOrder=[{phrase:p.id,times:2},{phrase:copy.id,times:1}];p.y=700;copy.y=0;
 assert.deepEqual(playingSequence(s).map(p=>p.id),[p.id,p.id,copy.id]);moveOrder(s,1,-1);assert.equal(songOrder(s)[0].phrase,copy.id);assert.equal(p.y,700);
 assert.doesNotThrow(()=>validateSong(JSON.parse(JSON.stringify(s))));s.playOrder[0].times=99;assert.throws(()=>validateSong(s),/order/);
});
test('saved voicings round trip exact octaves and hands, then insert without changing the source',()=>{
 const {s,p}=fixture();insertEvent(p,s,{bar:0,beat:0,staff:1},[36,43].map(n=>spell(n)),2);
 const selected=selectedItems(p,s,p.events.map(e=>e.id),{written:true}),v=captureVoicing(p,selected);v.reminder='Keep the top E';const before=structuredClone(p);
 assert.deepEqual(v.notes.filter(n=>n.hand==='left').map(midi),[36,43]);const collection=mergeVoicings([],JSON.parse(JSON.stringify([v])));assert.equal(mergeVoicings(collection,[v]).length,1);
 const target=freshSong();insertVoicing(target.phrases[0],target,{bar:0,beat:0,staff:0},1,collection[0]);
 assert.equal(target.phrases[0].clef,'grand');assert.deepEqual(target.phrases[0].events.filter(e=>e.staff===1).flatMap(e=>e.pitches.map(midi)),[36,43]);assert.deepEqual(p,before);validateSong(target);
});
test('jazz starting shapes retain the intended label and two-hand allocation',()=>{
 const base={root:0,quality:'maj7',octave:3,inversion:0};const rootless=builderChord({...base,shape:'rootless'});
 assert.equal(rootless.label,'Cmaj7');assert.ok(rootless.notes.every(n=>midi(n)%12!==0));assert.ok(rootless.tones.includes('3')&&rootless.tones.includes('7'));
 const shell=builderChord({...base,shape:'shell',inversion:1});assert.equal(shell.label,'Cmaj7/E');assert.equal(shell.notes.length,3);
 const both=builderChord({...base,shape:'two-hand'});assert.deepEqual(both.hands.map(h=>h.staff),[1,0]);assert.ok(Math.min(...both.hands[0].pitches.map(midi))<Math.min(...both.hands[1].pitches.map(midi)));
 assert.throws(()=>builderChord({...base,quality:'',shape:'rootless'}),/seventh/);
});
