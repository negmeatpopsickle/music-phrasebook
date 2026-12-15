import {test} from 'node:test';
import assert from 'node:assert/strict';
import {songOptions,readSavedSong} from '../dist/song-picker.js';
const entry=title=>({song:{title,phrases:[{notes:[60]}]}});
test('the song picker includes the current unsaved song and only this notebook’s saved collection',()=>{
 const book={songs:{a:entry('Zebra'),b:entry('Autumn')}};const before=structuredClone(book),choices=songOptions(book,'new',{title:''});
 assert.deepEqual(choices.map(c=>c.label),['Autumn','Untitled song','Zebra']);assert.ok(choices.some(c=>c.id==='new'));assert.deepEqual(book,before);
 assert.deepEqual(songOptions({songs:{}},'other',{title:'Other user'}),[{id:'other',label:'Other user'}]);
});
test('renaming the active song updates its option, and duplicate names remain distinct choices',()=>{
 const book={songs:{a:entry('Old name'),b:entry('Same'),c:entry('Same')}};
 const choices=songOptions(book,'a',{title:'New name'});assert.equal(choices.find(c=>c.id==='a').label,'New name');assert.deepEqual(choices.filter(c=>c.id!=='a').map(c=>c.label),['Same · 1','Same · 2']);
});
test('switching saves the current song first and returns an independent copy of the destination',()=>{
 const book={songs:{a:entry('First'),b:entry('Second')}};let saved=false;
 const next=readSavedSong(book,'b',()=>{saved=true;book.songs.a.song.phrases[0].notes.push(64);return true;});assert.equal(saved,true);assert.deepEqual(book.songs.a.song.phrases[0].notes,[60,64]);next.phrases[0].notes.push(67);assert.deepEqual(book.songs.b.song.phrases[0].notes,[60]);
});
test('a failed save or missing destination cannot switch songs or mutate the notebook',()=>{
 const book={songs:{a:entry('Keep')}};const before=structuredClone(book);assert.equal(readSavedSong(book,'a',()=>false),null);assert.deepEqual(book,before);
 let calls=0;assert.equal(readSavedSong(book,'missing',()=>{calls++;return true;}),null);assert.equal(calls,0);assert.deepEqual(book,before);
 assert.throws(()=>readSavedSong(book,'a',()=>{throw Error('Storage full');}),/Storage full/);assert.deepEqual(book,before);
});
