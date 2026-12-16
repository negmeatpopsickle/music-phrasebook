import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mountPhraseReordering,revealPhraseTab} from '../dist/phrase-tabs.js';
import {movePhrase} from '../dist/song-structure.js';

// Exercise the gesture controller without a browser or a sound device.
function setup({width=300,scrollWidth=300}={}){
 const song={phrases:['a','b','c'].map(id=>({id}))},handlers=new Map(),captures=new Set(),moves=[];
 const classes=()=>{const values=new Set();return {add:(...names)=>names.forEach(n=>values.add(n)),remove:(...names)=>names.forEach(n=>values.delete(n)),contains:n=>values.has(n)};};
 const tabs=song.phrases.map((p,i)=>{const tab={style:{},classList:classes(),getBoundingClientRect:()=>({left:i*100-list.scrollLeft,width:100})};tab.button={dataset:{select:p.id},closest:()=>tab};return tab;});
 const list={scrollLeft:0,clientWidth:width,scrollWidth,classList:classes(),querySelectorAll:()=>tabs,getBoundingClientRect:()=>({left:0,right:width,width}),hasPointerCapture:id=>captures.has(id),setPointerCapture:id=>captures.add(id),releasePointerCapture:id=>captures.delete(id),addEventListener:(name,fn)=>handlers.set(name,fn)};
 let started=0,clock=0;mountPhraseReordering(list,{now:()=>clock,move:(id,index)=>{moves.push([id,index]);movePhrase(song,id,index);},onStart:()=>started++});
 function send(type,{index=0,x=50,y=20,pointerType='mouse',...extra}={}){const target={closest:()=>tabs[index].button},e={target,pointerId:1,isPrimary:true,button:0,clientX:x,clientY:y,pointerType,preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.stopped=true;},...extra};handlers.get(type)?.(e);return e;}
 function touch(type,{index=0,x=50,y=20,cancelable=true,...extra}={}){const target={closest:()=>tabs[index].button},t={identifier:1,clientX:x,clientY:y},end=type==='touchend'||type==='touchcancel',e={target,touches:end?[]:[t],changedTouches:[t],cancelable,preventDefault(){this.prevented=true;},...extra};handlers.get(type)?.(e);return e;}
 return {song,list,moves,send,touch,advance:ms=>clock+=ms,started:()=>started};
}
globalThis.requestAnimationFrame=()=>1;globalThis.cancelAnimationFrame=()=>{};

test('dragging a tab reorders the song once and suppresses the click after dropping',()=>{
 const h=setup();h.send('pointerdown');h.send('pointermove',{x:290});
 assert.deepEqual(h.moves,[]);assert.equal(h.started(),1);
 h.send('pointerup',{x:290});assert.deepEqual(h.song.phrases.map(p=>p.id),['b','c','a']);assert.deepEqual(h.moves,[['a',2]]);
 const click=h.send('click');assert.equal(click.prevented,true);assert.equal(click.stopped,true);
 assert.equal(h.send('click').stopped,undefined);
});
test('ordinary taps, cancelled drags and vertical touch scrolling leave phrase order unchanged',()=>{
 const h=setup();h.send('pointerdown');h.send('pointerup');assert.equal(h.send('click').stopped,undefined);
 h.touch('touchstart');h.advance(400);assert.equal(h.touch('touchmove',{x:52,y:60}).prevented,undefined);h.touch('touchend');
 h.touch('touchstart');h.advance(400);h.touch('touchmove',{x:290});h.touch('touchcancel');
 assert.deepEqual(h.moves,[]);assert.deepEqual(h.song.phrases.map(p=>p.id),['a','b','c']);
});
test('holding before touch dragging and keyboard alternatives both update musical order',()=>{
 const h=setup();h.touch('touchstart',{index:2,x:250});h.advance(400);assert.equal(h.touch('touchmove',{index:2,x:10}).prevented,true);h.touch('touchend',{index:2,x:10});
 assert.deepEqual(h.song.phrases.map(p=>p.id),['c','a','b']);
 const keyboard=setup();keyboard.send('keydown',{index:1,altKey:true,key:'ArrowLeft'});assert.deepEqual(keyboard.song.phrases.map(p=>p.id),['b','a','c']);
});

