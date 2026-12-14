import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chordPanelFrame,clampPanelFrame,mountPanelDragging} from '../dist/chord-panel.js';
function setup(){
 const handlers=new Map(),captures=new Set(),handle={setPointerCapture:id=>captures.add(id),hasPointerCapture:id=>captures.has(id),releasePointerCapture:id=>captures.delete(id)},viewport={width:800,height:640};let frame={left:100,top:150,width:440,height:350,key:'800:640:compact',manual:false};
 mountPanelDragging({addEventListener:(type,fn)=>handlers.set(type,fn)},{viewport:()=>viewport,getFrame:()=>frame,move:next=>frame=next});
 const send=(type,props={})=>handlers.get(type)?.({button:0,isPrimary:true,pointerId:1,clientX:120,clientY:165,target:{closest:()=>handle},preventDefault(){},stopPropagation(){},...props});
 return {send,frame:()=>frame,captures};
}
test('chord window drags using mouse or touch pointers, retaining its size and frame identity',()=>{
 for(const pointerType of ['mouse','touch']){const h=setup();h.send('pointerdown',{pointerType});h.send('pointermove',{pointerType,clientX:300,clientY:220});assert.equal(h.frame().left,280);assert.equal(h.frame().top,205);assert.equal(h.frame().manual,true);assert.equal(h.frame().height,350);assert.equal(h.frame().key,'800:640:compact');h.send('pointerup');assert.equal(h.captures.size,0);}
});
test('dragging stays in view and cancellation restores the original position',()=>{
 const h=setup(),before=structuredClone(h.frame());h.send('pointerdown');h.send('pointermove',{clientX:4000,clientY:-1000});assert.equal(h.frame().left,352);assert.equal(h.frame().top,8);h.send('pointercancel');assert.deepEqual(h.frame(),before);assert.equal(h.captures.size,0);
});
test('keyboard moves the same window and viewport changes keep its handle reachable',()=>{
 const h=setup();h.send('keydown',{key:'ArrowRight'});assert.equal(h.frame().left,110);h.send('keydown',{key:'ArrowDown',shiftKey:true});assert.equal(h.frame().top,190);
 for(const viewport of [{width:320,height:640},{width:568,height:280}]){
  const frame=clampPanelFrame(h.frame(),viewport);assert.ok(frame.left>=8);assert.ok(frame.top>=8);assert.ok(frame.left+frame.width<=viewport.width-8);assert.ok(frame.top+frame.height<=viewport.height-8);
  const initial=chordPanelFrame({left:200,top:400,bottom:444},viewport,true);assert.ok(initial.top+initial.height<=viewport.height-8);
 }
});
