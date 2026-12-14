import {VF} from './engraving.js';

// MusicXML's distinction between written type/dots/time-modification and
// performed duration. All supported rhythms use integer divisions of a beat.
export const TICKS=24;
export const ticks=n=>Math.round(n*TICKS);
export const near=(a,b)=>Math.abs(a-b)<1e-6;
export const BASE_DURATIONS=[4,2,1,.5,.25];
const types={whole:4,half:2,quarter:1,eighth:.5,'16th':.25,'32nd':.125,'64th':.0625};
const names=Object.fromEntries(Object.entries(types).map(([k,v])=>[v,k]));
const plain=[...BASE_DURATIONS,.125];
export const NOTE_DURATIONS=[...plain,...BASE_DURATIONS.map(n=>n*1.5),...plain.map(n=>n*2/3),1/24].sort((a,b)=>b-a);
export const validDuration=n=>NOTE_DURATIONS.some(d=>near(d,n));
export function durationInfo(value){
  if(typeof value==='object'&&value.notation){const n=value.notation;return {base:types[n.type],dotted:n.dots===1,triplet:n.timeModification?.actual===3&&n.timeModification?.normal===2};}
  const duration=typeof value==='object'?value.duration:value;
  let base=BASE_DURATIONS.find(n=>near(n*1.5,duration));if(base)return {base,dotted:true,triplet:false};
  base=[...plain,.0625].find(n=>near(n*2/3,duration));return base?{base,dotted:false,triplet:true}:{base:duration,dotted:false,triplet:false};
}
export function writtenRhythm(duration){const i=durationInfo(duration);if(!names[i.base])throw Error('Unsupported musical duration.');return {type:names[i.base],dots:i.dotted?1:0,...(i.triplet?{timeModification:{actual:3,normal:2}}:{})};}
export function eventTicks(e){
  if(!e.notation)return ticks(e.duration); // Read old files without moving their music.
  const n=e.notation,base=types[n.type],ratio=n.timeModification;
  if(!base||![0,1].includes(n.dots)||(ratio&&(ratio.actual!==3||ratio.normal!==2)))throw Error('Invalid written rhythm.');
  const exact=base*TICKS*(n.dots?1.5:1)*(ratio?ratio.normal/ratio.actual:1);
  if(!Number.isInteger(exact)||!near(e.duration,exact/TICKS))throw Error('The written note and its stored timing disagree. Undo or reopen a backup.');
  return exact;
}
export const measureTicks=s=>ticks(s.time[0]*4/s.time[1]);
const real=e=>!e.id.startsWith('piano-preview')&&!e.id.startsWith('rhythm-gap-');
export function measureLedger(p,s,bar,staff=0){
  const capacity=measureTicks(s),events=p.events.filter(e=>real(e)&&e.bar===bar&&e.staff===staff).sort((a,b)=>a.beat-b.beat),gaps=[],segments=[];
  let end=0,used=0;
  for(const event of events){const at=ticks(event.beat),length=eventTicks(event);
    if(!near(event.beat*TICKS,at)||at<end||length<=0||at+length>capacity)throw Error(`Rhythm overlaps or exceeds bar ${bar+1}. Undo the last timing change.`);
    if(at>end){gaps.push({at:end,length:at-end});segments.push({at:end,length:at-end,gap:true});}
    segments.push({at,length,event});end=at+length;used+=length;
  }
  return {bar,staff,capacity,events,segments,gaps,used,end,remaining:capacity-end,gapTicks:gaps.reduce((v,g)=>v+g.length,0)};
}
// An independent VexFlow FULL voice rejects overfilled bars but permits the
// incomplete phrases this notebook is designed for. Gaps occupy real time.
export function checkMeasure(ledger,s){
  const voice=new VF.Voice({num_beats:s.time[0],beat_value:s.time[1]}).setMode(VF.Voice.Mode.FULL);
  for(const segment of ledger.segments){let note;
    if(segment.event){const i=durationInfo(segment.event),codes={4:'w',2:'h',1:'q',.5:'8',.25:'16',.125:'32',.0625:'64'};note=new VF.GhostNote({duration:codes[i.base]+(i.dotted?'d':'')});if(i.triplet)note.applyTickMultiplier(2,3);}
    else {note=new VF.GhostNote({duration:'q'});note.applyTickMultiplier(segment.length,TICKS);}
    voice.addTickable(note);
  }
  if(!near(voice.getTicksUsed().value()/VF.RESOLUTION*4*TICKS,ledger.end))throw Error('The notation engine and rhythm ledger disagree.');
  return {complete:voice.isComplete(),used:ledger.end};
}
export function validateRhythm(p,s){
  for(const e of p.events.filter(real))if(!Number.isInteger(e.bar)||e.bar<0||e.bar>=p.bars||![0,1].includes(e.staff)||!Number.isFinite(e.beat)||e.beat<0||!validDuration(e.duration))throw Error('Invalid note position or duration.');
  for(let staff=0;staff<2;staff++)for(let bar=0;bar<p.bars;bar++)checkMeasure(measureLedger(p,s,bar,staff),s);return p;
}
export function upgradeRhythm(p){for(const e of p.events)if(real(e)&&!e.notation)e.notation=writtenRhythm(e.duration);return p;}
export function rhythmGaps(p,s,staff){return Array.from({length:p.bars},(_,bar)=>measureLedger(p,s,bar,staff)).filter(l=>l.gapTicks);}
export function gapLabel(n){const whole=Math.floor(n/TICKS),part=n%TICKS,f=({3:'⅛',4:'⅙',6:'¼',8:'⅓',12:'½',16:'⅔',18:'¾'})[part];return part?(f?(whole?whole+' ':'')+f:Number((n/TICKS).toFixed(3))):String(whole);}
export function withVisibleGaps(p,s){
  if(p.events.some(e=>e.id.startsWith('rhythm-gap-')))return p;
  const added=[];
  for(let staff=0;staff<(p.clef==='grand'?2:1);staff++)for(let bar=0;bar<p.bars;bar++){
    const ledger=measureLedger(p,s,bar,staff),spaces=[...ledger.gaps.map(g=>({...g,internal:true})),...(ledger.remaining?[{at:ledger.end,length:ledger.remaining,internal:false}]:[])];
    for(const gap of spaces){let at=gap.at,left=gap.length;
      // Respect crotchet boundaries, while completing thirds at a triplet edge.
      // Empty measures use the conventional whole-measure rest symbol.
      while(left){const limit=at%TICKS?Math.min(left,TICKS-at%TICKS):left;
        const d=NOTE_DURATIONS.find(d=>ticks(d)<=limit&&(at%3!==0?durationInfo(d).triplet:!durationInfo(d).triplet))??NOTE_DURATIONS.find(d=>ticks(d)<=limit),length=ticks(d);
        added.push({id:`rhythm-gap-${staff}-${bar}-${at}`,bar,beat:at/TICKS,staff,duration:d,notation:writtenRhythm(d),pitches:[],lyric:'',implicitGap:true,internalGap:gap.internal,measureRest:!ledger.events.length});at+=length;left-=length;
        if(!ledger.events.length)break;
      }
    }
  }
  return added.length?{...p,events:[...p.events,...added]}:p;
}

// Editing existing later notes is allowed. Writing into a later bar returns to
// the earliest unfinished bar of that stave; the visible grey rest is the target.
export function writingCursor(p,s,requested){
  for(let bar=0;bar<requested.bar;bar++){
    const l=measureLedger(p,s,bar,requested.staff),space=l.gaps[0]||(l.remaining?{at:l.end}:null);
    if(space)return {bar,beat:space.at/TICKS,staff:requested.staff};
  }
  return {...requested};
}
