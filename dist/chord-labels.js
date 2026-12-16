const samePosition=(a,b)=>a.bar===b.bar&&Math.abs(a.beat-b.beat)<1e-6;

// Older bass duplicates could append a second name at an occupied position.
// Keep the original label, which is also the one shown in the name field.
export function distinctChordLabels(labels){
 const kept=[];
 for(const label of labels)if(label.text.trim()&&!kept.some(c=>samePosition(c,label)))kept.push(label);
 return kept;
}
export function writeChordLabel(phrase,at,text){
 const old=phrase.chords.find(c=>samePosition(c,at));
 phrase.chords=distinctChordLabels(phrase.chords.filter(c=>!samePosition(c,at)));
 if(text.trim())phrase.chords.push({...old,bar:at.bar,beat:at.beat,text:text.trim().slice(0,100)});
}
// The learner supplies this analysis. It is an annotation on a named chord,
// not a name inferred from the voicing and not a change to the music.
export const ROMAN_MAX_LENGTH=24;
export function validRomanNumeral(value){return value===undefined||(typeof value==='string'&&value.length<=ROMAN_MAX_LENGTH&&!/[\u0000-\u001f\u007f]/.test(value));}
export function namedChordAt(phrase,at){return at&&phrase?.chords.find(c=>samePosition(c,at)&&c.text.trim());}
export function writeRomanNumeral(phrase,at,value){
 const chord=namedChordAt(phrase,at);if(!chord)throw Error('Select a named chord first.');
 if(typeof value!=='string'||!validRomanNumeral(value))throw Error('Use up to 24 characters for the Roman numeral.');
 const text=value.trim();if(text)chord.roman=text;else delete chord.roman;return chord;
}
export function eventChordLabel(phrase,event,pitch=null){
 if(pitch!=null||!event.pitches.length)return '';
 // A bass accompaniment does not own the harmony written above the treble.
 if(event.staff===1&&phrase.clef==='grand'&&phrase.events.some(e=>e.staff===0&&e.pitches.length&&samePosition(e,event)))return '';
 return phrase.chords.find(c=>samePosition(c,event))?.text||'';
}
