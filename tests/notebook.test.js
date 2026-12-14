import {test} from 'node:test';
import assert from 'node:assert/strict';
import {demoSong,validateSong} from '../dist/music.js';
import {freshSong,hasContent,prepareNotebook,untouchedExample} from '../dist/notebook.js';
test('new workspace contains no prefilled melody or lyrics',()=>{let s=freshSong();assert.equal(s.title,'');assert.equal(s.phrases.length,1);assert.equal(s.phrases[0].bars,1);assert.equal(s.phrases[0].clef,'treble');assert.equal(s.phrases[0].events.length,0);assert.equal(s.phrases[0].chords.length,0);assert.equal(s.phrases[0].lyrics,'');assert.equal(hasContent(s),false);validateSong(s);});
test('upgrade removes only the untouched example and opens a fresh workspace',()=>{let demo=demoSong(),custom=demoSong();demo.phrases[1].y=285;custom.title='My own idea';let edited=demoSong();edited.phrases[0].events[0].pitches[0].step++;let db={active:'old',songs:{old:{song:demo,updated:1},own:{song:custom,updated:2},edited:{song:edited,updated:3}}};let migrated=prepareNotebook(db);assert.equal(migrated.uiVersion,2);assert.equal(migrated.active,null);assert.equal(migrated.songs.old,undefined);assert.deepEqual(migrated.songs.own,db.songs.own);assert.deepEqual(migrated.songs.edited,db.songs.edited);assert.equal(db.songs.old.song.title,demo.title);assert.equal(untouchedExample(edited),false);});
test('return visits retain the saved active phrase and blank drafts stay out of the list',()=>{let s=freshSong();s.title='Evening idea';let db={uiVersion:2,songs:{mine:{song:s}},active:'mine'};assert.deepEqual(prepareNotebook(db),db);assert.equal(hasContent(s),true);let lyric=freshSong();lyric.phrases[0].lyrics='Remember this';assert.equal(hasContent(lyric),true);});

test('older untouched starter drafts reopen as one bar, including their generated A4 box',async()=>{
 const {prepareStarterDraft}=await import('../dist/notebook.js'),{ensurePracticeLayout}=await import('../dist/practice-layout.js');
 for(const withPage of [false,true]){
  const draft=freshSong();draft.phrases[0].bars=2;if(withPage)ensurePracticeLayout(draft);
  const before=structuredClone(draft),next=prepareStarterDraft({songs:{},active:null,draft});
  assert.equal(next.draft.phrases[0].bars,1);assert.equal(next.draft.phrases[0].id,draft.phrases[0].id);assert.deepEqual(draft,before);validateSong(next.draft);
 }
});
test('mobile starter renders one treble system at narrow widths after reopening',async()=>{
 const {prepareStarterDraft}=await import('../dist/notebook.js'),{geometry}=await import('../dist/music.js');
 const draft=freshSong();draft.phrases[0].bars=2;const s=prepareStarterDraft({songs:{},draft}).draft;
 for(const width of [240,272,310,350]){const g=geometry(s.phrases[0],s,{maxWidth:width,editSignatures:true});assert.equal(g.rows.length,1);assert.deepEqual(g.rows.flatMap(row=>row.bars.map(b=>b.bar)),[0]);assert.equal(g.rows[0].staffTops.length,1);}
});
test('starter migration preserves music, lyrics, changed settings and A4 formatting',async()=>{
 const {prepareStarterDraft}=await import('../dist/notebook.js'),{ensurePracticeLayout}=await import('../dist/practice-layout.js');
 const changes=[s=>s.title='My song',s=>s.key='Db',s=>s.tempo=120,s=>s.time=[3,4],s=>s.phrases[0].lyrics='Remember',s=>s.phrases[0].barLyrics=['Words'],s=>s.phrases[0].name='Intro',s=>s.phrases[0].noteSpacing=.8,s=>s.phrases[0].chords.push({bar:1,beat:0,text:'C'}),s=>s.phrases[0].events.push({id:'note',bar:1,beat:0,duration:1,staff:0,pitches:[{step:28,alter:0}],lyric:''}),s=>ensurePracticeLayout(s).items[0].musicSize=.8];
 for(const change of changes){const draft=freshSong();draft.phrases[0].bars=2;change(draft);const before=structuredClone(draft),next=prepareStarterDraft({songs:{},draft});assert.deepEqual(next.draft,before);}
});
test('starter migration leaves saved songs and their bar counts intact',async()=>{
 const {prepareStarterDraft}=await import('../dist/notebook.js');const saved=freshSong();saved.phrases[0].bars=2;
 const db={songs:{mine:{song:saved,updated:1}},active:'mine'},next=prepareStarterDraft(db);assert.deepEqual(next.songs,db.songs);assert.equal(next.active,'mine');assert.equal(next.songs.mine.song.phrases[0].bars,2);
});
test('later deliberate blank bars survive reopening after the one-time starter upgrade',async()=>{
 const {prepareStarterDraft}=await import('../dist/notebook.js');const db=prepareStarterDraft({songs:{},draft:freshSong()});db.draft.phrases[0].bars=2;
 const reopened=prepareStarterDraft(JSON.parse(JSON.stringify(db)));assert.equal(reopened.draft.phrases[0].bars,2);
});
