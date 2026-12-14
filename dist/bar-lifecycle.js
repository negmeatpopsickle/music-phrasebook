import {removeBar} from './music.js';
import {barLyric} from './bar-lyrics.js';
// Only bars explicitly emptied by this delete action are candidates. Untouched
// blank bars remain available for writing, and the last stave is never removed.
export function removeEmptiedBars(phrase,indices){
 const removed=[];
 for(const bar of [...new Set(indices)].filter(Number.isInteger).sort((a,b)=>b-a)){
  if(bar<0||bar>=phrase.bars||phrase.bars<=1||phrase.events.some(e=>e.bar===bar))continue;
  if(removeBar(phrase,bar))removed.push(bar);
 }
 return removed;
}
export function canDeleteBlankBar(phrase,bar){
 return !!phrase&&Number.isInteger(bar)&&phrase.bars>1&&bar>=0&&bar<phrase.bars&&!phrase.events.some(e=>e.bar===bar)&&!phrase.chords.some(c=>c.bar===bar)&&!barLyric(phrase,bar).trim();
}

// Bar controls keep the insertion point at an actual beat in the visible clef.
export function appendBar(phrase,staff=0){
 if(phrase.bars>=32)throw Error('This phrase has reached 32 bars.');
 const bar=phrase.bars++;return {bar,beat:0,staff:phrase.clef==='grand'&&staff===1?1:0};
}
export function deleteBarAt(phrase,bar,staff=0){
 if(!Number.isInteger(bar)||!removeBar(phrase,bar))return null;
 return {bar:Math.min(bar,phrase.bars-1),beat:0,staff:phrase.clef==='grand'&&staff===1?1:0};
}
