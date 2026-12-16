import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assertCurrentNotebook,mountSaveLifecycle} from '../dist/autosave.js';
import {prepareProfiles,activeProfile,addProfile,mergeOtherProfiles} from '../dist/profiles.js';
import {freshSong,hasContent,prepareReadableNotebook} from '../dist/notebook.js';
import {insertEvent,cursorAt} from '../dist/rhythm.js';
import {spell,validateSong} from '../dist/music.js';

function target(){const events=new Map();return {visibilityState:'visible',addEventListener:(type,fn)=>events.set(type,fn),removeEventListener:type=>events.delete(type),fire:(type,e={})=>events.get(type)?.(e)};}
function turnaround(){const s=freshSong();s.key='Bb';s.phrases[0].bars=2;for(const [beat,notes]of [[0,[60,63,67,70]],[2,[57,60,63,67]],[4,[58,62,65,69]]])insertEvent(s.phrases[0],s,cursorAt(beat,s),notes.map(n=>spell(n,'Bb')),2);validateSong(s);return s;}

test('an untitled Bb turnaround is saved content and reopens with its notes and lengths intact',()=>{
 const s=turnaround(),state=prepareProfiles(null);assert.equal(s.title,'');assert.equal(hasContent(s),true);activeProfile(state).notebook.songs.idea={song:s,updated:1};activeProfile(state).notebook.active='idea';
 const book=prepareReadableNotebook(activeProfile(prepareProfiles(JSON.parse(JSON.stringify(state)))).notebook);assert.deepEqual(book.songs.idea.song,s);assert.equal(book.active,'idea');
});
test('mobile page hiding, history navigation and freezing flush without depending on beforeunload or a timer',()=>{
 const document=target(),window=target(),s=turnaround();let persisted;const dispose=mountSaveLifecycle({document,window,save:()=>{persisted=JSON.stringify(s);return true;}});
 document.fire('visibilitychange');assert.equal(persisted,undefined);
 for(const [surface,type]of [[document,'visibilitychange'],[window,'pagehide'],[document,'freeze']]){persisted=null;document.visibilityState='hidden';surface.fire(type,{persisted:true});assert.deepEqual(JSON.parse(persisted),s);}
 dispose();persisted=null;window.fire('pagehide');document.fire('visibilitychange');assert.equal(persisted,null);
});
test('failed saving requests a navigation warning; successful saving leaves Back unrestricted',()=>{
 const document=target(),window=target();let succeeds=false,prevented=false;mountSaveLifecycle({document,window,save:()=>succeeds});
 const event={preventDefault:()=>prevented=true};window.fire('beforeunload',event);assert.equal(prevented,true);assert.equal(event.returnValue,'');
 succeeds=true;prevented=false;window.fire('beforeunload',{preventDefault:()=>prevented=true});assert.equal(prevented,false);
});
test('a stale history entry cannot overwrite newer songs or edits for the same profile',()=>{
 const state=prepareProfiles(null),id=state.activeProfile,base=JSON.stringify(activeProfile(state).notebook),latest=structuredClone(state);activeProfile(latest).notebook.songs.turnaround={song:turnaround(),updated:2};let storage=JSON.stringify(latest);
 assert.throws(()=>{assertCurrentNotebook(JSON.parse(storage),id,base);storage=JSON.stringify(state);},/changed in another tab/);assert.deepEqual(JSON.parse(storage),latest);
 const current=JSON.stringify(activeProfile(latest).notebook);assert.doesNotThrow(()=>assertCurrentNotebook(latest,id,current));delete latest.profiles[id];assert.throws(()=>assertCurrentNotebook(latest,id,current),/changed in another tab/);
});
test('other profiles can save independently and a successful own save establishes the next baseline',()=>{
 const state=prepareProfiles(null),id=state.activeProfile,base=JSON.stringify(activeProfile(state).notebook),other=addProfile(state,'Other player'),latest=structuredClone(state);latest.profiles[other].notebook.songs.new={song:turnaround()};
 assert.doesNotThrow(()=>assertCurrentNotebook(latest,id,base));mergeOtherProfiles(state,latest);assert.ok(state.profiles[other].notebook.songs.new);
 activeProfile(state).notebook.songs.mine={song:turnaround()};const written=JSON.parse(JSON.stringify(state)),next=JSON.stringify(activeProfile(state).notebook);assert.doesNotThrow(()=>assertCurrentNotebook(written,id,next));
 assert.doesNotThrow(()=>assertCurrentNotebook(null,id,null));
});
test('unreadable saved music and drafts are preserved for recovery across repeated reopening',()=>{
 const bad=turnaround();bad.phrases[0].events[0].duration=99;const db={songs:{bad:{song:bad,updated:1},good:{song:turnaround(),updated:2}},active:'bad',draft:structuredClone(bad)},before=structuredClone(db),next=prepareReadableNotebook(db);
 assert.deepEqual(db,before);assert.equal(next.active,null);assert.equal(next.draft,null);assert.deepEqual(next.songs.good,db.songs.good);assert.equal(next.songs.bad,undefined);assert.deepEqual(next.unreadableSongs.bad.entry,db.songs.bad);assert.equal(Object.keys(next.unreadableSongs).length,2);
 const reopened=prepareReadableNotebook(JSON.parse(JSON.stringify(next)));assert.deepEqual(reopened,next);
});

