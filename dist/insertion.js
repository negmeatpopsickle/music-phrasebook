import {TICKS,ticks,eventTicks,measureTicks,withVisibleGaps,writingCursor} from './score-model.js';
import {cursorAt,insertEvent} from './rhythm.js';
import {positionAt,staffAtPoint} from './music.js';

// Positions are boundaries of written events or visible empty-rest slots.
// Never quantize a click using the currently selected note's duration.
export function insertionStops(p,s,bar,staff=0){
  const m=measureTicks(s),events=withVisibleGaps(p,s).events.filter(e=>e.staff===staff&&e.bar===bar&&!e.id.startsWith('piano-preview'));
  return [...new Set([0,...events.flatMap(e=>e.implicitGap?[ticks(e.beat),ticks(e.beat)+eventTicks(e),...[...Array.from({length:Math.floor((ticks(e.beat)+eventTicks(e))/TICKS)+1},(_,i)=>i*TICKS),...Array.from({length:s.time[0]+1},(_,i)=>ticks(i*4/s.time[1]))].filter(t=>t>ticks(e.beat)&&t<ticks(e.beat)+eventTicks(e))]:[ticks(e.beat),ticks(e.beat)+eventTicks(e)])])].filter(t=>t<=m).sort((a,b)=>a-b);
}
export function snapInsertion(p,s,requested){
  const m=measureTicks(s),absolute=Math.max(0,requested.bar*m+ticks(requested.beat)),bar=Math.floor(absolute/m),within=absolute%m;
  if(bar>=p.bars)return cursorAt(absolute/TICKS,s,requested.staff);
  const stops=insertionStops(p,s,bar,requested.staff),nearest=stops.reduce((best,n)=>Math.abs(n-within)<=Math.abs(best-within)?n:best,stops[0]);
  return cursorAt((bar*m+nearest)/TICKS,s,requested.staff);
}
export function writingInsertion(p,s,requested){return snapInsertion(p,s,writingCursor(p,s,snapInsertion(p,s,requested)));}
export function visualInsertion(p,s,cursor){
  return cursor.bar>=p.bars?{bar:p.bars-1,beat:measureTicks(s)/TICKS,staff:cursor.staff}:{...cursor};
}
export function insertionPosition(g,p,s,cursor){
  const at=visualInsertion(p,s,cursor),pos=positionAt(g,p,s,at.bar,at.beat,at.staff),beat=ticks(at.beat);
  const lane=withVisibleGaps(p,s).events.filter(e=>e.staff===at.staff&&e.bar===at.bar&&!e.id.startsWith('piano-preview')).sort((a,b)=>a.beat-b.beat);
  const boundaryX=t=>{
    const previous=lane.findLast(e=>ticks(e.beat)<t),next=lane.find(e=>ticks(e.beat)>=t);
    const left=previous?positionAt(g,p,s,at.bar,previous.beat,at.staff).x:pos.bar.x;
    const right=next?positionAt(g,p,s,at.bar,next.beat,at.staff).x:pos.bar.x+pos.bar.width-5;
    return t===0?pos.bar.x+7:t===measureTicks(s)?pos.bar.x+pos.bar.width-8:Math.max(pos.bar.x+7,Math.min(pos.bar.x+pos.bar.width-8,(left+right)/2));
  };
  const gap=lane.find(e=>e.implicitGap&&ticks(e.beat)<beat&&ticks(e.beat)+eventTicks(e)>beat);
  const x=gap?boundaryX(ticks(gap.beat))+(boundaryX(ticks(gap.beat)+eventTicks(gap))-boundaryX(ticks(gap.beat)))*(beat-ticks(gap.beat))/eventTicks(gap):boundaryX(beat);
  return {...pos,x,barIndex:at.bar,beat:at.beat};
}
export function insertionAtPoint(g,p,s,x,y){
  const {row,staff}=staffAtPoint(g,y),bar=row.bars.find(b=>x<b.x+b.width)||row.bars.at(-1);
  const candidates=insertionStops(p,s,bar.bar,staff).map(t=>({bar:bar.bar,beat:t/TICKS,staff}));
  let best=candidates[0],distance=Infinity;
  for(const c of candidates){const d=Math.abs(insertionPosition(g,p,s,c).x-x);if(d<=distance){distance=d;best=c;}}
  return snapInsertion(p,s,best);
}
export function insertionLabel(p,s,cursor){
  if(cursor.bar>=p.bars)return `After bar ${p.bars}`;
  const events=p.events.filter(e=>e.staff===cursor.staff&&e.bar===cursor.bar).sort((a,b)=>a.beat-b.beat),at=ticks(cursor.beat),previous=events.findLastIndex(e=>ticks(e.beat)+eventTicks(e)<=at),next=events.findIndex(e=>ticks(e.beat)>=at);
  const gap=withVisibleGaps(p,s).events.find(e=>e.implicitGap&&e.bar===cursor.bar&&e.staff===cursor.staff&&ticks(e.beat)<=at&&ticks(e.beat)+eventTicks(e)>at);
  if(gap&&at>ticks(gap.beat))return `Bar ${cursor.bar+1} · Beat ${Number((cursor.beat+1).toFixed(3))}`;
  return `Bar ${cursor.bar+1} · `+(at===0?'Start':next>=0?`Before ${events[next].pitches.length>1?'chord':'note'} ${next+1}`:previous>=0?'After last note':'Empty space');
}
export function adjacentInsertion(p,s,cursor,direction){
  const m=measureTicks(s),at=cursor.bar*m+ticks(cursor.beat),all=[];
  for(let bar=0;bar<p.bars;bar++)for(const t of insertionStops(p,s,bar,cursor.staff))all.push(bar*m+t);
  const stops=[...new Set(all)].sort((a,b)=>a-b),target=direction<0?stops.findLast(t=>t<at):stops.find(t=>t>at);
  return snapInsertion(p,s,cursorAt((target??at)/TICKS,s,cursor.staff));
}
export function insertRest(p,s,cursor,duration){
  const at=snapInsertion(p,s,cursor),m=measureTicks(s),available=m-ticks(at.beat);
  if(ticks(duration)>available)throw Error('This rest is longer than the space before the bar line. Click the automatic rest to use its exact length.');
  // Unlike a held note, a rest needs no sustain across a bar line. A rest entry
  // stays in its chosen measure and cannot manufacture fractional tuplets.
  return insertEvent(p,s,at,[],duration);
}
