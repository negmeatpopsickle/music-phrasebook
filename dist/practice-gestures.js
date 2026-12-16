export function mountPracticeGestures(surface,{zoom,find,select,commit,preview,cancel,onPreview,drop}){
 let drag=null,suppress=false,animation=null;
 function paint(e){
  const dx=(e.clientX-drag.x)/zoom(),dy=(e.clientY-drag.y)/zoom();
  drag.next=drop&&!drag.resize?drop(structuredClone(drag.origin),{x:e.clientX-drag.grab.x,y:e.clientY-drag.grab.y}):preview(structuredClone(drag.origin),['y','top','bottom'].includes(drag.axis)?0:dx,['x','left','right'].includes(drag.axis)?0:dy,drag.resize,drag.axis);
  if(drag.ghost){Object.assign(drag.ghost.style,{left:(e.clientX-drag.grab.x)+'px',top:(e.clientY-drag.grab.y)+'px'});}
  else Object.assign(drag.node.style,{left:drag.next.x+'px',top:drag.next.y+'px',width:drag.next.width+'px',height:drag.next.height+'px'});
  onPreview?.(drag.next,drag.ghost||drag.node);
 }
 function autoScroll(){
  if(!drag)return;
  const r=surface.getBoundingClientRect(),y=drag.last.clientY,speed=y<r.top+44?-Math.min(18,(r.top+44-y)/3):y>r.bottom-44?Math.min(18,(y-r.bottom+44)/3):0;
  if(speed){surface.scrollBy({top:speed,behavior:'instant'});paint(drag.last);}
  animation=requestAnimationFrame(autoScroll);
 }
 surface.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary)return;
  const control=e.target.closest('[data-layout-drag],[data-layout-resize]');if(!control)return;
  if(e.target.closest('button,input,textarea,select')&&!control.hasAttribute('data-layout-resize'))return;
  const node=control.closest('[data-layout-item]'),item=find(node?.dataset.layoutItem);if(!item)return;
  e.preventDefault();select(item.id,false);control.setPointerCapture(e.pointerId);
  const r=node.getBoundingClientRect?.();
  drag={pointer:e.pointerId,x:e.clientX,y:e.clientY,grab:{x:r?e.clientX-r.left:0,y:r?e.clientY-r.top:0},origin:structuredClone(item),node,control,resize:control.hasAttribute('data-layout-resize'),axis:control.getAttribute?.('data-layout-resize')||'both',moved:false};
 });
 surface.addEventListener('pointermove',e=>{
  if(!drag||drag.pointer!==e.pointerId)return;const dx=(e.clientX-drag.x)/zoom(),dy=(e.clientY-drag.y)/zoom();
  const distance=drag.resize?(['x','left','right'].includes(drag.axis)?Math.abs(dx):['y','top','bottom'].includes(drag.axis)?Math.abs(dy):Math.abs(dx)+Math.abs(dy)):Math.abs(dx)+Math.abs(dy);
  if(!drag.moved&&distance<3)return;
  if(!drag.moved&&!drag.resize&&drop&&surface.ownerDocument){
   const doc=surface.ownerDocument;drag.ghost=drag.node.cloneNode(true);drag.ghost.classList.add('layout-drag-ghost');drag.ghost.setAttribute('aria-hidden','true');drag.ghost.inert=true;
   Object.assign(drag.ghost.style,{position:'fixed',margin:0,width:drag.origin.width+'px',height:drag.origin.height+'px',transform:'scale('+zoom()+')',transformOrigin:'top left',pointerEvents:'none',zIndex:200});doc.body.append(drag.ghost);drag.node.style.opacity='.25';
  }
  drag.moved=true;drag.last={clientX:e.clientX,clientY:e.clientY};e.preventDefault();paint(e);
  if(!animation&&surface.scrollBy&&surface.getBoundingClientRect)animation=requestAnimationFrame(autoScroll);
 });
 function finish(e,aborted=false){
  if(!drag||drag.pointer!==e.pointerId)return;const state=drag;drag=null;
  if(animation){cancelAnimationFrame(animation);animation=null;}state.ghost?.remove();state.node.style.opacity='';
  if(state.control.hasPointerCapture(e.pointerId))state.control.releasePointerCapture(e.pointerId);
  if(state.moved){suppress=true;setTimeout(()=>suppress=false,400);if(aborted)cancel();else commit(state.origin.id,state.next);}
  else select(state.origin.id,true);
 }
 surface.addEventListener('pointerup',e=>finish(e));surface.addEventListener('pointercancel',e=>finish(e,true));surface.addEventListener('lostpointercapture',e=>finish(e,true));
 surface.addEventListener('click',e=>{if(suppress){e.preventDefault();e.stopImmediatePropagation();suppress=false;}},true);
}
