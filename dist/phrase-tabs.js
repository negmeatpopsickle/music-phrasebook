// Reveal the selected tab without scrolling the surrounding page or moving other tabs.
export function revealPhraseTab(list,id){
 const buttons=[...list.querySelectorAll('[data-select]')],button=buttons.find(b=>b.dataset.select===id);
 if(!button||!list.clientWidth)return false;
 const box=list.getBoundingClientRect(),tab=button.getBoundingClientRect(),left=box.left+list.clientLeft,right=left+list.clientWidth;
 // If the last phrase and its Add button fit together, reveal both.
 const add=button===buttons.at(-1)?list.querySelector?.('#add-phrase')?.getBoundingClientRect():null;
 const end=add&&add.right-tab.left<=list.clientWidth?add.right:tab.right;
 if(tab.left<left||tab.width>list.clientWidth)list.scrollLeft=Math.max(0,list.scrollLeft+tab.left-left);
 else if(end>right)list.scrollLeft+=end-right;
 return true;
}
// Use native scrolling on touchscreens. Only a deliberate press-and-drag
// takes over from the browser; mouse and pen can reorder immediately.
export function mountPhraseReordering(list,{move,onStart=()=>{},now=()=>performance.now()}){
 const HOLD_MS=280,MOVE_PX=6;
 let drag=null,frame=null,holdTimer=null,suppressClick=false,clickTimer;
 const tabs=()=>[...list.querySelectorAll('.phrase-tab')];
 function resetSuppression(){clearTimeout(clickTimer);suppressClick=false;}
 function suppressNextClick(){suppressClick=true;clearTimeout(clickTimer);clickTimer=setTimeout(()=>suppressClick=false,350);}
 function position(){
  if(!drag?.active)return;
  const delta=drag.x-drag.startX+list.scrollLeft-drag.scroll;
  drag.tab.style.transform=`translateX(${delta}px)`;
  const center=drag.x+drag.centerOffset;
  const others=tabs().filter(t=>t!==drag.tab);
  drag.index=others.filter(t=>{const r=t.getBoundingClientRect();return center>r.left+r.width/2;}).length;
  for(const tab of tabs())tab.classList.remove('drop-before','drop-after');
  if(others[drag.index])others[drag.index].classList.add('drop-before');
  else others.at(-1)?.classList.add('drop-after');
 }
 function scroll(){
  if(!drag?.active)return;
  const r=list.getBoundingClientRect(),edge=Math.min(36,r.width/4);
  const speed=drag.x<r.left+edge?-Math.min(14,(r.left+edge-drag.x)/2):drag.x>r.right-edge?Math.min(14,(drag.x-r.right+edge)/2):0;
  if(speed){
   // A translated tab can increase scrollWidth; never scroll past the real strip.
   const next=Math.max(0,Math.min(drag.maxScroll,list.scrollLeft+speed));
   if(next!==list.scrollLeft){list.scrollLeft=next;position();}
  }
  frame=requestAnimationFrame(scroll);
 }
 function prepare(button,id,x,y,touch){
  const tab=button.closest('.phrase-tab'),r=tab.getBoundingClientRect();
  return {id:button.dataset.select,tab,pointer:id,startX:x,startY:y,x,scroll:list.scrollLeft,maxScroll:Math.max(0,list.scrollWidth-list.clientWidth),centerOffset:r.left+r.width/2-x,touch,downAt:now(),ready:false,active:false,index:tabs().indexOf(tab)};
 }
 function ready(){
  if(!drag||!drag.touch||drag.active)return;
  drag.ready=true;drag.tab.classList.add('hold-ready');
 }
 function activate(){
  clearTimeout(holdTimer);
  drag.active=true;drag.tab.classList.remove('hold-ready');onStart();
  if(!drag.touch)list.setPointerCapture(drag.pointer);
  drag.tab.classList.add('dragging');list.classList.add('reordering');frame=requestAnimationFrame(scroll);
 }
 function finish(cancel=false){
  if(!drag)return;
  const state=drag;drag=null;clearTimeout(holdTimer);cancelAnimationFrame(frame);
  state.tab.style.transform='';state.tab.classList.remove('dragging','hold-ready');list.classList.remove('reordering');
  for(const tab of tabs())tab.classList.remove('drop-before','drop-after');
  if(!state.touch&&list.hasPointerCapture(state.pointer))list.releasePointerCapture(state.pointer);
  if(state.active){
   list.scrollLeft=Math.max(0,Math.min(state.maxScroll,list.scrollLeft));
   suppressNextClick();
   if(!cancel)move(state.id,state.index);
  }
  else if(state.ready&&!cancel)suppressNextClick();
 }
 list.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'||!e.isPrimary||e.button!==0)return;
  resetSuppression();const button=e.target.closest('[data-select]');
  if(!button||tabs().length<2)return;
  if(drag)finish(true);
  drag=prepare(button,e.pointerId,e.clientX,e.clientY,false);
 });
 list.addEventListener('pointermove',e=>{
  if(!drag||drag.touch||e.pointerId!==drag.pointer)return;
  if(e.buttons===0){finish(true);return;}
  const dx=e.clientX-drag.startX,dy=e.clientY-drag.startY;
  if(!drag.active){
   if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){finish(true);return;}
   if(Math.abs(dx)<MOVE_PX)return;
   activate();
  }
  e.preventDefault();drag.x=e.clientX;position();
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])list.addEventListener(type,e=>{
  if(drag&&!drag.touch&&e.pointerId===drag.pointer)finish(type!=='pointerup');
 });
 const touchWithId=(touches,id)=>Array.from(touches).find(t=>t.identifier===id);
 list.addEventListener('touchstart',e=>{
  resetSuppression();
  if(drag)finish(true);
  if(e.touches.length!==1)return;
  const button=e.target.closest('[data-select]');if(!button||tabs().length<2)return;
  const t=e.touches[0];drag=prepare(button,t.identifier,t.clientX,t.clientY,true);
  holdTimer=setTimeout(ready,HOLD_MS);
 },{passive:true});
 list.addEventListener('touchmove',e=>{
  if(!drag?.touch)return;
  const t=touchWithId(e.touches,drag.pointer);if(!t||e.touches.length!==1){finish(true);return;}
  if(!e.cancelable){finish(true);return;}
  const dx=t.clientX-drag.startX,dy=t.clientY-drag.startY;
  if(!drag.active){
   if(Math.abs(dy)>MOVE_PX&&Math.abs(dy)>Math.abs(dx)){finish(true);return;}
   if(Math.abs(dx)<MOVE_PX)return;
   // Early movement is scrolling, even if the swipe continues slowly.
   if(!drag.ready&&now()-drag.downAt<HOLD_MS){finish(true);return;}
   activate();
  }
  e.preventDefault();drag.x=t.clientX;position();
 },{passive:false});
 list.addEventListener('touchend',e=>{
  if(!drag?.touch||!touchWithId(e.changedTouches,drag.pointer))return;
  if((drag.active||drag.ready)&&e.cancelable)e.preventDefault();
  finish();
 },{passive:false});
 list.addEventListener('touchcancel',e=>{if(drag?.touch&&touchWithId(e.changedTouches,drag.pointer))finish(true);},{passive:true});
 list.addEventListener('contextmenu',e=>{if(drag?.touch)e.preventDefault();});
 list.addEventListener('click',e=>{if(suppressClick){e.preventDefault();e.stopImmediatePropagation();resetSuppression();}},true);
 list.addEventListener('keydown',e=>{
  const button=e.target.closest('[data-select]');
  if(!button||!e.altKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();const index=tabs().indexOf(button.closest('.phrase-tab'))+(e.key==='ArrowLeft'?-1:1);
  if(index>=0&&index<tabs().length)move(button.dataset.select,index);
 });
}
