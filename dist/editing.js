import {TICKS,ticks,eventTicks,measureTicks,validateRhythm,validDuration} from './score-model.js';
import {validRomanNumeral} from './chord-labels.js';
import {logicalEvents,selectedItems,writeTimeline,cursorAt} from './rhythm.js';

export function selectionBox(a,b){return {x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),width:Math.abs(b.x-a.x),height:Math.abs(b.y-a.y)};}
export function notesInBox(targets,box){return targets.filter(t=>t.heads.some(h=>h.x+7>=box.x&&h.x-7<=box.x+box.width&&h.y+5>=box.y&&h.y-5<=box.y+box.height)).map(t=>t.id);}

const marker='PIANO_PHRASE_SELECTION\n';
export function copyMusic(p,s,ids,pitch=null){
  const chosen=selectedItems(p,s,ids,{written:true});if(!chosen.length)return null;
  const from=Math.min(...chosen.map(e=>e.at)),staff=Math.min(...chosen.map(e=>e.event.staff)),end=Math.max(...chosen.map(e=>e.at+e.length));
  const copied=new Set(chosen.map(i=>i.event.id)),events=chosen.map(item=>{const e=structuredClone(item.event);if(chosen.length===1&&pitch!=null)e.pitches=e.pitches[pitch]?[e.pitches[pitch]]:[];return {...e,at:item.at-from,staff:e.staff-staff};});
  // An isolated end of a tie is an ordinary attack when pasted.
  for(const e of events)if(e.tieGroup){const item=chosen.find(i=>i.event.id===e.id),at=item.at;
    e.tieFrom=Boolean(e.tieFrom&&chosen.some(i=>copied.has(i.event.id)&&i.event.tieGroup===e.tieGroup&&i.at+i.length===at));
    e.tieTo=Boolean(e.tieTo&&chosen.some(i=>copied.has(i.event.id)&&i.event.tieGroup===e.tieGroup&&i.at===at+item.length));
    if(!e.tieFrom&&!e.tieTo)delete e.tieGroup;
  }
  const m=measureTicks(s),chords=chosen.length===1&&pitch!=null?[]:p.chords.filter(c=>chosen.some(i=>i.event.staff===0&&i.at===c.bar*m+ticks(c.beat))).map(c=>({at:c.bar*m+ticks(c.beat)-from,text:c.text,...(c.roman!==undefined?{roman:c.roman}:{})}));
  return {format:'piano-phrase-selection',version:1,span:end-from,events,chords};
}
export function clipboardText(clip){return marker+JSON.stringify(clip);}
export function parseMusicClipboard(text){
  if(typeof text!=='string'||text.length>1024*1024||!text.startsWith(marker))return null;
  try{const c=JSON.parse(text.slice(marker.length));if(c.format!=='piano-phrase-selection'||c.version!==1||!Number.isInteger(c.span)||c.span<1||c.span>12288||!Array.isArray(c.events)||!c.events.length||c.events.length>1024||!Array.isArray(c.chords)||c.chords.length>128)return null;
    for(const e of c.events){if(!Number.isInteger(e.at)||e.at<0||![0,1].includes(e.staff)||!validDuration(e.duration)||eventTicks(e)<=0||e.at+eventTicks(e)>c.span||!Array.isArray(e.pitches)||e.pitches.length>16||typeof e.lyric!=='string'||e.lyric.length>200)return null;
      for(const n of e.pitches){if(!Number.isInteger(n.step)||n.step<0||n.step>63||!Number.isInteger(n.alter)||Math.abs(n.alter)>2)return null;const midi=(Math.floor(n.step/7)+1)*12+[0,2,4,5,7,9,11][n.step%7]+n.alter;if(midi<21||midi>108)return null;}
    }
    for(const label of c.chords)if(!Number.isInteger(label.at)||label.at<0||label.at>=c.span||typeof label.text!=='string'||label.text.length>100||!validRomanNumeral(label.roman))return null;
    return c;
  }catch{return null;}
}
export function pasteMusic(p,s,cursor,clip){
  // Treat clipboard text as untrusted portable input, including internal copies.
  clip=parseMusicClipboard(clipboardText(clip));if(!clip)throw Error('The clipboard does not contain a Music Phrasebook selection.');
  const both=clip.events.some(e=>e.staff===1);if(both&&p.clef!=='grand')throw Error('Add the bass stave before pasting music for both staves.');
  const m=measureTicks(s),at=cursor.bar*m+ticks(cursor.beat),baseStaff=both?0:cursor.staff,staffs=new Set(clip.events.map(e=>e.staff+baseStaff)),items=[],deltas=new Map(),original=logicalEvents(p,s);
  for(const staff of staffs){const lane=original.filter(i=>i.event.staff===staff),held=lane.some(i=>i.at<at&&i.at+i.length>at),next=lane.find(i=>i.at>=at),gap=held?0:next?next.at-at:clip.span;deltas.set(staff,Math.max(0,clip.span-gap));}
  for(const item of original){if(!staffs.has(item.event.staff)||item.at+item.length<=at){items.push(item);continue;}
    if(item.at>=at)items.push({...item,at:item.at+deltas.get(item.event.staff)});
    else {items.push({...item,length:at-item.at});items.push({...item,at:at+clip.span,length:item.at+item.length-at,event:{...item.event,id:crypto.randomUUID(),lyric:''}});}
  }
  const groups=new Map(),batch=crypto.randomUUID();
  for(const source of clip.events){const e=structuredClone(source),pos=at+e.at;delete e.at;e.id=crypto.randomUUID();e.staff+=baseStaff;e.pasteBatch=batch;
    if(e.tieGroup){if(!groups.has(e.tieGroup))groups.set(e.tieGroup,crypto.randomUUID());e.tieGroup=groups.get(e.tieGroup);}
    Object.assign(e,cursorAt(pos/TICKS,s,e.staff));items.push({at:pos,length:eventTicks(e),ids:[e.id],segments:[structuredClone(e)],event:e});
  }
  const chords=p.chords.map(c=>{let pos=c.bar*m+ticks(c.beat);if(pos>=at)pos+=deltas.get(0)||0;const {bar,beat}=cursorAt(pos/TICKS,s,0);return {...c,bar,beat};});
  for(const c of clip.chords)if(baseStaff===0){const {bar,beat}=cursorAt((at+c.at)/TICKS,s,0);chords.push({bar,beat,text:c.text,...(c.roman!==undefined?{roman:c.roman}:{})});};
  const draft=structuredClone(p);writeTimeline(draft,s,items,chords);validateRhythm(draft,s);
  const ids=draft.events.filter(e=>e.pasteBatch===batch).map(e=>e.id);for(const e of draft.events)delete e.pasteBatch;
  p.events=draft.events;p.chords=draft.chords;p.bars=draft.bars;return {ids,end:(at+clip.span)/TICKS};
}

// Resolve a chord tone from engraved head positions, including displaced seconds.
// This also works when a double click lands in the transparent note hit area.
export function chordPitchAt(heads,point){
  let nearest=null,distance=Infinity;
  for(const h of heads){if(!Number.isInteger(h.pitch)||h.pitch<0)continue;const d=(h.x-point.x)**2+(h.y-point.y)**2;if(d<distance){nearest=h.pitch;distance=d;}}
  return nearest;
}

// A deleted treble chord owns the name above it, even when bass notes remain.
// Deleting only bass accompaniment keeps the name of a surviving treble chord.
export function deleteMusicEvents(p,ids){
 const chosen=new Set(ids),removed=p.events.filter(e=>chosen.has(e.id));p.events=p.events.filter(e=>!chosen.has(e.id));
 const same=(a,b)=>a.bar===b.bar&&ticks(a.beat)===ticks(b.beat);
 p.chords=p.chords.filter(label=>{
  const at=removed.filter(e=>e.pitches.length&&same(e,label));if(!at.length)return true;
  const remaining=p.events.filter(e=>e.pitches.length&&same(e,label));
  return remaining.length>0&&(!at.some(e=>e.staff===0)||remaining.some(e=>e.staff===0));
 });
 return removed;
}
