export function mountPracticeGestures(surface,{zoom,find,select,commit,preview,cancel,onPreview,drop,requestFrame=typeof requestAnimationFrame==='function'?fn=>requestAnimationFrame(fn):null,cancelFrame=typeof cancelAnimationFrame==='function'?id=>cancelAnimationFrame(id):null}){
 let drag=null,suppress=false,animation=null,resizeFrame=null;
 function paint(e){
  // The page can scroll under the pointer while resizing. Measure relative to
  // the stationary page layer, not a box whose size is changing.
  const layer=drag.resize?drag.node.parentElement?.getBoundingClientRect?.():null;
  const dx=(e.clientX-drag.x+(layer&&drag.layer?drag.layer.left-layer.left:0))/zoom(),dy=(e.clientY-drag.y+(layer&&drag.layer?drag.layer.top-layer.top:0))/zoom();
  drag.next=drop&&!drag.resize?drop(structuredClone(drag.origin),{x:e.clientX-drag.grab.x,y:e.clientY-drag.grab.y}):preview(structuredClone(drag.origin),['y','top','bottom'].includes(drag.axis)?0:dx,['x','left','right'].includes(drag.axis)?0:dy,drag.resize,drag.axis);
  if(drag.ghost){Object.assign(drag.ghost.style,{left:(e.clientX-drag.grab.x)+'px',top:(e.clientY-drag.grab.y)+'px'});}
  else Object.assign(drag.node.style,{left:drag.next.x+'px',top:drag.next.y+'px',width:drag.next.width+'px',height:drag.next.height+'px'});
  onPreview?.(drag.next,drag.ghost||drag.node);
 }
 function queuePaint(){
  if(!drag.resize||!requestFrame){paint(drag.last);return;}
  if(resizeFrame===null)resizeFrame=requestFrame(()=>{resizeFrame=null;if(drag)paint(drag.last);});
 }
 function autoScroll(){
  if(!drag)return;
  const r=surface.getBoundingClientRect(),y=drag.last.clientY,speed=y<r.top+44?-Math.min(18,(r.top+44-y)/3):y>r.bottom-44?Math.min(18,(y-r.bottom+44)/3):0;
  if(speed){const previous=surface.scrollTop;surface.scrollBy({top:speed,behavior:'instant'});if(surface.scrollTop!==previous)queuePaint();}
  animation=requestFrame(autoScroll);
 }
 surface.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary||drag)return;
  const control=e.target.closest('[data-layout-drag],[data-layout-resize]');if(!control)return;
  if(e.target.closest('button,input,textarea,select')&&!control.hasAttribute('data-layout-resize'))return;
  const node=control.closest('[data-layout-item]'),item=find(node?.dataset.layoutItem);if(!item)return;
  e.preventDefault();select(item.id,false);control.setPointerCapture(e.pointerId);
  const r=node.getBoundingClientRect?.();
  drag={pointer:e.pointerId,x:e.clientX,y:e.clientY,grab:{x:r?e.clientX-r.left:0,y:r?e.clientY-r.top:0},layer:node.parentElement?.getBoundingClientRect?.(),origin:structuredClone(item),node,control,resize:control.hasAttribute('data-layout-resize'),axis:control.getAttribute?.('data-layout-resize')||'both',moved:false};
 });
 surface.addEventListener('pointermove',e=>{
  if(!drag||drag.pointer!==e.pointerId)return;const dx=(e.clientX-drag.x)/zoom(),dy=(e.clientY-drag.y)/zoom();
  const distance=drag.resize?(['x','left','right'].includes(drag.axis)?Math.abs(dx):['y','top','bottom'].includes(drag.axis)?Math.abs(dy):Math.abs(dx)+Math.abs(dy)):Math.abs(dx)+Math.abs(dy);
  if(!drag.moved&&distance<3)return;
  if(!drag.moved&&!drag.resize&&drop&&surface.ownerDocument){
   const doc=surface.ownerDocument;drag.ghost=drag.node.cloneNode(true);drag.ghost.classList.add('layout-drag-ghost');drag.ghost.setAttribute('aria-hidden','true');drag.ghost.inert=true;
   Object.assign(drag.ghost.style,{position:'fixed',margin:0,width:drag.origin.width+'px',height:drag.origin.height+'px',transform:'scale('+zoom()+')',transformOrigin:'top left',pointerEvents:'none',zIndex:200});doc.body.append(drag.ghost);drag.node.style.opacity='.25';
  }
  drag.moved=true;drag.last={clientX:e.clientX,clientY:e.clientY};e.preventDefault();queuePaint();
  if(animation===null&&requestFrame&&surface.scrollBy&&surface.getBoundingClientRect)animation=requestFrame(autoScroll);
 });
 function finish(e,aborted=false){
  if(!drag||drag.pointer!==e.pointerId)return;const state=drag;
  if(resizeFrame!==null){cancelFrame?.(resizeFrame);resizeFrame=null;if(!aborted)paint(state.last);}
  drag=null;
  if(animation!==null){cancelFrame?.(animation);animation=null;}state.ghost?.remove();state.node.style.opacity='';
  if(state.control.hasPointerCapture(e.pointerId))state.control.releasePointerCapture(e.pointerId);
  if(state.moved){suppress=true;setTimeout(()=>suppress=false,400);if(aborted)cancel();else{const top=surface.scrollTop,left=surface.scrollLeft;commit(state.origin.id,state.next);if(state.resize&&Number.isFinite(top)){surface.scrollTop=top;surface.scrollLeft=left;}}}
  else select(state.origin.id,true);
 }
 surface.addEventListener('pointerup',e=>finish(e));surface.addEventListener('pointercancel',e=>finish(e,true));surface.addEventListener('lostpointercapture',e=>finish(e,true));
 surface.addEventListener('click',e=>{if(suppress){e.preventDefault();e.stopImmediatePropagation();suppress=false;}},true);
}

