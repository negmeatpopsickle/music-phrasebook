import {repairTieLinks,near} from './rhythm.js';
import {barLyric} from './bar-lyrics.js';
export function barOrder(p){const r=p.repeat,order=[];for(let b=0;b<p.bars;b++){order.push(b);if(r&&b===r.end)for(let k=r.start;k<=r.end;k++)order.push(k);}return order;}
export function setRepeat(p,start,end){
  if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<start||end>=p.bars)throw Error('Choose a repeat within this phrase.');
  p.repeat={start,end};
}
// Insert an independent copy of the complete bar, including both staves and labels.
export function copyBarAfter(p,s,bar){
  if(!Number.isInteger(bar)||bar<0||bar>=p.bars)throw Error('Choose a bar to copy.');
  if(p.bars>=32)throw Error('This phrase has reached 32 bars.');
  const draft=structuredClone(p),source=draft.events.filter(e=>e.bar===bar),labels=draft.chords.filter(c=>c.bar===bar),words=barLyric(p,bar),groups=new Map();
  for(const e of draft.events)if(e.bar>bar)e.bar++;for(const c of draft.chords)if(c.bar>bar)c.bar++;
  for(const e of source){const copy=structuredClone(e);copy.id=crypto.randomUUID();copy.bar=bar+1;
    if(copy.tieGroup){const linked=source.filter(n=>n.tieGroup===copy.tieGroup);copy.tieFrom=Boolean(copy.tieFrom&&linked.some(n=>near(n.beat+n.duration,copy.beat)));copy.tieTo=Boolean(copy.tieTo&&linked.some(n=>near(copy.beat+copy.duration,n.beat)));if(copy.tieFrom||copy.tieTo){if(!groups.has(copy.tieGroup))groups.set(copy.tieGroup,crypto.randomUUID());copy.tieGroup=groups.get(copy.tieGroup);}else delete copy.tieGroup;}
    draft.events.push(copy);
  }
  draft.chords.push(...labels.map(c=>({...c,bar:bar+1})));
  draft.barLyrics=Array.from({length:p.bars},(_,b)=>barLyric(p,b));draft.barLyrics.splice(bar+1,0,words);
  if(draft.repeat){if(draft.repeat.start>bar)draft.repeat.start++;if(draft.repeat.end>=bar)draft.repeat.end++;}
  if(draft.events.length>1024||draft.chords.length>128)throw Error('This copy would exceed the phrase limit. Start another phrase.');
  draft.bars++;repairTieLinks(draft.events,s);Object.assign(p,draft);return bar+1;
}
// Playback order is explicit so repeats never alter saved note onsets or durations.
export function performedEvents(p,s){
  const size=s.time[0]*4/s.time[1],order=barOrder(p),events=[];
  for(let i=0;i<order.length;i++)for(const source of p.events.filter(e=>e.bar===order[i]&&(p.clef==='grand'||e.staff===0))){const e={...source,playAt:i*size+source.beat};
    if(e.tieFrom&&(i===0||order[i-1]!==order[i]-1)&&source.beat===0)e.tieFrom=false;
    if(e.tieTo&&(i===order.length-1||order[i+1]!==order[i]+1)&&source.beat+source.duration>=size-1e-6)e.tieTo=false;
    events.push(e);
  }
  return {events,bars:order.length};
}

export function selectedBarRange(events,fallback,bars){
 const positions=events.map(e=>e.bar).filter(b=>Number.isInteger(b)&&b>=0&&b<bars);
 return positions.length?{start:Math.min(...positions),end:Math.max(...positions)}:{start:Math.max(0,Math.min(fallback,bars-1)),end:Math.max(0,Math.min(fallback,bars-1))};
}
