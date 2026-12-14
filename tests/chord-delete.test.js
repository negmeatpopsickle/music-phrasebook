import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshSong} from '../dist/notebook.js';
import {spell,validateSong} from '../dist/music.js';
import {insertEvent,cursorAt} from '../dist/rhythm.js';
import {deleteMusicEvents} from '../dist/editing.js';
import {pianoContext} from '../dist/editor-view.js';
import {musicSnapshot,restoreMusic} from '../dist/edit-history.js';
const add=(p,s,at,length,staff,notes=[60,64,67])=>insertEvent(p,s,cursorAt(at,s,staff),notes.map(n=>spell(n)),length).id;

test('deleting a treble chord removes its name while preserving bass and neighbouring chords',()=>{
 const s=freshSong(),p=s.phrases[0];p.clef='grand';const chord=add(p,s,0,2,0),later=add(p,s,2,2,0),bass=add(p,s,0,1,1,[48]);p.chords=[{bar:0,beat:0,text:'C'},{bar:0,beat:2,text:'G'}];
 const before=musicSnapshot(s);deleteMusicEvents(p,[chord]);assert.equal(p.events.some(e=>e.id===chord),false);assert.ok(p.events.some(e=>e.id===bass));assert.ok(p.events.some(e=>e.id===later));assert.deepEqual(p.chords,[{bar:0,beat:2,text:'G'}]);validateSong(s);
 const restored=restoreMusic(s,before);assert.equal(restored.phrases[0].chords[0].text,'C');assert.ok(restored.phrases[0].events.some(e=>e.id===chord));
});
test('deleting bass accompaniment keeps the name of a surviving treble chord',()=>{
 const s=freshSong(),p=s.phrases[0];p.clef='grand';add(p,s,0,2,0);const bass=add(p,s,0,1,1,[48]);p.chords=[{bar:0,beat:0,text:'C'}];deleteMusicEvents(p,[bass]);assert.equal(p.chords[0].text,'C');
});
test('deleting a bass-only chord removes its name and explicit rests do not erase independent names',()=>{
 const s=freshSong(),p=s.phrases[0];p.clef='grand';const bass=add(p,s,0,1,1,[48,52,55]);p.chords=[{bar:0,beat:0,text:'C'}];deleteMusicEvents(p,[bass]);assert.deepEqual(p.chords,[]);
 const rest=add(p,s,0,1,0,[]);p.chords=[{bar:0,beat:0,text:'Dm'}];deleteMusicEvents(p,[rest]);assert.equal(p.chords[0].text,'Dm');
});
test('multi-delete removes selected chord names at exact fractional onsets without removing other labels',()=>{
 const s=freshSong(),p=s.phrases[0],a=add(p,s,0,1/3,0),b=add(p,s,1/3,1/3,0);add(p,s,2/3,1/3,0);p.chords=[{bar:0,beat:0,text:'C'},{bar:0,beat:1/3,text:'F'},{bar:0,beat:2/3,text:'G'}];deleteMusicEvents(p,[a,b]);assert.deepEqual(p.chords,[{bar:0,beat:2/3,text:'G'}]);validateSong(s);
});
test('an existing orphan chord name can be loaded in the name field without selecting a bass note',()=>{
 const s=freshSong(),p=s.phrases[0];p.clef='grand';add(p,s,2,1,1,[48]);p.chords=[{bar:0,beat:2,text:'C'}];
 const context=pianoContext(p,{events:[],cursor:{bar:0,beat:2,staff:0}});assert.equal(context.enabled,true);assert.equal(context.name,'C');assert.deepEqual(context.notes,[]);
});
