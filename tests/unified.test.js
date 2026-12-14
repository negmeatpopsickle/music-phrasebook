import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshSong,recoverLearningDrafts} from '../dist/notebook.js';
import {learningSong} from '../dist/learn-model.js';
import {editorPhrase,choosePianoNote,entryPitches,keyboardLabel,keyboardPitch} from '../dist/editor-view.js';
import {spell,validateSong,phraseSVG,geometry,pitchName,midi} from '../dist/music.js';
test('removing Learn recovers unfinished drafts once while preserving the active notebook',()=>{const mine=freshSong();mine.title='My work';const db={songs:{mine:{song:mine,updated:1}},active:'mine',draft:null};const raw=JSON.stringify({melody:{notes:[48,61,72],title:'Unfinished melody',spelling:'flat'},challenge:{notes:[]}});const next=recoverLearningDrafts(db,raw);assert.equal(next.active,'mine');assert.deepEqual(next.songs.mine,db.songs.mine);assert.equal(Object.keys(next.songs).length,2);const recovered=Object.entries(next.songs).find(([id])=>id!=='mine')[1].song;validateSong(recovered);assert.equal(recovered.title,'Unfinished melody');assert.equal(recovered.phrases[0].events[1].pitches[0].alter,-1);assert.equal(Object.keys(recoverLearningDrafts(next,raw).songs).length,2);assert.equal(Object.keys(db.songs).length,1);});
test('saved learning melodies are not duplicated; changed drafts are preserved separately',()=>{const song=learningSong([60,62],'My tune');const db={songs:{saved:{song,updated:1}},active:'saved'};const raw=notes=>JSON.stringify({melody:{notes,title:'My tune',savedId:'saved'}});assert.equal(Object.keys(recoverLearningDrafts(db,raw([60,62])).songs).length,1);let changed=recoverLearningDrafts(db,raw([60,64]));assert.equal(Object.keys(changed.songs).length,2);assert.equal(Object.values(changed.songs).find(e=>e.song.title.endsWith('draft')).song.phrases[0].events.length,2);});
test('piano previews keep existing timing and saved music unchanged until Add',()=>{const p=freshSong().phrases[0];p.events=[{id:'one',bar:0,beat:0,staff:0,duration:1,pitches:[spell(60)],lyric:'Stay'}];const original=structuredClone(p);const shown=editorPhrase(p,{pending:[spell(64),spell(67)],cursor:{bar:0,beat:0,staff:0},duration:1});assert.equal(shown.events.find(e=>e.id==='piano-preview').pitches.length,2);assert.equal(shown.events.find(e=>e.id==='one').beat,0);assert.deepEqual(p,original);});
test('single-note entry replaces a pitch while chord entry collects unique pitches',()=>{const c=spell(60),e=spell(64),g=spell(67);assert.deepEqual(choosePianoNote([c],e),[e]);assert.deepEqual(choosePianoNote([c],e,'chord'),[c,e]);assert.deepEqual(choosePianoNote([c,e],c,'chord'),[e]);assert.deepEqual(entryPitches([c,g],[e]),[e]);assert.deepEqual(entryPitches([c,g],[c,e],'chord'),[c,g,e]);assert.equal(keyboardLabel(c),'C');assert.equal(keyboardLabel(spell(61,'F')),'D♭');});
test('single-note preview inserts without replacing the existing chord',()=>{const p=freshSong().phrases[0];p.events=[{id:'one',bar:0,beat:0,staff:0,duration:1,pitches:[spell(60),spell(67)],lyric:'Stay'}];const shown=editorPhrase(p,{pending:[spell(64)],cursor:{bar:0,beat:0,staff:0}});assert.deepEqual(shown.events.find(e=>e.id==='piano-preview').pitches,[spell(64)]);assert.equal(shown.events.find(e=>e.id==='one').lyric,'Stay');assert.equal(p.events[0].pitches.length,2);});

test('auditioning A in Db leaves existing flats and triplet brackets unchanged',()=>{
  const s=freshSong(),p=s.phrases[0];s.key='Db';p.clef='bass';
  p.events=[{id:'one',bar:0,beat:0,staff:0,duration:1,pitches:[spell(56,'Db')],lyric:''},{id:'rest',bar:0,beat:3,staff:0,duration:1/3,pitches:[],lyric:''}];
  const before=structuredClone(p),shown=editorPhrase(p,{pending:[keyboardPitch(57,'Db')],cursor:{bar:0,beat:3+1/3,staff:0},duration:1/3,song:s});
  assert.deepEqual(shown.events.filter(e=>!e.id.startsWith('piano-preview')),p.events);
  assert.deepEqual(geometry(shown,s),geometry(p,s));
  const svg=phraseSVG(shown,s);assert.equal((svg.match(/class="tuplet-number"/g)||[]).length,0);
  assert.match(svg,/note pending-note/);assert.deepEqual(p,before);
  for(const n of [57,69]){assert.equal(pitchName(keyboardPitch(n,'Db')),'A'+(n===57?'3':'4'));assert.equal(midi(keyboardPitch(n,'Db')),n);}
  assert.equal(pitchName(keyboardPitch(56,'Db')),'A♭3');
});
