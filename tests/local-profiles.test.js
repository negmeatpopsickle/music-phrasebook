import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prepareProfiles,activeProfile,addProfile,renameProfile,selectProfile,mergeOtherProfiles,removeProfile} from '../dist/profiles.js';
import {freshSong,prepareNotebook,recoverLearningDrafts} from '../dist/notebook.js';
import {validateSong,spell,phraseSVG,rebar,transposed,geometry} from '../dist/music.js';
import {phraseLyricsVisible,setBarLyric,barLyric} from '../dist/bar-lyrics.js';
import {pageLayout,pagePhraseSVG} from '../dist/page-layout.js';
import {editorScoreFit} from '../dist/editor-layout.js';

test('existing songs, active song, voicings, draft and preferences migrate into one local user without modifying the original',()=>{
 const s=freshSong();s.title='My music';const legacy={songs:{song1:{song:s,updated:123}},active:'song1',voicings:[{name:'My voicing'}],draft:{notes:['C']},preferences:{selectionSound:false},uiVersion:2,unifiedVersion:1},before=structuredClone(legacy),profiles=prepareProfiles(legacy);
 assert.equal(Object.keys(profiles.profiles).length,1);assert.equal(activeProfile(profiles).name,'My notebook');assert.deepEqual(activeProfile(profiles).notebook,legacy);assert.deepEqual(legacy,before);
 const restored=prepareProfiles(JSON.parse(JSON.stringify(profiles)));assert.deepEqual(restored,profiles);assert.deepEqual(prepareNotebook(activeProfile(restored).notebook),legacy);
});

test('local users have independent songs, drafts, saved voicings and preferences that survive switching and reopening',()=>{
 const state=prepareProfiles(null),first=state.activeProfile,book=activeProfile(state).notebook;book.songs.original={song:freshSong(),updated:1};book.active='original';book.voicings=[{name:'First voicing'}];book.draft={title:'Draft one'};book.preferences={selectionSound:false};
 const second=addProfile(state,'Rhea');let persisted;const save=text=>persisted=text;
 const secondBook=selectProfile(state,second,save);assert.deepEqual(secondBook.songs,{});assert.deepEqual(secondBook.voicings,[]);assert.equal(secondBook.draft,undefined);secondBook.songs.second={song:freshSong(),updated:2};secondBook.preferences={selectionSound:true};
 selectProfile(state,first,save);assert.equal(activeProfile(state).notebook.active,'original');assert.equal(activeProfile(state).notebook.songs.second,undefined);assert.equal(activeProfile(state).notebook.draft.title,'Draft one');
 const restored=prepareProfiles(JSON.parse(persisted));selectProfile(restored,second,()=>{});assert.ok(activeProfile(restored).notebook.songs.second);assert.equal(activeProfile(restored).notebook.songs.original,undefined);assert.equal(activeProfile(restored).notebook.preferences.selectionSound,true);
});

test('users can rename their existing collection and cannot accidentally create an ambiguous duplicate name',()=>{
 const state=prepareProfiles(null),id=state.activeProfile;activeProfile(state).notebook.songs.keep={song:freshSong()};renameProfile(state,id,'Robert');assert.equal(activeProfile(state).name,'Robert');assert.ok(activeProfile(state).notebook.songs.keep);
 assert.throws(()=>addProfile(state,' ROBERT '),/already exists/);assert.throws(()=>addProfile(state,' '),/name/);assert.throws(()=>addProfile(state,'x'.repeat(61)),/name/);
});

test('a storage failure refuses a user switch and leaves the current notebook and its draft intact',()=>{
 const state=prepareProfiles(null),first=state.activeProfile,second=addProfile(state,'Another player');activeProfile(state).notebook.draft={title:'Unsaved draft'};
 assert.throws(()=>selectProfile(state,second,()=>{throw Error('Storage full');}),/Storage full/);assert.equal(state.activeProfile,first);assert.equal(activeProfile(state).notebook.draft.title,'Unsaved draft');
});

test('legacy learning recovery runs only for the first collection, not for each new local user',()=>{
 const state=prepareProfiles(null);assert.equal(activeProfile(state).notebook.unifiedVersion,undefined);
 const next=addProfile(state,'New user'),book=state.profiles[next].notebook;assert.equal(book.unifiedVersion,1);assert.deepEqual(recoverLearningDrafts(book,null),book);
});