// A dedicated vertical grip makes touch dragging deliberate. The rest of the
// list still scrolls normally, and the change is staged only on pointerup.
export function mountPracticeReordering(list,{move,requestFrame=fn=>requestAnimationFrame(fn),cancelFrame=id=>cancelAnimationFrame(id)}){
 let drag=null,frame=null;
 const rows=()=>[...list.querySelectorAll('[data-practice-order-id]')];
 function paint(){
  if(!drag)return;
  drag.row.style.transform='translateY('+ (drag.y-drag.startY+list.scrollTop-drag.scrollTop)+'px)';
  const others=rows().filter(row=>row!==drag.row),center=drag.y+drag.centerOffset;
  drag.index=others.filter(row=>{const r=row.getBoundingClientRect();return center>r.top+r.height/2;}).length;
  rows().forEach(row=>row.classList.remove('order-before','order-after'));
  if(others[drag.index])others[drag.index].classList.add('order-before');else others.at(-1)?.classList.add('order-after');
 }
 function scroll(){
  if(!drag?.moved)return;
  const r=list.getBoundingClientRect(),edge=32,y=drag.y,speed=y<r.top+edge?-Math.min(14,(r.top+edge-y)/2):y>r.bottom-edge?Math.min(14,(y-r.bottom+edge)/2):0;
  if(speed){list.scrollTop+=speed;paint();}
  frame=requestFrame(scroll);
 }
 list.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary||drag)return;
  const grip=e.target.closest('[data-order-grip]'),row=grip?.closest('[data-practice-order-id]');if(!row||rows().length<2)return;
  const r=row.getBoundingClientRect();drag={row,grip,id:row.dataset.practiceOrderId,pointer:e.pointerId,startY:e.clientY,y:e.clientY,scrollTop:list.scrollTop,centerOffset:r.top+r.height/2-e.clientY,index:rows().indexOf(row),moved:false};
  grip.setPointerCapture(e.pointerId);e.preventDefault();
 });
 list.addEventListener('pointermove',e=>{
  if(!drag||drag.pointer!==e.pointerId)return;drag.y=e.clientY;
  if(!drag.moved&&Math.abs(drag.y-drag.startY)<4)return;
  if(!drag.moved){drag.moved=true;drag.row.classList.add('order-dragging');frame=requestFrame(scroll);}
  e.preventDefault();paint();
 });
 function finish(e,cancel=false){
  if(!drag||drag.pointer!==e.pointerId)return;
  const state=drag;drag=null;if(frame!==null){cancelFrame(frame);frame=null;}
  state.row.style.transform='';state.row.classList.remove('order-dragging');rows().forEach(row=>row.classList.remove('order-before','order-after'));
  if(state.grip.hasPointerCapture(e.pointerId))state.grip.releasePointerCapture(e.pointerId);
  if(state.moved&&!cancel)move(state.id,state.index);
 }
 list.addEventListener('pointerup',e=>finish(e));list.addEventListener('pointercancel',e=>finish(e,true));list.addEventListener('lostpointercapture',e=>finish(e,true));
}
