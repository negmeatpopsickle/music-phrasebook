import {midi,pitchName,spell,NAT} from './music.js';
export const keyboardLabel=p=>pitchName(p).replace(/-?\d+$/, '');
export function choosePianoNote(chosen,n,mode='note'){
  if(mode==='note')return [structuredClone(n)];
  return chosen.some(p=>midi(p)===midi(n))?chosen.filter(p=>midi(p)!==midi(n)):[...chosen,structuredClone(n)];
}
export function entryPitches(existing,incoming,mode='note'){
  if(mode==='note')return structuredClone(incoming.slice(-1));
  const notes=structuredClone(existing);
  for(const n of incoming)if(!notes.some(p=>midi(p)===midi(n)))notes.push({...n});
  return notes;
}
// A pending key is a ghost at the cursor. Only Add commits timing changes.
// This keeps a tentative A from rewriting existing flats or triplet groups.
export function editorPhrase(phrase,{pending=[],pendingHands,cursor,duration=1}={}){
  const p=structuredClone(phrase);
  if(pending.length&&cursor&&cursor.bar<32)p.bars=Math.max(p.bars,cursor.bar+1);
  if(pending.length&&cursor&&cursor.bar<32){
    if(pendingHands){
      if(p.clef==='bass')p.events.forEach(e=>e.staff=1);p.clef='grand';
      for(const group of pendingHands){const notes=pending.filter(n=>group.pitches.some(p=>midi(p)===midi(n)));if(notes.length)p.events.push({id:'piano-preview-'+group.staff,bar:cursor.bar,beat:cursor.beat,staff:group.staff,duration,pitches:structuredClone(notes),lyric:''});}
    }else p.events.push({id:'piano-preview',bar:cursor.bar,beat:cursor.beat,staff:cursor.staff,duration,pitches:structuredClone(pending),lyric:''});
  }
  return p;
}
export function keyboardPitch(n,key='C'){
  // White keys always mean their printed natural note, in every key signature.
  return spell(n,NAT.includes(((n%12)+12)%12)?'C':key);
}

// Chord editing changes pitches only; rhythm and following music stay intact.
export function toggleChordPitch(pitches,n){
  const present=pitches.some(p=>midi(p)===midi(n));
  if(present&&pitches.length===1)throw Error('Keep at least one note, or use Delete to remove this chord.');
  return present?structuredClone(pitches.filter(p=>midi(p)!==midi(n))):[...structuredClone(pitches),structuredClone(n)];
}
export function pianoEditNotes(pitches,pitch=null){return structuredClone(pitch==null?pitches:pitches.slice(pitch,pitch+1));}

// The metadata row has a stable place, even when no written music is selected.
export function pianoContext(p,{events=[],pitch=null,pending=[],details={},cursor}={}){
  const single=events.length===1?events[0]:null,multiple=events.length>1,at=single||cursor;
  const label=at?p.chords.find(c=>c.bar===at.bar&&Math.abs(c.beat-at.beat)<.001):null;
  const notes=pending.length?pending:single?.pitches||[];
  return {notes:pianoEditNotes(notes,pending.length?null:pitch),name:pending.length?details.chord||'':multiple?'':label?.text||'',lyric:pending.length?details.lyric||'':single?.lyric||'',enabled:!multiple&&Boolean(notes.length||label),lyricEnabled:!multiple&&Boolean(notes.length)};
}

// Move a note one octave, preserving its spelling and accidental.
function octavePitch(pitch,direction){
 const note={...pitch,step:pitch.step+(direction>0?7:-7)};
 if(midi(note)<21||midi(note)>108)throw Error('That octave is outside the 88-key piano range.');
 return note;
}

// A single note moves by an octave; a chord moves its outside voice.
export function rotateChord(pitches,direction){
 if(!pitches.length)throw Error('Select a note or chord first.');
 const notes=structuredClone(pitches).sort((a,b)=>midi(a)-midi(b)),note=direction>0?notes.shift():notes.pop();
 notes.push(octavePitch(note,direction));return notes.filter((n,i,a)=>a.findIndex(p=>midi(p)===midi(n))===i).sort((a,b)=>midi(a)-midi(b));
}

// Prepare every voicing before applying any change, including tied continuations.
// An individually selected chord tone moves alone, remaining selected after sorting.
export function chordInversions(phrase,items,direction,pitchIndex=null){
 return items.filter(i=>i.event.pitches.length).map(item=>{
  const ids=new Set(item.ids);let pitches,selectedPitch=null;
  if(items.length===1&&pitchIndex!=null&&item.event.pitches[pitchIndex]){
   pitches=structuredClone(item.event.pitches);const note=octavePitch(pitches[pitchIndex],direction);
   if(pitches.some((p,i)=>i!==pitchIndex&&midi(p)===midi(note)))throw Error('A note already occupies that octave in this chord.');
   pitches[pitchIndex]=note;pitches.sort((a,b)=>midi(a)-midi(b));selectedPitch=pitches.indexOf(note);
  }else pitches=rotateChord(item.event.pitches,direction);
  if(item.event.tieGroup)for(const e of phrase.events)if(e.tieGroup===item.event.tieGroup)ids.add(e.id);
  return {ids:[...ids],pitches,selectedPitch};
 });
}
