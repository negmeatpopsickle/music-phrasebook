import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshSong} from '../dist/notebook.js';
import {makePhrase,validateSong,spell} from '../dist/music.js';
import {musicSnapshot,restoreMusic,layoutSnapshot,restoreLayout} from '../dist/edit-history.js';
import {ensurePracticeLayout,addPracticeText,removePracticeItem} from '../dist/practice-layout.js';

test('A4 undo and redo restore formatting without undoing later musical edits',()=>{
 const s=freshSong(),box=ensurePracticeLayout(s).items[0],before=layoutSnapshot(s);
 box.width=330;box.spacing=.65;const text=addPracticeText(s);text.text='Repeat twice';
 const after=layoutSnapshot(s);
 s.title='Evening practice';s.tempo=120;s.phrases[0].events.push({id:'note',bar:0,beat:0,duration:1,staff:0,pitches:[spell(60)],lyric:''});
 const music=structuredClone(s.phrases);
 restoreLayout(s,before);assert.equal(s.practiceLayout.items.length,1);assert.equal(s.practiceLayout.items[0].spacing,1);
 assert.deepEqual(s.phrases,music);assert.equal(s.title,'Evening practice');assert.equal(s.tempo,120);
 restoreLayout(s,after);assert.equal(s.practiceLayout.items[0].width,330);assert.equal(s.practiceLayout.items[1].text,'Repeat twice');assert.deepEqual(s.phrases,music);validateSong(s);
});
test('music undo retains the latest A4 formatting',()=>{
 let s=freshSong();const before=musicSnapshot(s);const box=ensurePracticeLayout(s).items[0];box.x=35;box.width=340;addPracticeText(s).text='Keep this';s.tempo=140;
 const layout=structuredClone(s.practiceLayout);s=restoreMusic(s,before);assert.equal(s.tempo,80);assert.deepEqual(s.practiceLayout,layout);
});
test('A4 undo removes a newly created phrase box but keeps its music in the song',()=>{
 const s=freshSong(),before=layoutSnapshot(s),p=makePhrase();s.phrases.push(p);ensurePracticeLayout(s);const after=layoutSnapshot(s);
 restoreLayout(s,before);assert.equal(s.phrases.length,2);assert.equal(ensurePracticeLayout(s).items.length,1);assert.ok(s.practiceLayout.omitted.includes(p.id));
 restoreLayout(s,after);assert.equal(ensurePracticeLayout(s).items.length,2);validateSong(s);
});
test('restoring old page formatting never resurrects deleted musical phrases',()=>{
 const s=freshSong();addPracticeText(s);const before=layoutSnapshot(s);s.phrases=[];
 restoreLayout(s,before);assert.equal(s.phrases.length,0);assert.equal(s.practiceLayout.items.length,1);assert.equal(s.practiceLayout.items[0].type,'text');
});
test('removing a phrase box and undoing it keeps its music unchanged',()=>{
 const s=freshSong(),before=layoutSnapshot(s),music=structuredClone(s.phrases);removePracticeItem(s,s.practiceLayout.items[0].id);const after=layoutSnapshot(s);
 restoreLayout(s,before);assert.equal(s.practiceLayout.items.length,1);restoreLayout(s,after);assert.equal(ensurePracticeLayout(s).items.length,0);assert.deepEqual(s.phrases,music);
});
