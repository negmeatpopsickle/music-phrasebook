import {distinctChordLabels,eventChordLabel,namedChordAt} from './chord-labels.js';
import {checkTripletTiming} from './engraving.js';
import {TICKS,ticks,near,BASE_DURATIONS,NOTE_DURATIONS,durationInfo,validDuration,writtenRhythm,eventTicks,measureTicks,validateRhythm,measureLedger} from './score-model.js';
export {TICKS,ticks,near,BASE_DURATIONS,NOTE_DURATIONS,durationInfo,validDuration} from './score-model.js';
const meter=measureTicks;
const id=()=>crypto.randomUUID();
const start=(e,m)=>e.bar*m+ticks(e.beat);
const pitchKey=ns=>ns.map(n=>`${n.step}:${n.alter}`).sort().join(',');
export function logicalEvents(p,s,{written=false}={}){const m=meter(s),result=[];for(const e of [...p.events].sort((a,b)=>a.staff-b.staff||start(a,m)-start(b,m))){const previous=result.at(-1),at=start(e,m);if(!written&&previous&&e.tieFrom&&previous.event.tieTo&&e.tieGroup&&previous.event.tieGroup===e.tieGroup&&previous.event.staff===e.staff&&previous.at+previous.length===at&&pitchKey(previous.event.pitches)===pitchKey(e.pitches)){previous.length+=eventTicks(e);previous.ids.push(e.id);previous.segments.push(structuredClone(e));previous.event.tieTo=e.tieTo;continue;}result.push({at,length:eventTicks(e),ids:[e.id],segments:[structuredClone(e)],event:structuredClone(e)});}return result;}
export function logicalEvent(p,s,eventId,options){return logicalEvents(p,s,options).find(e=>e.ids.includes(eventId));}
function splitLogical(item,m){
  // Retain the written rhythm of tied notes. A later insertion must not turn
  // two tied quaver triplets into a crotchet triplet and break their bracket.
  const keep=item.segments?.reduce((sum,e)=>sum+eventTicks(e),0)===item.length;
  const pattern=keep?item.segments:[{duration:item.length/TICKS}];
  const reuseIds=keep&&item.segments[0].id===item.event.id;
  let at=item.at,segments=[];const group=item.event.tieGroup||id();
  for(const part of pattern){
    let remaining=ticks(part.duration),firstPart=true;
    while(remaining>0){
      const bar=Math.floor(at/m),beat=at%m,available=Math.min(remaining,m-beat);
      const d=NOTE_DURATIONS.find(n=>ticks(n)<=available);if(!d)throw Error('This note needs a shorter length.');
      const length=ticks(d),e={...structuredClone(item.event),id:segments.length?(reuseIds&&firstPart?part.id:id()):item.event.id,bar,beat:beat/TICKS,duration:length/TICKS,lyric:segments.length?(keep&&firstPart?part.lyric||'':''):item.event.lyric||''};
      e.notation=keep&&near(d,part.duration)&&part.notation?structuredClone(part.notation):writtenRhythm(d);if(!(keep&&reuseIds&&pattern.length===1&&near(d,part.duration))){delete e.tieGroup;delete e.tieFrom;delete e.tieTo;}segments.push(e);at+=length;remaining-=length;firstPart=false;
    }
  }
  if(segments.length===1&&item.segments?.length===1&&item.segments[0].id===item.event.id&&item.event.tieGroup)Object.assign(segments[0],{tieGroup:item.event.tieGroup,tieFrom:item.event.tieFrom,tieTo:item.event.tieTo});
  if(segments.length>1&&item.event.pitches.length)segments.forEach((e,i)=>Object.assign(e,{tieGroup:group,tieFrom:i>0,tieTo:i<segments.length-1}));return segments;
}
// Completed groups can include rests and mixed values (a crotchet triplet and
// a quaver triplet are three quaver units together). Never draw a boxed 3 on
// a lone note while a group is still being entered.
export function tupletGroups(events,s){
  const groups=[],spans=[3,6,12,24,48,96,192],m=meter(s);let pending=[],total=0;
  const reset=()=>{pending=[];total=0;};
  for(const e of [...events].sort((a,b)=>a.staff-b.staff||start(a,m)-start(b,m))){
    const previous=pending.at(-1);
    if(!durationInfo(e).triplet){reset();continue;}
    if(previous&&(previous.staff!==e.staff||previous.bar!==e.bar||start(previous,m)+ticks(previous.duration)!==start(e,m)))reset();
    pending.push(e);total+=eventTicks(e);
    if(pending.length>1&&spans.includes(total)){groups.push(pending);reset();}
  }
  return groups;
}
export function beatLabel(beat){const whole=Math.floor(beat+1e-6),part=ticks(beat-whole),fraction=({8:'⅓',16:'⅔',6:'¼',12:'½',18:'¾'})[part];return String(whole+1)+(part?(fraction?' + '+fraction:' + '+Number((part/TICKS).toFixed(3))):'');}

