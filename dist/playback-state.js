import {barOrder,performedEvents} from './repeats.js';
import {eventTicks,TICKS} from './score-model.js';

// A selection describes time, not one stave: both staves sound in that window.
export function selectedRange(p,s,items){
 if(!items.length)return null;
 const from=Math.min(...items.map(i=>i.at))/TICKS,to=Math.max(...items.map(i=>i.at+i.length))/TICKS;
 return {phrase:p.id,from,to};
}
export function selectedPlayback(p,s,items,pitch=null){
 const range=selectedRange(p,s,items);if(!range)return null;
 return {...range,selection:items.map(i=>({id:i.event.id,...(items.length===1&&pitch!=null?{pitch}:{})}))};
}
export function playbackPlan(s,phrases,range=null){
 const events=[],segments=[];let length=0;
 for(const p of phrases){
  const score=p.practiceScore?{...s,...p.practiceScore}:s,size=score.time[0]*4/score.time[1];
  const partial=range?.phrase===p.id,from=partial?range.from:0,to=partial?range.to:p.bars*size;
  if(partial){
   for(let bar=Math.floor(from/size);bar<Math.min(p.bars,Math.ceil(to/size));bar++){
    const begin=Math.max(from,bar*size),end=Math.min(to,(bar+1)*size);
    segments.push({phrase:p.id,bar,start:length+begin-from,end:length+end-from,beat:begin-bar*size});
   }
  }else barOrder(p).forEach((bar,i)=>segments.push({phrase:p.id,bar,start:length+i*size,end:length+(i+1)*size,beat:0}));
  const chosen=partial&&range.selection?new Map(range.selection.map(i=>[i.id,i])):null;
  const performance=performedEvents(p,score),source=partial?p.events.filter(e=>(p.clef==='grand'||e.staff===0)&&(!chosen||chosen.has(e.id))).map(e=>({...e,pitches:chosen?.get(e.id)?.pitch!=null?e.pitches.slice(chosen.get(e.id).pitch,chosen.get(e.id).pitch+1):e.pitches,playAt:e.bar*size+e.beat})):performance.events;
  for(const e of source){
   const start=partial?Math.max(from,e.playAt):e.playAt,end=partial?Math.min(to,e.playAt+eventTicks(e)/TICKS):e.playAt+eventTicks(e)/TICKS;
   if(end<=start)continue;
   events.push({...e,phrase:p.id,start:length+start-(partial?from:0),end:length+end-(partial?from:0),tieFrom:e.tieFrom&&(!partial||e.playAt>from),tieTo:e.tieTo&&(!partial||e.playAt+eventTicks(e)/TICKS<to)});
  }
  if(chosen){
   const selectedEvents=events.filter(e=>e.phrase===p.id);
   for(const e of selectedEvents){
    e.tieFrom=!!(e.tieFrom&&selectedEvents.some(n=>n.tieTo&&n.tieGroup===e.tieGroup&&n.tieGroup&&Math.abs(n.end-e.start)<1e-8));
    e.tieTo=!!(e.tieTo&&selectedEvents.some(n=>n.tieFrom&&n.tieGroup===e.tieGroup&&n.tieGroup&&Math.abs(e.end-n.start)<1e-8));
   }
  }
  length+=partial?to-from:performance.bars*size;
 }
 return {events:events.sort((a,b)=>a.start-b.start),segments,length};
}
export function playbackFrame(plan,beat){
 const segment=plan.segments.find(s=>beat>=s.start&&beat<s.end);
 if(!segment)return null;
 return {...segment,beat:segment.beat+beat-segment.start,events:plan.events.filter(e=>e.phrase===segment.phrase&&e.pitches.length&&beat>=e.start&&beat<e.end).map(e=>e.id)};
}
