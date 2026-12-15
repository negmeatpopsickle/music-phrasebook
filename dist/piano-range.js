// The overview and slider describe the actual visible part of all 88 keys.
export const WHITE_KEYS=Array.from({length:88},(_,i)=>i+21).filter(n=>[0,2,4,5,7,9,11].includes(n%12));
export function pianoViewport(scrollLeft,visibleWidth,instrumentWidth){
 const width=Math.max(1,instrumentWidth),size=Math.min(1,visibleWidth/width),left=Math.max(0,Math.min(1-size,scrollLeft/width));
 return {left,size,value:Math.round(left/Math.max(.0001,1-size)*1000)};
}
export function pianoOverview(chosen=[]){
 const active=new Set(chosen);
 const whites=WHITE_KEYS.map((n,i)=>`<rect class="overview-key ${n===60?'overview-middle-c ':''}${active.has(n)?'chosen':''}" data-overview-key="${n}" x="${i}" y="0" width="1" height="12" fill="${n===60?'#a6c7ca':'#f9faf7'}" stroke="#b3bdb3" stroke-width=".035"/>`).join('');
 const blacks=WHITE_KEYS.slice(0,-1).map((n,i)=>[1,3,6,8,10].includes((n+1)%12)?`<rect class="overview-key overview-black ${active.has(n+1)?'chosen':''}" data-overview-key="${n+1}" x="${i+.77}" y="0" width=".46" height="6.5" fill="#7c8a80"/>`:'').join('');
 const octaves=WHITE_KEYS.flatMap((n,i)=>n%12===0?[`<span class="overview-octave ${n===60?'middle-c-label ':''}${n===108?'last-octave':''}" style="left:${(i+.5)/52*100}%">C${Math.floor(n/12)-1}</span>`]:[]).join('');
 return `<svg viewBox="0 0 52 12" preserveAspectRatio="none" aria-hidden="true">${whites}${blacks}<rect class="piano-viewport" x="0" y=".3" width="15" height="11.4" rx=".18" fill="#4288720c" stroke="#376753" stroke-width="1.25" vector-effect="non-scaling-stroke"/></svg><div class="overview-octaves" aria-hidden="true">${octaves}</div>`;
}

export function overviewGrab(pointerRatio,viewport){
 return pointerRatio>=viewport.left&&pointerRatio<=viewport.left+viewport.size?pointerRatio-viewport.left:viewport.size/2;
}
export function overviewScroll(pointerRatio,grab,size,instrumentWidth){return Math.max(0,Math.min(1-size,pointerRatio-grab))*instrumentWidth;}

// The green selection treatment doubles as the live playback display without
// changing the actual editable selection or draft notes.
export function highlightedPianoKeys(selected,sounding,playing){
 return new Set(playing?sounding:selected);
}