export function writeTimeline(p,s,items,chords=p.chords,minBars=p.bars){const m=meter(s),last=Math.max(0,...items.map(e=>e.at+e.length),...chords.map(c=>start(c,m)+1)),bars=Math.max(minBars,Math.ceil(last/m));if(bars>32)throw Error('This phrase has reached 32 bars. Start another phrase.');const events=items.flatMap(e=>splitLogical(e,m));repairTieLinks(events,s);if(events.length>1024)throw Error('This phrase has reached its note limit.');validateRhythm({...p,events,bars},s);p.events=events;p.chords=structuredClone(distinctChordLabels(chords));p.bars=bars;return p;}
function shiftedChords(p,s,from,delta,staff){const m=meter(s);return p.chords.map(c=>{let at=start(c,m);if(staff===0&&at>=from)at+=delta;return {...c,bar:Math.floor(at/m),beat:(at%m)/TICKS};});}
export function cursorAt(at,s,staff=0){const m=meter(s),t=ticks(at);return {bar:Math.floor(t/m),beat:(t%m)/TICKS,staff};}
export function snapCursor(at,s,staff=0,duration=1){const info=durationInfo(duration),unit=info.triplet?info.base*2/3:Math.min(info.base,.5),m=meter(s),t=Math.max(0,ticks(at)),bar=Math.floor(t/m),within=(t%m)/TICKS;return cursorAt(bar*m/TICKS+Math.min(m/TICKS,Math.round(within/unit)*unit),s,staff);}
export function endCursor(p,s,staff=0){return cursorAt(Math.max(0,...logicalEvents(p,s).filter(e=>e.event.staff===staff).map(e=>(e.at+e.length)/TICKS)),s,staff);}

export function insertEvent(p,s,cursor,pitches,duration,extra={}){const m=meter(s),at=start(cursor,m),length=ticks(duration),lane=logicalEvents(p,s).filter(i=>i.event.staff===cursor.staff),held=lane.some(i=>i.at<at&&i.at+i.length>at),next=lane.find(i=>i.at>=at),gap=held?0:next?next.at-at:length,delta=Math.max(0,length-gap),items=[];for(const item of logicalEvents(p,s)){if(item.event.staff!==cursor.staff){items.push(item);continue;}if(item.at>=at){items.push({...item,at:item.at+delta});continue;}if(item.at+item.length>at){items.push({...item,length:at-item.at});items.push({...item,at:at+length,length:item.at+item.length-at,event:{...item.event,id:id(),lyric:''}});}else items.push(item);}const e={id:id(),staff:cursor.staff,pitches:structuredClone(pitches),lyric:extra.lyric||'',...(extra.staccato===true&&pitches.length?{staccato:true}:{})};items.push({at,length,ids:[e.id],event:e});const chords=shiftedChords(p,s,at,delta,cursor.staff);if(extra.chord)chords.push({bar:cursor.bar,beat:cursor.beat,text:extra.chord,...(extra.roman!==undefined?{roman:extra.roman}:{})});writeTimeline(p,s,items,chords);return {id:e.id,end:(at+length)/TICKS};}
export function resizeEvent(p,s,eventId,duration){const items=logicalEvents(p,s),target=items.find(e=>e.ids.includes(eventId));if(!target)return;const end=target.at+target.length,delta=ticks(duration)-target.length;target.length=ticks(duration);for(const item of items)if(item!==target&&item.event.staff===target.event.staff&&item.at>=end)item.at+=delta;writeTimeline(p,s,items,shiftedChords(p,s,end,delta,target.event.staff));return target.event.id;}
export function copyEvent(p,s,eventId,pitch=null,options){const item=logicalEvent(p,s,eventId,options);if(!item)return null;const chord=eventChordLabel(p,item.event,pitch),roman=chord?namedChordAt(p,item.event)?.roman:undefined;return {pitches:structuredClone(pitch==null?item.event.pitches:[item.event.pitches[pitch]].filter(Boolean)),duration:item.length/TICKS,lyric:item.event.lyric||'',chord,...(roman!==undefined?{roman}:{}),...(item.event.staccato===true?{staccato:true}:{})};}
export function duplicateEvent(p,s,eventId,pitch=null,options){const item=logicalEvent(p,s,eventId,options),copy=copyEvent(p,s,eventId,pitch,options);if(!item||!copy)return;return insertEvent(p,s,cursorAt((item.at+item.length)/TICKS,s,item.event.staff),copy.pitches,copy.duration,copy);}
export function toggleTie(p,s,eventId){const item=logicalEvent(p,s,eventId);if(!item?.event.pitches.length)throw Error('Select a note or chord to tie.');if(item.ids.length>1){for(const e of p.events)if(item.ids.includes(e.id)){delete e.tieGroup;delete e.tieFrom;delete e.tieTo;}return false;}const next=logicalEvents(p,s).find(n=>n.event.staff===item.event.staff&&n.at===item.at+item.length);if(!next||pitchKey(next.event.pitches)!==pitchKey(item.event.pitches))throw Error('A tie joins adjacent notes or chords with the same pitches.');const group=id(),parts=[...item.ids,...next.ids];parts.forEach((eid,i)=>{const e=p.events.find(e=>e.id===eid);Object.assign(e,{tieGroup:group,tieFrom:i>0,tieTo:i<parts.length-1});});return true;}
export function retimePhrase(p,oldSong,newSong){const items=logicalEvents(p,oldSong),old=meter(oldSong),m=meter(newSong),chords=p.chords.map(c=>{const at=start(c,old);return {...c,bar:Math.floor(at/m),beat:(at%m)/TICKS};});writeTimeline(p,newSong,items,chords,Math.ceil(p.bars*old/m));return p;}

