import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chordPitches,invertChord,midi,pitchName,spell,validateSong,KEYS,LETTERS,NAT,mod} from '../dist/music.js';
import {builderChord,CHORD_CHOICES,pianoOctaveFor,defaultBuilderState} from '../dist/chord-builder.js';
import {pianoContext} from '../dist/editor-view.js';
import {freshSong} from '../dist/notebook.js';
import {insertEvent,cursorAt} from '../dist/rhythm.js';
const state={root:0,quality:'',octave:3,inversion:0};
test('triad inversions retain C major pitches and name their bass notes',()=>{
  const expected=[[48,52,55],[52,55,60],[55,60,64]];
  for(let inversion=0;inversion<3;inversion++){const info=builderChord({...state,inversion});assert.deepEqual(info.notes.map(midi),expected[inversion]);assert.equal(info.label,['C','C/E','C/G'][inversion]);assert.equal(info.inversions.length,3);}
});
test('seventh and extended chords offer every chord tone as bass without changing quality',()=>{
  const seventh=builderChord({...state,quality:'7',inversion:3});assert.deepEqual(seventh.notes.map(midi),[58,60,64,67]);assert.equal(seventh.label,'C7/B♭');
  for(const [quality] of CHORD_CHOICES){const root=builderChord({...state,quality});for(let inversion=0;inversion<root.notes.length;inversion++){const info=builderChord({...state,quality,inversion});assert.equal(midi(info.notes[0])%12,midi(root.notes[inversion])%12);assert.deepEqual(info.notes.map(n=>midi(n)%12).sort((a,b)=>a-b),root.notes.map(n=>midi(n)%12).sort((a,b)=>a-b));assert.ok(info.notes.every((n,i)=>!i||midi(n)>midi(info.notes[i-1])));}}
});
test('chord tones use their correct interval letters in flat and sharp spellings',()=>{
  const flat=builderChord({...state,root:1},'Db'),sharp=builderChord({...state,root:1},'Db','sharp');assert.deepEqual(flat.notes.map(pitchName),['D♭3','F3','A♭3']);assert.deepEqual(sharp.notes.map(pitchName),['C♯3','E♯3','G♯3']);assert.deepEqual(flat.notes.map(midi),sharp.notes.map(midi));
  const diminished=chordPitches(spell(58,'Bb'),'dim7');assert.deepEqual(diminished.map(pitchName),['B♭3','D♭4','F♭4','A𝄫4']);
});
test('built chords remain valid saved events in every key and inversion',()=>{
  for(const key of ['C','Db','B','Am'])for(let root=0;root<12;root++)for(const [quality] of CHORD_CHOICES){const info=builderChord({...state,root,quality},key);for(let inversion=0;inversion<info.notes.length;inversion++){const built=builderChord({...state,root,quality,inversion},key),s=freshSong();s.key=key;insertEvent(s.phrases[0],s,cursorAt(0,s),built.notes,1,{lyric:'word',chord:built.label});validateSong(s);}}
});
test('range and inversion errors leave the input untouched; the piano follows a prepared voicing',()=>{
  const notes=[spell(100),spell(104),spell(107)],before=structuredClone(notes);assert.throws(()=>invertChord(notes,2),/piano range/);assert.deepEqual(notes,before);assert.throws(()=>invertChord(notes,-1),/bass/);assert.equal(pianoOctaveFor([spell(60),spell(64),spell(67)],3),3);assert.equal(pianoOctaveFor([spell(67),spell(72),spell(76)],3),4);assert.equal(pianoOctaveFor([],3),3);
});
test('metadata activates for one selected event or pending pitches and stays disabled for ambiguity',()=>{
  const s=freshSong(),p=s.phrases[0],cursor=cursorAt(0,s),idle=pianoContext(p,{cursor});assert.equal(idle.enabled,false);assert.equal(idle.lyricEnabled,false);assert.equal(idle.name,'');
  const a=insertEvent(p,s,cursor,[spell(60),spell(64),spell(67)],1,{lyric:'Hello',chord:'Cmaj7'}).id,e=p.events.find(n=>n.id===a),selected=pianoContext(p,{events:[e],cursor,pitch:1});assert.equal(selected.name,'Cmaj7');assert.equal(selected.lyric,'Hello');assert.deepEqual(selected.notes,[spell(64)]);assert.ok(selected.enabled&&selected.lyricEnabled);
  const original=structuredClone(p),pending=pianoContext(p,{pending:[spell(62),spell(65)],details:{chord:'Dm',lyric:'next'},cursor});assert.equal(pending.name,'Dm');assert.equal(pending.lyric,'next');assert.deepEqual(p,original);
  const many=pianoContext(p,{events:[e,{...e,id:'other'}],cursor});assert.equal(many.enabled,false);assert.equal(many.lyricEnabled,false);assert.equal(many.name,'');
});

test('builder defaults to the tonic and matching major/minor quality of every supported key',()=>{
 for(const key of Object.keys(KEYS)){const initial=defaultBuilderState(key),built=builderChord(initial,key);const expected=key.replace(/b/g,'♭').replace(/#/g,'♯');assert.equal(built.label,expected);assert.equal(initial.inversion,0);assert.equal(initial.octave,3);assert.equal(midi(built.notes[0])%12,mod(NAT[LETTERS.indexOf(key[0])]+(key.includes('#')?1:key.includes('b')?-1:0),12));}
});

test('compact chord types are Major and Minor, with extended choices retained in Expanded',async()=>{
 const {chordChoices,builderQuality}=await import('../dist/chord-builder.js');
 assert.deepEqual(chordChoices('compact'),[['','Major'],['m','Minor']]);assert.deepEqual(chordChoices('expanded'),CHORD_CHOICES);
 for(const q of ['m','m7','m9','m7♭5','dim7'])assert.equal(builderQuality(q,'compact'),'m');
 for(const q of ['','7','maj7','9','maj9','sus4','aug'])assert.equal(builderQuality(q,'compact'),'');
 for(const [q] of CHORD_CHOICES)assert.equal(builderQuality(q,'expanded'),q);
});
