import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mountPracticeGestures} from '../dist/practice-gestures.js';
import {movePracticeItem,resizePracticeItem,resizePracticeEdge,scalePracticeItem} from '../dist/practice-layout.js';
function setup(resize=false,axis='both'){
 const handlers=new Map(),item={id:'box',type:'phrase',x:20,y:20,width:320,height:160},node={dataset:{layoutItem:'box'},style:{}},captures=new Set(),control={closest:()=>node,hasAttribute:()=>resize,getAttribute:()=>axis,setPointerCapture:id=>captures.add(id),hasPointerCapture:id=>captures.has(id),releasePointerCapture:id=>captures.delete(id)},surface={addEventListener:(name,fn)=>handlers.set(name,fn)};let cancelled=0,commits=0,previews=[];
 mountPracticeGestures(surface,{zoom:()=>.5,find:()=>item,select(){},preview:(original,dx,dy,isResize,axis)=>isResize?(['x','y'].includes(axis)?scalePracticeItem(original,axis,axis==='x'?dx:dy):['left','right','top','bottom'].includes(axis)?resizePracticeEdge(original,axis,dx,dy):resizePracticeItem(original,original.width+dx,original.height+dy)):movePracticeItem(original,original.x+dx,original.y+dy),commit:(id,next)=>{Object.assign(item,next);commits++;},onPreview:(next)=>previews.push(structuredClone(next)),cancel:()=>cancelled++});
 const send=(type,x=0,y=0)=>handlers.get(type)?.({button:0,isPrimary:true,pointerId:1,clientX:x,clientY:y,target:{closest:selector=>selector.startsWith('[data-layout')?control:null},preventDefault(){},stopImmediatePropagation(){}});
 return {item,send,previews,cancelled:()=>cancelled,commits:()=>commits};
}
test('moving and resizing at half-page zoom uses page coordinates and commits only at release',()=>{
 for(const resize of [false,true]){const h=setup(resize);h.send('pointerdown');h.send('pointermove',50,30);assert.equal(h.commits(),0);h.send('pointerup',50,30);assert.equal(h.commits(),1);
  if(resize){assert.equal(h.item.width,420);assert.equal(h.item.height,220);}else{assert.equal(h.item.x,120);assert.equal(h.item.y,80);}
 }
});
test('cancelled gestures restore the layout and leave the saved box untouched',()=>{
 const h=setup(),before=structuredClone(h.item);h.send('pointerdown');h.send('pointermove',50,30);h.send('pointercancel');assert.deepEqual(h.item,before);assert.equal(h.cancelled(),1);assert.equal(h.commits(),0);
});

test('notation receives live box dimensions before release, leaving saved dimensions untouched',()=>{
 const h=setup(true);h.send('pointerdown');h.send('pointermove',50,30);
 assert.equal(h.previews[0].width,420);assert.equal(h.previews[0].height,220);assert.equal(h.item.width,320);
 h.send('pointermove',70,50);assert.equal(h.previews[1].width,460);assert.equal(h.item.width,320);
 h.send('pointerup');assert.equal(h.item.width,460);assert.equal(h.commits(),1);
});

test('a cross-page preview commits the target page and preserves free horizontal placement',()=>{
 const handlers=new Map(),item={id:'phrase',type:'phrase',page:0,x:0,y:0,width:200,height:150},node={dataset:{layoutItem:'phrase'},style:{}},captures=new Set(),control={closest:()=>node,hasAttribute:()=>false,setPointerCapture:id=>captures.add(id),hasPointerCapture:id=>captures.has(id),releasePointerCapture:id=>captures.delete(id)},surface={addEventListener:(name,fn)=>handlers.set(name,fn)};
 mountPracticeGestures(surface,{zoom:()=>.5,find:()=>item,select(){},preview(){throw Error('Use page geometry for a move.');},drop:(original,point)=>({...original,page:1,x:point.x/.5,y:(point.y-500)/.5}),commit:(id,next)=>Object.assign(item,next),cancel(){}});
 const send=(type,x,y)=>handlers.get(type)({button:0,isPrimary:true,pointerId:1,clientX:x,clientY:y,target:{closest:selector=>selector.startsWith('[data-layout')?control:null},preventDefault(){},stopImmediatePropagation(){}});
 send('pointerdown',0,0);send('pointermove',200,600);assert.equal(item.page,0);send('pointerup',200,600);assert.equal(item.page,1);assert.equal(item.x,400);assert.equal(item.y,200);
});


test('midpoint handles compress only their own axis at page zoom',()=>{
 for(const axis of ['x','y']){
  const h=setup(true,axis);h.send('pointerdown');const x=axis==='x'?-40:200,y=axis==='y'?-20:200;
  h.send('pointermove',x,y);assert.equal(h.item.width,320);h.send('pointerup',x,y);
  assert.deepEqual([h.item.x,h.item.y,h.item.width,h.item.height,h.item.wrapWidth,h.item.boxScaleX??1,h.item.boxScaleY??1,h.item.flowHeight],[20,20,axis==='x'?240:320,axis==='y'?120:160,320,axis==='x'?.75:1,axis==='y'?.75:1,axis==='y'?120:undefined]);
  assert.equal(h.item.manualSize,undefined);
 }
});

