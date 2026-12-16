import {hasLegacyPracticeSpacing} from './practice-validation.js';
import {ensurePracticeLayout} from './practice-layout.js';
import {restoreLearning,learningSong} from './learn-model.js';
import {emptySong,demoSong,uid,validateSong} from './music.js';
// Keep unreadable browser records intact for recovery instead of deleting them.
export function prepareReadableNotebook(db){
 const next=structuredClone(db);
 for(const [id,entry]of Object.entries(next.songs)){
  try{validateSong(entry.song);}catch(error){next.unreadableSongs??={};next.unreadableSongs[id]={entry,error:error.message};delete next.songs[id];if(next.active===id)next.active=null;}
 }
 if(next.draft)try{validateSong(next.draft);}catch(error){next.unreadableSongs??={};next.unreadableSongs[uid()]={entry:{song:next.draft},error:error.message};next.draft=null;}
 // Restore songs previously quarantined solely because of the old slider.
 // Never overwrite live music or discard an entry that still fails validation.
 for(const [id,recovery] of Object.entries(next.unreadableSongs||{})){
  if(!hasLegacyPracticeSpacing(recovery?.entry?.song)||Object.hasOwn(next.songs,id))continue;
  const entry=structuredClone(recovery.entry);
  try{validateSong(entry.song);}catch{continue;}
  // A manually re-imported identical song is already safe in the notebook.
  if(!Object.values(next.songs).some(saved=>JSON.stringify(saved.song)===JSON.stringify(entry.song))){
   if(!Number.isFinite(entry.updated))entry.updated=Date.now();
   next.songs[id]=entry;
  }
  delete next.unreadableSongs[id];
 }
 return next;
}
export function freshSong(){const s=emptySong();s.title='';s.phrases[0].name='Phrase 1';s.phrases[0].clef='treble';s.phrases[0].bars=1;return s;}
export function hasContent(song){return Boolean(song.title.trim()||song.composer.trim()||song.phrases.some(p=>p.events.length||p.chords.length||p.lyrics.trim()||p.barLyrics?.some(t=>t?.trim()))||song.practiceLayout?.items.some(i=>i.type==='text'?i.text.trim():i.source?.phrase.events.length||i.source?.phrase.chords.length));}
function signature(song){return JSON.stringify({...song,pages:undefined,phrases:song.phrases.map(p=>({...p,id:undefined,x:undefined,y:undefined,width:undefined,page:undefined,events:p.events.map(e=>({...e,id:undefined}))}))});}
export function untouchedExample(song){return signature(song)===signature(demoSong());}
export function prepareNotebook(db){if(db.uiVersion===2)return db;const next=structuredClone(db);for(const[id,entry]of Object.entries(next.songs)){if(untouchedExample(entry.song))delete next.songs[id];}next.active=null;next.draft=null;next.uiVersion=2;return next;}

export function recoverLearningDrafts(db,raw){
  if(db.unifiedVersion===1)return db;
  const next=structuredClone(db),drafts=restoreLearning(raw);
  const content=s=>JSON.stringify([s.title,s.phrases.flatMap(p=>p.events.map(e=>e.pitches))]);
  for(const name of ['melody','challenge']){const d=drafts[name];if(!d.notes.length)continue;const s=learningSong(d.notes,d.title,d.spelling),saved=d.savedId&&next.songs[d.savedId]?.song;if(saved&&content(saved)===content(s))continue;if(saved)s.title+=' · draft';next.songs[uid()]={song:s,updated:Date.now()};}
  next.unifiedVersion=1;return next;
}

// Older visits saved the original two-bar starter as a draft. Migrate only
// that exact untouched template, once per notebook, never a saved song.
const starterShape=value=>JSON.stringify(value,(key,v)=>key==='id'?undefined:v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
export function prepareStarterDraft(db){
 if(db.starterBarsVersion===1)return db;
 const next=structuredClone(db);next.starterBarsVersion=1;
 const draft=next.draft;if(!draft||draft.phrases?.length!==1)return next;
 const expected=freshSong();expected.phrases[0].id=draft.phrases[0].id;expected.phrases[0].bars=2;
 const {practiceLayout,...music}=draft;
 if(starterShape(music)!==starterShape(expected))return next;
 if(practiceLayout){ensurePracticeLayout(expected);if(starterShape(practiceLayout)!==starterShape(expected.practiceLayout))return next;}
 draft.phrases[0].bars=1;
 // Its generated page box will be recalculated for the shorter starter.
 delete draft.practiceLayout;return next;
}

export function deleteNotebookSong(db,id){
 if(!db.songs[id])throw Error('This song is no longer saved.');
 db.deletedSong={id,entry:structuredClone(db.songs[id])};delete db.songs[id];
 if(db.active===id){db.active=null;db.draft=null;}
}
// Roll back the active notebook in place if its deletion cannot be persisted.
export function commitSongDeletion(db,id,persist){
 const before=structuredClone(db);
 deleteNotebookSong(db,id);
 let committed=false;
 try{committed=persist()===true;return committed;}
 finally{
  if(!committed){for(const key of Object.keys(db))delete db[key];Object.assign(db,before);}
 }
}
export function restoreNotebookSong(db){
 const deleted=db.deletedSong;if(!deleted)return null;
 const id=db.songs[deleted.id]?uid():deleted.id;db.songs[id]=deleted.entry;delete db.deletedSong;return id;
}
