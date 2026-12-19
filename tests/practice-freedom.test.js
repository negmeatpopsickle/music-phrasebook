import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshSong,prepareReadableNotebook,deleteNotebookSong,commitSongDeletion,restoreNotebookSong} from '../dist/notebook.js';
import {spell,midi,phraseSVG,validateSong} from '../dist/music.js';
import {insertEvent,cursorAt} from '../dist/rhythm.js';
import {ensurePracticeLayout,fitPracticeItem,practiceDropPosition,tidyPracticePhrases,PRACTICE_HEIGHT,addPracticePhrase,addPracticeText,resizePracticeItem} from '../dist/practice-layout.js';
import {pageLayout,practicePiece} from '../dist/page-layout.js';
import {rotateChord,toggleChordPitch} from '../dist/editor-view.js';
import {selectedBarRange,setRepeat,barOrder} from '../dist/repeats.js';
import {prepareProfiles,addProfile} from '../dist/profiles.js';
function score(bars=16){const s=freshSong(),p=s.phrases[0];p.bars=bars;for(let b=0;b<bars;b++){insertEvent(p,s,cursorAt(b*4,s),[60,64,67].map(n=>spell(n)),4);p.chords.push({bar:b,beat:0,text:'Cmaj7'});}return s;}

test('legacy full-page phrase boxes shrink to their music, retain wrapping room, and respond monotonically to spacing',()=>{
 const s=score(2),box=ensurePracticeLayout(s).items[0];Object.assign(box,{width:700,height:790});fitPracticeItem(box,s);
 assert.equal(box.wrapWidth,700);assert.ok(box.width<700);assert.ok(box.height<300);const width=box.width;
 box.spacing=.5;fitPracticeItem(box,s);assert.ok(box.width<width);const compact=box.width;
 box.spacing=1.4;fitPracticeItem(box,s);assert.ok(box.width>compact);assert.equal(practicePiece(box,s).scale,.72);validateSong(s);
});
test('Tidy fits two phrases and preserves overlays; a long phrase continues before the next phrase',()=>{
 const s=score(32),box=ensurePracticeLayout(s).items[0];Object.assign(box,{width:200,height:790});
 const other=score(1),second=addPracticePhrase(s,other,other.phrases[0]);
 const alternate=score(1),third=addPracticePhrase(s,alternate,alternate.phrases[0]);
 const overlay=addPracticeText(s,1);overlay.text='Keep this here';const original=structuredClone(overlay),music=structuredClone(s.phrases);
 tidyPracticePhrases(s);const pages=pageLayout(s),long=pages.flatMap(p=>p.pieces).filter(p=>p.sourceBoxId===box.id),next=s.practiceLayout.items.find(i=>i.id===second.id),last=s.practiceLayout.items.find(i=>i.id===third.id),lastLong=long.at(-1);
 assert.ok(long.length>1);assert.deepEqual(long.flatMap(p=>p.spec.geometry.rows.slice(p.rowStart,p.rowEnd).flatMap(r=>r.bars.map(b=>b.bar))),Array.from({length:32},(_,i)=>i));
 assert.ok(next.page>lastLong.box.page||next.page===lastLong.box.page&&next.y>=lastLong.y+lastLong.height);assert.equal(next.page,last.page);
 assert.deepEqual(s.practiceLayout.items.find(i=>i.id===overlay.id),original);assert.deepEqual(s.phrases,music);validateSong(s);
});
test('a phrase can start low on a page, cross sheets, and move right using its actual width',()=>{
 const s=score(),box=ensurePracticeLayout(s).items[0];box.wrapWidth=300;fitPracticeItem(box,s);
 const moved=practiceDropPosition(box,{x:380,y:600},[{page:0,left:0,top:0,right:700,bottom:PRACTICE_HEIGHT}],1);fitPracticeItem(moved,s);Object.assign(box,moved);
 const pieces=pageLayout(s).flatMap(p=>p.pieces);assert.ok(box.x>0);assert.ok(box.y>400);assert.ok(pieces.length>1);for(const p of pieces)assert.ok(p.y+p.height<=PRACTICE_HEIGHT+.001);validateSong(s);
});
test('old saved bar excerpts restore every bar in order without changing music or other page content',()=>{
 const s=score(),box=ensurePracticeLayout(s).items[0],original=structuredClone(s.phrases[0]);
 box.ranges=[{from:0,to:7,align:'left',label:'1.'},{from:14,to:15,align:'right',label:'2.'}];
 Object.assign(box,{manualSize:true,cropY:20,wrapWidth:300,height:180,width:300});
 const overlay=addPracticeText(s,0);overlay.text='Keep this annotation';const savedText=structuredClone(overlay);
 const raw=JSON.parse(JSON.stringify(s)),db=prepareReadableNotebook({songs:{legacy:{song:raw,updated:1}},active:'legacy'}),restored=db.songs.legacy.song,migrated=restored.practiceLayout.items[0];
 assert.equal(db.active,'legacy');assert.equal(db.unreadableSongs,undefined);
 assert.ok(!Object.hasOwn(migrated,'ranges'));assert.ok(!migrated.manualSize);assert.equal(migrated.cropY,undefined);assert.equal(migrated.flowHeight,180);assert.equal(migrated.wrapWidth,300);
 assert.deepEqual(restored.phrases[0],original);assert.deepEqual(restored.practiceLayout.items.find(i=>i.id===overlay.id),savedText);
 const pieces=pageLayout(restored).flatMap(page=>page.pieces).filter(p=>p.sourceBoxId===box.id);
 assert.ok(pieces.length>1);assert.deepEqual(pieces.flatMap(p=>p.spec.geometry.rows.slice(p.rowStart,p.rowEnd).flatMap(r=>r.bars.map(b=>b.bar))),Array.from({length:16},(_,i)=>i));
 assert.ok(pieces.every(p=>p.spec.geometry.rows.every(r=>!r.caption&&!r.startX)));
 assert.doesNotMatch(phraseSVG(pieces[0].spec.phrase,restored,null,null,pieces[0].spec.options),/>2\.<\/text>/);
 const once=JSON.stringify(restored);validateSong(restored);assert.equal(JSON.stringify(restored),once);
});