test('all four edge gestures are routed in page coordinates, keeping the opposite edge fixed',()=>{
 for(const [axis,x,y,w,h,cx,cy] of [['left',120,20,220,160,100,0],['right',20,20,420,160,0,0],['top',20,80,320,100,0,60],['bottom',20,20,320,220,0,0]]){
  const hnd=setup(true,axis);hnd.send('pointerdown');hnd.send('pointermove',50,30);hnd.send('pointerup',50,30);
  const item=hnd.item;assert.deepEqual([item.x,item.y,item.width,item.height,item.cropX??0,item.cropY??0],[x,y,w,h,cx,cy]);assert.equal(item.wrapWidth,320);
 }
});

test('dedicated vertical reorder grip stages a swipe only on release; cancellation leaves order unchanged',async()=>{
 const {mountPracticeReordering}=await import('../dist/practice-gestures.js');
 const handlers=new Map(),captures=new Set(),moves=[],rows=['a','b','c'].map((id,index)=>{
  const classes=new Set(),r={dataset:{practiceOrderId:id},style:{},classList:{add:x=>classes.add(x),remove:(...xs)=>xs.forEach(x=>classes.delete(x))},getBoundingClientRect:()=>({top:index*50,height:50})};
  r.grip={closest:()=>r,setPointerCapture:id=>captures.add(id),hasPointerCapture:id=>captures.has(id),releasePointerCapture:id=>captures.delete(id)};return r;
 });
 const list={scrollTop:0,querySelectorAll:()=>rows,addEventListener:(name,fn)=>handlers.set(name,fn)};
 mountPracticeReordering(list,{move:(id,index)=>moves.push([id,index]),requestFrame:()=>1,cancelFrame(){}});
 const send=(type,y,grip=rows[0].grip)=>handlers.get(type)?.({button:0,isPrimary:true,pointerId:1,clientY:y,target:{closest:()=>grip},preventDefault(){}});
 send('pointerdown',25,null);send('pointermove',140);send('pointerup',140);assert.equal(moves.length,0);
 send('pointerdown',25);send('pointermove',140);assert.equal(moves.length,0);assert.match(rows[0].style.transform,/115px/);
 send('pointercancel',140);assert.equal(moves.length,0);assert.equal(rows[0].style.transform,'');
 send('pointerdown',25);send('pointermove',140);send('pointerup',140);assert.deepEqual(moves,[['a',2]]);
 send('pointerdown',125,rows[2].grip);send('pointermove',5,rows[2].grip);send('pointerup',5,rows[2].grip);assert.deepEqual(moves,[['a',2],['c',0]]);
});

test('resize paints only the latest pointer position per frame and flushes pending movement at release',()=>{
 const handlers=new Map(),frames=new Map(),previews=[],captures=new Set(),item={id:'box',type:'text',x:10,y:20,width:280,height:90};let index=0,commits=0,cancels=0,layerTop=100;
 const node={style:{},dataset:{layoutItem:'box'},parentElement:{getBoundingClientRect:()=>({left:0,top:layerTop})}};
 const control={closest:()=>node,hasAttribute:()=>true,getAttribute:()=> 'both',setPointerCapture:id=>captures.add(id),hasPointerCapture:id=>captures.has(id),releasePointerCapture:id=>captures.delete(id)};
 const surface={addEventListener:(name,fn)=>handlers.set(name,fn)};
 mountPracticeGestures(surface,{zoom:()=>.5,find:()=>item,select(){},preview:(original,dx,dy)=>resizePracticeItem(original,original.width+dx,original.height+dy),commit:(id,next)=>{Object.assign(item,next);commits++;},cancel:()=>cancels++,onPreview:next=>previews.push(structuredClone(next)),requestFrame:fn=>{frames.set(++index,fn);return index;},cancelFrame:id=>frames.delete(id)});
 const send=(type,x=0,y=0)=>handlers.get(type)?.({button:0,isPrimary:true,pointerId:1,clientX:x,clientY:y,target:{closest:selector=>selector.startsWith('[data-layout')?control:null},preventDefault(){},stopImmediatePropagation(){}});
 const flush=()=>{const pending=[...frames.values()];frames.clear();pending.forEach(fn=>fn());};
 send('pointerdown');send('pointermove',10,10);send('pointermove',20,30);assert.equal(frames.size,1);assert.equal(previews.length,0);flush();assert.deepEqual([previews[0].width,previews[0].height],[320,150]);assert.equal(commits,0);
 layerTop=90;send('pointermove',40,50);send('pointerup',40,50);assert.equal(frames.size,0);assert.deepEqual([item.width,item.height],[360,210]);assert.equal(commits,1);
 send('pointerdown');send('pointermove',30,20);send('pointercancel');assert.equal(frames.size,0);assert.equal(cancels,1);assert.equal(commits,1);
});