// Work on each logical note once, even when both ends of a tie are selected.
export function selectedItems(p,s,eventIds,options){const chosen=new Set(eventIds);return logicalEvents(p,s,options).filter(item=>item.ids.some(id=>chosen.has(id)));}
export function resizeEvents(p,s,eventIds,value,options){
  const items=logicalEvents(p,s,options),chosen=new Set(selectedItems(p,s,eventIds,options).map(e=>e.event.id)),changes=[];
  for(const item of items)if(chosen.has(item.event.id)){const length=ticks(typeof value==='function'?value(item.length/TICKS):value);if(length<=0)throw Error('Choose a note length.');changes.push({at:item.at+item.length,delta:length-item.length,staff:item.event.staff});item.length=length;}
  if(options?.ripple===false){
    // Duration edits consume available silence; every written onset stays put.
    for(const staff of [0,1]){let end=0;for(const item of items.filter(i=>i.event.staff===staff).sort((a,b)=>a.at-b.at)){if(item.at<end)throw Error('There is not enough rest space for that length. Later notes have been kept in place.');end=item.at+item.length;}}
    writeTimeline(p,s,items);return [...chosen];
  }
  for(const item of items)item.at+=changes.filter(c=>c.staff===item.event.staff&&c.at<=item.at).reduce((n,c)=>n+c.delta,0);
  const m=meter(s),chords=p.chords.map(c=>{let at=start(c,m);at+=changes.filter(n=>n.staff===0&&n.at<=at).reduce((v,n)=>v+n.delta,0);return {...c,bar:Math.floor(at/m),beat:(at%m)/TICKS};});
  writeTimeline(p,s,items,chords);return [...chosen];
}
export function tripletSelectionStatus(p,s,eventIds,options){
  const items=selectedItems(p,s,eventIds,options).sort((a,b)=>a.at-b.at);
  if(items.length!==3)return {ok:false,message:`${items.length} of 3 notes selected. Select three separate notes or chords along one stave.`,items};
  if(items.some(e=>e.event.staff!==items[0].event.staff))return {ok:false,message:'Select all three notes on the same stave.',items};
  if(items.some(e=>e.length!==items[0].length))return {ok:false,message:'The selected notes have different lengths. Choose one note length for all three, then tap 3.',items};
  const lane=logicalEvents(p,s,options).filter(e=>e.event.staff===items[0].event.staff),indices=items.map(e=>lane.findIndex(n=>n.event.id===e.event.id));
  if(indices.some((n,i)=>i&&n!==indices[i-1]+1))return {ok:false,message:'Select three neighbouring notes, including any note or rest between them.',items};
  const info=durationInfo(items[0].length/TICKS);if(info.dotted||!BASE_DURATIONS.includes(info.base))return {ok:false,message:'Choose an undotted note length for all three, then tap 3.',items};
  return {ok:true,message:'Three notes selected. Tap 3 to make or remove the triplet.',items,info};
}
export function tripletEvents(p,s,eventIds,options){
  const status=tripletSelectionStatus(p,s,eventIds,options);if(!status.ok)throw Error(status.message);
  const {items:chosen,info}=status;checkTripletTiming(info.base);
  const m=meter(s),from=chosen[0].at,end=chosen.at(-1).at+chosen.at(-1).length,length=ticks(info.base*(info.triplet?1:2/3)),newEnd=from+length*3,delta=newEnd-end,ids=new Set(chosen.map(e=>e.event.id)),starts=new Map(chosen.map((e,i)=>[e.event.id,from+i*length]));
  const items=logicalEvents(p,s,options).map(item=>ids.has(item.event.id)?{...item,at:starts.get(item.event.id),length}:item.event.staff===chosen[0].event.staff&&item.at>=end?{...item,at:item.at+delta}:item);
  const chords=p.chords.map(c=>{let at=start(c,m);if(chosen[0].event.staff===0){if(at>=end)at+=delta;else if(at>=from){let index=chosen.findLastIndex(e=>e.at<=at);at=from+index*length+Math.min(at-chosen[index].at,length);}}return {...c,bar:Math.floor(at/m),beat:(at%m)/TICKS};});
  writeTimeline(p,s,items,chords);return [...ids];
}
export function tieEvents(p,s,eventIds,options){
  const items=selectedItems(p,s,eventIds,options).sort((a,b)=>a.at-b.at);
  if(items.length===1&&(items[0].ids.length>1||items[0].event.tieGroup))return toggleTie(p,s,items[0].event.id);
  if(items.length!==2)throw Error('Select two adjacent notes or chords with matching pitches to tie.');
  if(items[0].event.staff!==items[1].event.staff||items[0].at+items[0].length!==items[1].at||pitchKey(items[0].event.pitches)!==pitchKey(items[1].event.pitches)||!items[0].event.pitches.length)throw Error('A tie joins two adjacent notes or chords with the same pitches on one stave.');
  const group=id(),parts=items.flatMap(e=>e.ids);parts.forEach((eid,i)=>Object.assign(p.events.find(e=>e.id===eid),{tieGroup:group,tieFrom:i>0,tieTo:i<parts.length-1}));return true;
}
export function duplicateEvents(p,s,eventIds,pitch=null,options){
  const chosen=selectedItems(p,s,eventIds,options);if(!chosen.length)return [];
  if(chosen.length===1)return [duplicateEvent(p,s,chosen[0].event.id,pitch,options).id];
  const m=meter(s),from=Math.min(...chosen.map(e=>e.at)),end=Math.max(...chosen.map(e=>e.at+e.length)),span=end-from,staffs=new Set(chosen.map(e=>e.event.staff)),items=[];
  for(const item of logicalEvents(p,s,options)){if(!staffs.has(item.event.staff)||item.at+item.length<=end)items.push(item);else if(item.at>=end)items.push({...item,at:item.at+span});else{items.push({...item,length:end-item.at});items.push({...item,at:end+span,length:item.at+item.length-end,event:{...item.event,id:id(),lyric:''}});}}
  const copies=chosen.map(item=>({...item,at:end+item.at-from,event:{...item.event,id:id()}}));items.push(...copies);
  const chords=p.chords.map(c=>{let at=start(c,m);if(staffs.has(0)&&at>=end)at+=span;return {...c,bar:Math.floor(at/m),beat:(at%m)/TICKS};});
  for(const item of chosen.filter(e=>e.event.staff===0))for(const c of p.chords.filter(c=>start(c,m)===item.at)){const at=end+item.at-from;chords.push({...c,bar:Math.floor(at/m),beat:(at%m)/TICKS});}
  writeTimeline(p,s,items,chords);return copies.map(e=>e.event.id);
}