test('ordinary horizontal swipes remain native and never turn into reorder after a delay',()=>{
 const h=setup({width:150,scrollWidth:300});h.touch('touchstart',{index:1,x:120});
 assert.equal(h.touch('touchmove',{x:95}).prevented,undefined);
 h.list.scrollLeft=25; // the browser scrolls the strip, not the gesture handler
 h.advance(500);assert.equal(h.touch('touchmove',{x:40}).prevented,undefined);
 h.touch('touchend',{x:40});assert.equal(h.send('click').stopped,undefined);
 assert.equal(h.list.scrollLeft,25);assert.deepEqual(h.moves,[]);assert.equal(h.started(),0);
});
test('a browser-owned scroll cannot become a reorder, even after the hold delay',()=>{
 const h=setup();h.touch('touchstart');h.advance(400);
 assert.equal(h.touch('touchmove',{x:250,cancelable:false}).prevented,undefined);
 h.touch('touchend');assert.deepEqual(h.moves,[]);assert.equal(h.started(),0);
});
test('touch pointer events do not compete with native touch gestures',()=>{
 const h=setup();h.send('pointerdown',{pointerType:'touch'});h.advance(500);
 assert.equal(h.send('pointermove',{x:290,pointerType:'touch'}).prevented,undefined);
 h.send('pointerup',{pointerType:'touch'});assert.deepEqual(h.moves,[]);
});
test('a deliberate new tap is not suppressed after completing a drag',()=>{
 const h=setup();h.send('pointerdown');h.send('pointermove',{x:290});h.send('pointerup',{x:290});
 h.touch('touchstart');h.touch('touchend');assert.equal(h.send('click').stopped,undefined);
});

test('revealing a new or selected phrase scrolls only its tab strip and leaves visible tabs alone',()=>{
 const list={scrollLeft:0,clientLeft:0,clientWidth:100,getBoundingClientRect:()=>({left:10}),querySelectorAll:()=>[...Array(3)].map((_,i)=>({dataset:{select:String(i)},getBoundingClientRect:()=>({left:10+i*80-list.scrollLeft,right:90+i*80-list.scrollLeft,width:80})}))};
 assert.equal(revealPhraseTab(list,'2'),true);assert.equal(list.scrollLeft,140);
 assert.equal(revealPhraseTab(list,'2'),true);assert.equal(list.scrollLeft,140);
 assert.equal(revealPhraseTab(list,'0'),true);assert.equal(list.scrollLeft,0);
 assert.equal(revealPhraseTab(list,'missing'),false);assert.equal(list.scrollLeft,0);
});

test('revealing the final phrase includes the trailing Add button if both fit',()=>{
 const list={scrollLeft:0,clientLeft:0,clientWidth:130,getBoundingClientRect:()=>({left:0}),querySelectorAll:()=>[...Array(3)].map((_,i)=>({dataset:{select:String(i)},getBoundingClientRect:()=>({left:i*80-list.scrollLeft,right:(i+1)*80-list.scrollLeft,width:80})})),querySelector:()=>({getBoundingClientRect:()=>({left:242-list.scrollLeft,right:276-list.scrollLeft,width:34})})};
 assert.equal(revealPhraseTab(list,'2'),true);assert.equal(list.scrollLeft,146);
 list.clientWidth=100;list.scrollLeft=0;
 assert.equal(revealPhraseTab(list,'2'),true);assert.equal(list.scrollLeft,140);
});

test('drag autoscroll stops at the original tab-strip edge even if the dragged tab extends its overflow',()=>{
 const original=globalThis.requestAnimationFrame;let tick;
 globalThis.requestAnimationFrame=fn=>{tick=fn;return 1;};
 try{
  const h=setup({width:150,scrollWidth:300});h.send('pointerdown');h.send('pointermove',{x:220});
  h.list.scrollWidth=600;for(let i=0;i<40;i++)tick();
  assert.equal(h.list.scrollLeft,150);h.send('pointerup',{x:220});assert.equal(h.list.scrollLeft,150);
 }finally{globalThis.requestAnimationFrame=original;}
});

test('moving the mouse after releasing outside the strip cannot start a phantom drag',()=>{
 const h=setup();h.send('pointerdown');h.send('pointermove',{x:290,buttons:0});h.send('pointerup',{x:290});
 assert.deepEqual(h.moves,[]);assert.equal(h.started(),0);
});
