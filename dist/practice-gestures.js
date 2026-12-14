export function mountPracticeGestures(surface,{zoom,find,select,commit,preview,cancel,onPreview}){
 let drag=null,suppress=false;
 surface.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary)return;
  const control=e.target.closest('[data-layout-drag],[data-layout-resize]');if(!control)return;
  if(e.target.closest('button,input,textarea,select')&&!control.hasAttribute('data-layout-resize'))return;
  const node=control.closest('[data-layout-item]'),item=find(node?.dataset.layoutItem);if(!item)return;
  e.preventDefault();select(item.id,false);control.setPointerCapture(e.pointerId);
  drag={pointer:e.pointerId,x:e.clientX,y:e.clientY,origin:structuredClone(item),node,control,resize:control.hasAttribute('data-layout-resize'),moved:false};
 });
 surface.addEventListener('pointermove',e=>{
  if(!drag||drag.pointer!==e.pointerId)return;const dx=(e.clientX-drag.x)/zoom(),dy=(e.clientY-drag.y)/zoom();
  if(!drag.moved&&Math.abs(dx)+Math.abs(dy)<3)return;drag.moved=true;e.preventDefault();
  drag.next=preview(structuredClone(drag.origin),dx,dy,drag.resize);Object.assign(drag.node.style,{left:drag.next.x+'px',top:drag.next.y+'px',width:drag.next.width+'px',height:drag.next.height+'px'});onPreview?.(drag.next,drag.node);
 });
 function finish(e,aborted=false){
  if(!drag||drag.pointer!==e.pointerId)return;const state=drag;drag=null;
  if(state.control.hasPointerCapture(e.pointerId))state.control.releasePointerCapture(e.pointerId);
  if(state.moved){suppress=true;setTimeout(()=>suppress=false,400);if(aborted)cancel();else commit(state.origin.id,state.next);}
  else select(state.origin.id,true);
 }
 surface.addEventListener('pointerup',e=>finish(e));surface.addEventListener('pointercancel',e=>finish(e,true));surface.addEventListener('lostpointercapture',e=>finish(e,true));
 surface.addEventListener('click',e=>{if(suppress){e.preventDefault();e.stopImmediatePropagation();suppress=false;}},true);
}
