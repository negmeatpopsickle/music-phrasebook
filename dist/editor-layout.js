// Screen-only fitting: notation and lyric hit areas share one transform.
// The saved score and A4/PDF geometry are never changed.
export function editorScoreFit(g,paneWidth,paneHeight,bar=0){
  const row=g.rows.find(r=>r.bars.some(b=>b.bar===bar))||g.rows[0];
  const widthScale=Math.min(1,Math.max(1,paneWidth-16)/g.width),heightScale=Math.max(.55,(paneHeight-16)/(row?.height||g.height));
  const scale=Math.min(widthScale,heightScale);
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