// Close only unwritten gaps in this measure and stave. Explicit rests, note
// lengths, IDs, lyrics and the other stave are kept. Caller checkpoints undo.
export function closeMeasureGaps(p,s,bar,staff){
  const ledger=measureLedger(p,s,bar,staff),moves=new Map();let at=0;
  for(const segment of ledger.segments)if(segment.event){moves.set(segment.event.id,at);at+=segment.length;}
  const events=p.events.map(e=>moves.has(e.id)?{...e,beat:moves.get(e.id)/TICKS}:e);
  const chords=p.chords.map(c=>{if(staff!==0||c.bar!==bar)return {...c};const event=ledger.events.find(e=>near(e.beat,c.beat));return event?{...c,beat:moves.get(event.id)/TICKS}:{...c};});
  validateRhythm({...p,events},s);p.events=events;p.chords=chords;return {bar,beat:at/TICKS,staff};
}

export function repairTieLinks(events,s){
  const m=meter(s);
  for(const e of events)if(e.tieGroup){
    const adjacent=(other,forward)=>other!==e&&other.staff===e.staff&&other.tieGroup===e.tieGroup&&pitchKey(other.pitches)===pitchKey(e.pitches)&&(forward?start(e,m)+eventTicks(e)===start(other,m):start(other,m)+eventTicks(other)===start(e,m));
    if(e.tieTo&&!events.some(n=>n.tieFrom&&adjacent(n,true)))e.tieTo=false;
    if(e.tieFrom&&!events.some(n=>n.tieTo&&adjacent(n,false)))e.tieFrom=false;
    if(!e.tieTo&&!e.tieFrom)delete e.tieGroup;else delete e.staccato;
  }
}