test('saving a profile in another tab preserves recent changes in the other users collection',()=>{
 const a=prepareProfiles(null),first=a.activeProfile,second=addProfile(a,'Other player'),b=prepareProfiles(JSON.parse(JSON.stringify(a)));selectProfile(b,second,()=>{});activeProfile(b).notebook.songs.newSong={song:freshSong()};
 mergeOtherProfiles(a,b);assert.equal(a.activeProfile,first);assert.ok(a.profiles[second].notebook.songs.newSong);assert.equal(a.profiles[first].notebook.songs.newSong,undefined);
});

test('legacy lyrics enable only their own phrase; explicit off hides lyrics in editor and print without deleting words',()=>{
 const s=freshSong(),first=s.phrases[0],second=structuredClone(first);second.id='second-phrase';s.phrases.push(second);setBarLyric(first,0,'Keep these words');
 assert.equal(phraseLyricsVisible(first),true);assert.equal(phraseLyricsVisible(second),false);assert.match(phraseSVG(first,s),/Keep these words/);
 first.showLyrics=false;assert.equal(phraseLyricsVisible(first),false);assert.doesNotMatch(phraseSVG(first,s),/Keep these words/);assert.equal(barLyric(first,0),'Keep these words');
 const printed=pagePhraseSVG(pageLayout(s)[0].pieces.find(p=>p.phrase.id===first.id),s);assert.doesNotMatch(printed,/Keep these words/);
 first.showLyrics=true;assert.match(phraseSVG(first,s),/Keep these words/);assert.equal(phraseLyricsVisible(second),false);validateSong(JSON.parse(JSON.stringify(s)));
});

test('phrase lyric visibility and hidden words survive rebar, transpose and file round trips independently',()=>{
 const s=freshSong(),p=s.phrases[0];setBarLyric(p,0,'Words for later');p.showLyrics=false;
 for(const changed of [rebar(s,[3,4]),transposed(s,1),JSON.parse(JSON.stringify(s))]){validateSong(changed);assert.equal(changed.phrases[0].showLyrics,false);assert.equal(barLyric(changed.phrases[0],0),'Words for later');}
 assert.throws(()=>validateSong({...s,phrases:[{...p,showLyrics:'yes'}]}),/lyric visibility/);
});

test('bar spacing at every setting retains every bar and the full stave width always fits its screen',()=>{
 const s=freshSong(),p=s.phrases[0];p.bars=8;p.events=[];s.key='C#';
 for(let bar=0;bar<8;bar++)for(let beat=0;beat<4;beat+=.25)p.events.push({id:`event-${bar}-${beat}`,bar,beat,staff:0,duration:.25,pitches:[spell(60+bar)],lyric:''});
 for(const width of [280,320,768,1200])for(const noteSpacing of [.45,1,1.4]){
  const g=geometry({...p,noteSpacing},s,{maxWidth:width}),fit=editorScoreFit({...g,width:g.width+48},width,300);
  assert.deepEqual(g.rows.flatMap(row=>row.bars.map(b=>b.bar)),[0,1,2,3,4,5,6,7]);assert.ok(fit.width<=width-16+1e-8);
 }
});


test('malformed stored user data is rejected instead of replacing existing music with an empty collection',()=>{
 assert.throws(()=>prepareProfiles({songs:null}),/Invalid saved notebook/);
 const state=prepareProfiles(null);activeProfile(state).notebook.songs=null;assert.throws(()=>prepareProfiles(state),/Invalid local user collection/);
});


test('removing an inactive user leaves the current user, songs and draft unchanged',()=>{
 const state=prepareProfiles(null),first=state.activeProfile,second=addProfile(state,'Other player');activeProfile(state).notebook.songs.keep={song:freshSong()};activeProfile(state).notebook.draft={title:'Keep my draft'};state.profiles[second].notebook.songs.remove={song:freshSong()};
 let saved;removeProfile(state,second,text=>saved=text);assert.equal(state.activeProfile,first);assert.ok(activeProfile(state).notebook.songs.keep);assert.equal(activeProfile(state).notebook.draft.title,'Keep my draft');assert.equal(state.profiles[second],undefined);assert.equal(prepareProfiles(JSON.parse(saved)).profiles[second],undefined);
});

