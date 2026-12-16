export function chordPanelFrame(anchor,viewport,compact=false){
 const width=Math.min(440,Math.max(160,viewport.width-16)),height=Math.min(compact?218:358,Math.max(1,viewport.height-16));
 const left=Math.max(8,Math.min(anchor.left,viewport.width-width-8));
 const above=anchor.top-height-8,below=anchor.bottom+8;
 const top=above>=8?above:below+height<=viewport.height-8?below:Math.max(8,(viewport.height-height)/2);
 return clampPanelFrame({left,top,width,height},viewport);
}

export function clampPanelFrame(frame,viewport){
 const width=Math.min(frame.width,Math.max(1,viewport.width-16)),height=Math.min(frame.height,Math.max(1,viewport.height-16));
 return {...frame,width,height,left:Math.max(8,Math.min(frame.left,viewport.width-width-8)),top:Math.max(8,Math.min(frame.top,viewport.height-height-8))};
}
export function mountPanelDragging(root,{getFrame,move,viewport}){
 let drag=null;
 root.addEventListener('pointerdown',e=>{
  const handle=e.target.closest('.explorer-drag-handle'),frame=getFrame();
  if(!handle||!frame||e.button!==0||!e.isPrimary)return;
  e.preventDefault();handle.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,origin:{...frame},handle};
 });
 root.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;e.preventDefault();
  move(clampPanelFrame({...drag.origin,left:drag.origin.left+e.clientX-drag.x,top:drag.origin.top+e.clientY-drag.y,manual:true},viewport()));
 });
 const finish=(e,cancel=false)=>{
  if(!drag||drag.id!==e.pointerId)return;const state=drag;drag=null;
  if(state.handle.hasPointerCapture(e.pointerId))state.handle.releasePointerCapture(e.pointerId);
  if(cancel)move(state.origin);
 };
 root.addEventListener('pointerup',e=>finish(e));root.addEventListener('pointercancel',e=>finish(e,true));root.addEventListener('lostpointercapture',e=>finish(e,true));
 root.addEventListener('keydown',e=>{
  if(!e.target.closest('.explorer-drag-handle')||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
  const frame=getFrame();if(!frame)return;e.preventDefault();e.stopPropagation();const step=e.shiftKey?40:10;
  move(clampPanelFrame({...frame,left:frame.left+(e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0),top:frame.top+(e.key==='ArrowDown'?step:e.key==='ArrowUp'?-step:0),manual:true},viewport()));
 },true);
}
