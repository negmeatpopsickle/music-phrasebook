import {geometry} from './music.js';

// Reflow in engraving coordinates before uniformly scaling the symbols. A
// short screen can fit more bars across a system without leaving blank space.
// Keep short, single-bar systems natural; justify the others to the right.
export function editorNotationLayout(p,s,paneWidth,paneHeight){
  const available=Math.max(1,paneWidth-64);
  let scale=1,options,g;
  for(let i=0;i<5;i++){
    options={maxWidth:Math.max(280,available/scale),editSignatures:true,proportional:true,fillWidth:true,minimumFillBars:2};
    g=geometry(p,s,options);
    const heightScale=paneHeight>0?Math.max(.55,(paneHeight-16)/Math.max(...g.rows.map(r=>r.height))):1;
    if(heightScale>=scale-.001||i===4)break;
    scale=heightScale;
  }
  return {options,g,scale,paneWidth,paneHeight,phrase:p.id};
}

// Search using exactly the same geometry as the visible score, including
// proportional beats and the available height. Never change written notes.
export function fitEditorPhraseSpacing(p,s,paneWidth,paneHeight){
  const fits=n=>editorNotationLayout({...p,noteSpacing:n/100},s,paneWidth,paneHeight).g.rows.length===1;
  if(!fits(45))return .45;
  let low=45,high=140;
  while(low<high){const mid=Math.ceil((low+high)/2);if(fits(mid))low=mid;else high=mid-1;}
  return low/100;
}

// Screen-only fitting: notation and lyric hit areas share one transform.
// The saved score and A4/PDF geometry are never changed.
export function editorScoreFit(g,paneWidth,paneHeight,bar=0,maxScale=1){
  const row=g.rows.find(r=>r.bars.some(b=>b.bar===bar))||g.rows[0];
  const widthScale=Math.min(1,Math.max(1,paneWidth-16)/g.width),heightScale=Math.max(.55,(paneHeight-16)/Math.max(...g.rows.map(r=>r.height),1));
  const scale=Math.min(widthScale,heightScale,maxScale);
  return {scale,width:g.width*scale,height:g.height*scale,row};
}
export function editorScrollTarget(fit,height,current,staff=0){
  const row=fit.row;if(!row)return current;
  const top=row.y*fit.scale,bottom=(row.y+row.height)*fit.scale;
  if(bottom-top<=height-12){if(top>=current+4&&bottom<=current+height-4)return current;return Math.max(0,top-6);}
  // When a very short display cannot fit both staves, keep the chosen stave visible.
  const line=row.staffTops[Math.min(staff,row.staffTops.length-1)];
  return Math.max(0,(line+20)*fit.scale-height/2);
}
