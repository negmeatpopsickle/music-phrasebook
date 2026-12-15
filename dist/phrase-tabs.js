// Reveal the selected tab without scrolling the surrounding page or moving other tabs.
export function revealPhraseTab(list,id){
 const button=[...list.querySelectorAll('[data-select]')].find(b=>b.dataset.select===id);
 if(!button||!list.clientWidth)return false;
 const box=list.getBoundingClientRect(),tab=button.getBoundingClientRect(),left=box.left+list.clientLeft,right=left+list.clientWidth;
 if(tab.left<left||tab.width>list.clientWidth)list.scrollLeft=Math.max(0,list.scrollLeft+tab.left-left);
 else if(tab.right>right)list.scrollLeft+=tab.right-right;
 return true;
}
// Pointer gestures support mouse, pen and touch without adding drag handles.
export function mountPhraseReordering(list,{move,onStart=()=>{},now=()=>performance.now()}){
 let drag=null,frame=null,suppressClick=false,clickTimer;
 const tabs=()=>[...list.querySelectorAll('.phrase-tab')];
 function position(){
  if(!drag?.active)return;
  drag.tab.style.transform=`translateX(${drag.x-drag.startX+list.scrollLeft-drag.scroll}px)`;
  const others=tabs().filter(t=>t!==drag.tab);
  drag.index=others.filter(t=>{const r=t.getBoundingClientRect();return drag.x>r.left+r.width/2;}).length;
  for(const tab of tabs())tab.classList.remove('drop-before','drop-after');
  if(others[drag.index])others[drag.index].classList.add('drop-before');
  else others.at(-1)?.classList.add('drop-after');
 }
 function scroll(){
  if(!drag?.active)return;
  const r=list.getBoundingClientRect(),edge=Math.min(36,r.width/4);
  const speed=drag.x<r.left+edge?-Math.min(14,(r.left+edge-drag.x)/2):drag.x>r.right-edge?Math.min(14,(drag.x-r.right+edge)/2):0;
  if(speed){list.scrollLeft+=speed;position();}
  frame=requestAnimationFrame(scroll);
 }
 function finish(e,cancel=false){
  if(!drag||e.pointerId!==drag.pointer)return;
  const state=drag;drag=null;cancelAnimationFrame(frame);
  state.tab.style.transform='';state.tab.classList.remove('dragging');list.classList.remove('reordering');
  for(const tab of tabs())tab.classList.remove('drop-before','drop-after');
  if(list.hasPointerCapture(state.pointer))list.releasePointerCapture(state.pointer);
  if(!state.active&&!state.scrolling)return;
  suppressClick=true;clearTimeout(clickTimer);clickTimer=setTimeout(()=>suppressClick=false,500);
  if(state.active&&!cancel)move(state.id,state.index);
 }
 list.addEventListener('pointerdown',e=>{
  const button=e.target.closest('[data-select]');
  if(!button||e.button!==0||!e.isPrimary||tabs().length<2)return;
  drag={id:button.dataset.select,tab:button.closest('.phrase-tab'),pointer:e.pointerId,startX:e.clientX,startY:e.clientY,x:e.clientX,scroll:list.scrollLeft,touch:e.pointerType==='touch',downAt:now(),scrolling:false,active:false};
 });
 list.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.pointer)return;
  const dx=e.clientX-drag.startX,dy=e.clientY-drag.startY;
  if(drag.scrolling){e.preventDefault();list.scrollLeft=drag.scroll-dx;return;}
  if(!drag.active){
   if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){drag=null;return;}
   if(Math.abs(dx)<(e.pointerType==='touch'?10:5))return;
   if(drag.touch&&now()-drag.downAt<350){drag.scrolling=true;list.setPointerCapture(e.pointerId);e.preventDefault();list.scrollLeft=drag.scroll-dx;return;}
   drag.active=true;onStart();list.setPointerCapture(e.pointerId);
   drag.tab.classList.add('dragging');list.classList.add('reordering');frame=requestAnimationFrame(scroll);
  }
  e.preventDefault();drag.x=e.clientX;position();
 });
 list.addEventListener('pointerup',e=>finish(e));
 list.addEventListener('pointercancel',e=>finish(e,true));
 list.addEventListener('lostpointercapture',e=>finish(e,true));
 list.addEventListener('click',e=>{if(suppressClick){e.preventDefault();e.stopImmediatePropagation();suppressClick=false;}},true);
 list.addEventListener('keydown',e=>{
  const button=e.target.closest('[data-select]');
  if(!button||!e.altKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();const index=tabs().indexOf(button.closest('.phrase-tab'))+(e.key==='ArrowLeft'?-1:1);
  if(index>=0&&index<tabs().length)move(button.dataset.select,index);
 });
}