test('removing the active user selects a remaining notebook without copying the removed user music into it',()=>{
 const state=prepareProfiles(null),first=state.activeProfile,second=addProfile(state,'Remaining player');activeProfile(state).notebook.songs.deleted={song:freshSong()};state.profiles[second].notebook.songs.keep={song:freshSong()};
 removeProfile(state,first,()=>{});assert.equal(state.activeProfile,second);assert.ok(activeProfile(state).notebook.songs.keep);assert.equal(activeProfile(state).notebook.songs.deleted,undefined);assert.deepEqual(state.removedProfiles,[first]);
});

test('removing the last user starts a fresh notebook and does not restore migrated or learning songs',()=>{
 const state=prepareProfiles({songs:{old:{song:freshSong()}},active:'old'}),old=state.activeProfile;
 removeProfile(state,old,()=>{});assert.notEqual(state.activeProfile,old);assert.equal(Object.keys(state.profiles).length,1);assert.equal(activeProfile(state).name,'My notebook');assert.deepEqual(activeProfile(state).notebook.songs,{});assert.equal(activeProfile(state).notebook.unifiedVersion,1);assert.equal(activeProfile(state).notebook.active,null);
});

test('a failed removal leaves every user and song untouched',()=>{
 const state=prepareProfiles(null),second=addProfile(state,'Another player');activeProfile(state).notebook.draft={title:'Keep me'};const before=structuredClone(state);
 assert.throws(()=>removeProfile(state,second,()=>{throw Error('Storage unavailable');}),/Storage unavailable/);assert.deepEqual(state,before);
});

test('a stale tab cannot restore a removed user when merging its next save',()=>{
 const state=prepareProfiles(null),second=addProfile(state,'Remove this player'),stale=structuredClone(state);removeProfile(state,second,()=>{});
 mergeOtherProfiles(state,stale);assert.equal(state.profiles[second],undefined);mergeOtherProfiles(stale,state);assert.equal(stale.profiles[second],undefined);assert.ok(stale.removedProfiles.includes(second));
});

test('a tab editing a removed user refuses to save that user again',()=>{
 const state=prepareProfiles(null),second=addProfile(state,'Another player'),stale=structuredClone(state);selectProfile(stale,second,()=>{});removeProfile(state,second,()=>{});
 assert.throws(()=>mergeOtherProfiles(stale,state),/removed in another tab/);assert.equal(state.profiles[second],undefined);
});

test('each user starts Compact and remembers their last view across reloads and profile switches',async()=>{
 const {controlMode,rememberControlMode}=await import('../dist/controls.js');
 const state=prepareProfiles(null),robert=state.activeProfile,first=activeProfile(state).notebook;first.preferences={selectionSound:false,pianoShare:.48};first.songs.keep={song:freshSong(),updated:1};const music=structuredClone(first.songs);
 assert.equal(controlMode(first.preferences?.controlsMode),'compact');assert.equal(rememberControlMode(first,'expanded'),'expanded');assert.equal(first.preferences.selectionSound,false);assert.equal(first.preferences.pianoShare,.48);assert.deepEqual(first.songs,music);
 const daughter=addProfile(state,'Rhea');let saved;const persist=text=>saved=text;
 const second=selectProfile(state,daughter,persist);assert.equal(controlMode(second.preferences?.controlsMode),'compact');rememberControlMode(second,'compact');selectProfile(state,robert,persist);
 const reloaded=prepareProfiles(JSON.parse(saved));assert.equal(controlMode(activeProfile(reloaded).notebook.preferences.controlsMode),'expanded');
 selectProfile(reloaded,daughter,()=>{});assert.equal(controlMode(activeProfile(reloaded).notebook.preferences.controlsMode),'compact');rememberControlMode(activeProfile(reloaded).notebook,'expanded');selectProfile(reloaded,robert,()=>{});assert.equal(controlMode(activeProfile(reloaded).notebook.preferences.controlsMode),'expanded');
 rememberControlMode(activeProfile(reloaded).notebook,'compact');assert.equal(controlMode(activeProfile(reloaded).notebook.preferences.controlsMode),'compact');
});