test('the 140 percent slider and legacy floating-point endpoint survive save, import and reopening',async()=>{
 const {ensurePracticeLayout}=await import('../dist/practice-layout.js');
 const s=turnaround(),box=ensurePracticeLayout(s).items[0];box.spacing=140*.01;
 assert.equal(box.spacing,1.4000000000000001);
 const expected=structuredClone(s);expected.practiceLayout.items[0].spacing=1.4;
 const imported=validateSong(JSON.parse(JSON.stringify(s)));assert.deepEqual(imported,expected);
 const db={songs:{idea:{song:s,updated:1}},active:'idea',draft:structuredClone(s)},before=structuredClone(db);
 const next=prepareReadableNotebook(JSON.parse(JSON.stringify(db)));
 assert.deepEqual(db,before);assert.equal(next.active,'idea');assert.deepEqual(next.songs.idea.song,expected);assert.deepEqual(next.draft,expected);
 for(let percent=25;percent<=140;percent++){box.spacing=percent/100;assert.doesNotThrow(()=>validateSong(s));}
 for(const spacing of [.249,1.4001,1.41,'1.4',null]){box.spacing=spacing;assert.throws(()=>validateSong(s),/Invalid phrase box settings/);}
});

test('previously quarantined spacing-bug songs return without losing music, changing other layout data or duplicating identical imports',async()=>{
 const {ensurePracticeLayout,addPracticeText}=await import('../dist/practice-layout.js');
 const s=turnaround();ensurePracticeLayout(s).items[0].spacing=140*.01;addPracticeText(s).text='Keep this annotation';
 const expected=structuredClone(s);expected.practiceLayout.items[0].spacing=1.4;
 const bad=structuredClone(s);bad.practiceLayout.items[0].width=0;
 const db={songs:{other:{song:turnaround(),updated:2}},active:'other',unreadableSongs:{idea:{entry:{song:s,updated:1},error:'Invalid phrase box settings.'},bad:{entry:{song:bad,updated:3},error:'Invalid practice object.'}}};
 const before=structuredClone(db),next=prepareReadableNotebook(db);
 assert.deepEqual(db,before);assert.equal(next.active,'other');assert.deepEqual(next.songs.idea,{song:expected,updated:1});
 assert.deepEqual(next.songs.other,db.songs.other);assert.equal(next.unreadableSongs.idea,undefined);assert.deepEqual(next.unreadableSongs.bad,db.unreadableSongs.bad);
 assert.deepEqual(prepareReadableNotebook(JSON.parse(JSON.stringify(next))),next);
 db.songs.imported={song:expected,updated:4};const imported=prepareReadableNotebook(db);
 assert.equal(imported.songs.idea,undefined);assert.deepEqual(imported.songs.imported,db.songs.imported);assert.equal(imported.unreadableSongs.idea,undefined);
 db.songs.idea={song:turnaround(),updated:5};const collision=prepareReadableNotebook(db);
 assert.deepEqual(collision.songs.idea,db.songs.idea);assert.deepEqual(collision.unreadableSongs.idea,db.unreadableSongs.idea);
});