test('obsolete or stale excerpt ranges cannot make a readable song fail validation',()=>{
 const s=score(2),box=ensurePracticeLayout(s).items[0],music=structuredClone(s.phrases);
 box.ranges=[{from:99,to:100,align:'right',label:'2.'}];validateSong(s);
 assert.ok(!Object.hasOwn(box,'ranges'));assert.deepEqual(s.phrases,music);
 assert.deepEqual(practicePiece(box,s).spec.geometry.rows.flatMap(r=>r.bars.map(b=>b.bar)),[0,1]);
});

test('copied phrases and separate editor phrases remain complete, even when old excerpts are loaded directly',()=>{
 const s=score(4),source=score(3),box=ensurePracticeLayout(s).items[0],copy=addPracticePhrase(s,source,source.phrases[0]);
 box.ranges=[{from:3,to:3,align:'right',label:'ending'}];copy.ranges=[{from:2,to:2,align:'right',label:'ending'}];
 const before=structuredClone(copy.source);
 const pieces=pageLayout(s).flatMap(p=>p.pieces);
 for(const [item,count] of [[box,4],[copy,3]]){
  assert.ok(!Object.hasOwn(item,'ranges'));
  assert.deepEqual(pieces.filter(p=>p.sourceBoxId===item.id).flatMap(p=>p.spec.geometry.rows.slice(p.rowStart,p.rowEnd).flatMap(row=>row.bars.map(b=>b.bar))),Array.from({length:count},(_,i)=>i));
 }
 assert.deepEqual(copy.source,before);validateSong(s);
});
test('inversion moves the outside voice one octave, preserves accidentals, supports manual edits and rejects range overflow',()=>{
 const notes=[60,64,67].map(n=>spell(n));const up=rotateChord(notes,1);assert.deepEqual(up.map(midi),[64,67,72]);assert.deepEqual(rotateChord(up,-1),notes);
 const flat={step:28,alter:-1},voicing=[flat,{step:30,alter:0}];assert.deepEqual(rotateChord(voicing,1).at(-1),{...flat,step:35});
 assert.deepEqual(toggleChordPitch(up,spell(74)).map(midi),[64,67,72,74]);assert.deepEqual(notes.map(midi),[60,64,67]);
 assert.throws(()=>rotateChord([102,108].map(n=>spell(n)),1),/88-key/);assert.throws(()=>rotateChord([21,25].map(n=>spell(n)),-1),/88-key/);
});
test('song deletion belongs to one profile and can be undone after reload',()=>{
 const state=prepareProfiles(null),first=state.profiles[state.activeProfile].notebook,other=addProfile(state,'Other'),s=score(1);first.songs.a={song:s,updated:1};first.active='a';state.profiles[other].notebook.songs.a={song:structuredClone(s),updated:2};
 deleteNotebookSong(first,'a');assert.equal(first.active,null);assert.equal(first.songs.a,undefined);assert.ok(state.profiles[other].notebook.songs.a);
 const saved=prepareProfiles(JSON.parse(JSON.stringify(state))),db=saved.profiles[saved.activeProfile].notebook;assert.equal(restoreNotebookSong(db),'a');assert.deepEqual(db.songs.a.song,s);assert.equal(db.deletedSong,undefined);
});
test('a failed song-deletion save restores the current profile and previous recovery entry in place',()=>{
 const state=prepareProfiles(null),db=state.profiles[state.activeProfile].notebook;
 db.songs.a={song:score(1),updated:1};db.songs.b={song:score(2),updated:2};db.active='a';db.deletedSong={id:'old',entry:{song:score(3),updated:0}};
 const before=structuredClone(db);
 assert.equal(commitSongDeletion(db,'a',()=>{assert.equal(db.songs.a,undefined);db.draft=freshSong();return false;}),false);
 assert.deepEqual(db,before);assert.equal(state.profiles[state.activeProfile].notebook,db);
 assert.throws(()=>commitSongDeletion(db,'a',()=>{throw Error('Storage unavailable');}),/Storage unavailable/);
 assert.deepEqual(db,before);
 assert.equal(commitSongDeletion(db,'a',()=>true),true);
 assert.equal(db.songs.a,undefined);assert.deepEqual(db.songs.b,before.songs.b);
 assert.equal(restoreNotebookSong(db),'a');assert.deepEqual(db.songs.a,before.songs.a);
});

test('repeat selection spans all selected bars, including tied segments; a cursor alone repeats its current bar',()=>{
 const s=score(8),p=s.phrases[0],range=selectedBarRange([{bar:2},{bar:4},{bar:3}],0,p.bars);assert.deepEqual(range,{start:2,end:4});setRepeat(p,range.start,range.end);assert.deepEqual(barOrder(p),[0,1,2,3,4,2,3,4,5,6,7]);assert.deepEqual(selectedBarRange([],6,p.bars),{start:6,end:6});
});
