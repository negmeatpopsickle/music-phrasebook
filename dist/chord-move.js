import {logicalEvents,writeTimeline,cursorAt} from './rhythm.js';
import {TICKS,ticks,measureTicks,durationInfo} from './score-model.js';
import {staffAtPoint} from './music.js';
import {insertionPosition} from './insertion.js';

// A labelled voicing split across the staves travels together when its parts
// share the same onset and length. Independent accompaniment stays in place.
export function chordMoveItems(p,s,id){
 const items=logicalEvents(p,s),target=items.find(i=>i.ids.includes(id));if(!target)return [];
 const m=measureTicks(s),label=p.chords.some(c=>c.bar*m+ticks(c.beat)===target.at);
 return label&&target.event.pitches.length?items.filter(i=>i.event.pitches.length&&i.at===target.at&&i.length===target.length):[target];
}
export function chordDropPosition(g,p,s,point,source){
 const {row}=staffAtPoint(g,point.y),bar=row.bars.find(b=>point.x<b.x+b.width)||row.bars.at(-1),m=measureTicks(s),info=durationInfo(source);
 const unit=ticks(Math.min(4/s.time[1],info.triplet?info.base*2/3:info.dotted?info.base/2:info.base));
 const positions=new Set([0,m]);for(let at=unit;at<m;at+=unit)positions.add(at);
 let best=null,distance=Infinity;
 for(const at of positions){const position=cursorAt((bar.bar*m+at)/TICKS,s,source.staff),x=insertionPosition(g,p,s,position).x,d=Math.abs(x-point.x);if(d<distance){distance=d;best=position;}}
 return best;
}
export function moveChord(p,s,id,destination){
 const moving=chordMoveItems(p,s,id);if(!moving.length)throw Error('Choose a note or chord to move.');
 const original=p.events.find(e=>e.id===id),m=measureTicks(s),delta=destination.bar*m+ticks(destination.beat)-(original.bar*m+ticks(original.beat));
 if(!delta)return {ids:moving.flatMap(i=>i.ids),changed:false};
 const chosen=new Set(moving.flatMap(i=>i.ids)),all=logicalEvents(p,s),others=all.filter(i=>!i.ids.some(id=>chosen.has(id)));
 for(const item of moving){const at=item.at+delta,end=at+item.length;
  if(at<0||end>32*m)throw Error('Keep this chord within the phrase’s 32-bar limit.');
  if(others.some(i=>i.event.staff===item.event.staff&&i.at<end&&i.at+i.length>at))throw Error('That space already contains music. Choose an empty beat.');
 }
 const movedLabels=p.chords.filter(c=>moving.some(i=>i.at===c.bar*m+ticks(c.beat)&&(i.event.staff===0||!others.some(n=>n.event.pitches.length&&n.at===i.at))));
 for(const c of movedLabels){const at=c.bar*m+ticks(c.beat)+delta;if(p.chords.some(other=>!movedLabels.includes(other)&&other.bar*m+ticks(other.beat)===at))throw Error('That beat already has a chord name.');}
 const labels=p.chords.map(c=>movedLabels.includes(c)?{...c,...cursorAt((c.bar*m+ticks(c.beat)+delta)/TICKS,s)}:c).map(({staff,...label})=>label);
 const draft=structuredClone(p);writeTimeline(draft,s,all.map(i=>i.ids.some(id=>chosen.has(id))?{...i,at:i.at+delta}:i),labels);
 Object.assign(p,draft);return {ids:moving.map(i=>i.event.id),changed:true};
}

// After Add/Apply, advance past occupied time in the visible staves without
// changing any existing music or carrying a selection into the next builder.
export function nextOpenBeat(p,s,from){
 const m=measureTicks(s),visible=e=>p.clef==='grand'||e.staff===0;let at=ticks(from);
 for(let guard=0;guard<=p.events.length;guard++){
  const held=p.events.filter(e=>visible(e)&&e.bar*m+ticks(e.beat)<=at&&e.bar*m+ticks(e.beat)+ticks(e.duration)>at);
  if(!held.length)break;at=Math.max(...held.map(e=>e.bar*m+ticks(e.beat)+ticks(e.duration)));
 }
 return Math.min(at,32*m)/TICKS;
}
