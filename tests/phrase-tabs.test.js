import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mountPhraseReordering,revealPhraseTab} from '../dist/phrase-tabs.js';
import {movePhrase} from '../dist/song-structure.js';

// Exercise the gesture controller without a browser or a sound device.
function setup(){
 const song={phrases:['a','b','c'].map(id=>({id}))},handlers=new Map(),captures=new Set(),moves=[];
 const classes=()=>{const values=new Set();return {add:(...names)=>names.forEach(n=>values.add(n)),remove:(...names)=>names.forEach(n=>values.delete(n)),contains:n=>values.has(n)};};
 const tabs=song.phrases.map((p,i)=>{const tab={style:{},classList:classes(),getBoundingClientRect:()=>({left:i*100,width:100})};tab.button={dataset:{select:p.id},closest:()=>tab};return tab;});
 const list={scrollLeft:0,classList:classes(),querySelectorAll:()=>tabs,getBoundingClientRect:()=>({left:0,right:300,width:300}),hasPointerCapture:id=>captures.has(id),setPointerCapture:id=>captures.add(id),releasePointerCapture:id=>captures.delete(id),addEventListener:(name,fn)=>handlers.set(name,fn)};
 let started=0,clock=0;mountPhraseReordering(list,{now:()=>clock,move:(id,index)=>{moves.push([id,index]);movePhrase(song,id,index);},onStart:()=>started++});
 function send(type,{index=0,x=50,y=20,pointerType='mouse',...extra}={}){const target={closest:()=>tabs[index].button},e={target,pointerId:1,isPrimary:true,button:0,clientX:x,clientY:y,pointerType,preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.stopped=true;},...extra};handlers.get(type)?.(e);return e;}
 return {song,list,moves,send,advance:ms=>clock+=ms,started:()=>started};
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
 h.send('pointerdown',{pointerType:'touch'});h.send('pointermove',{x:52,y:60,pointerType:'touch'});h.send('pointerup',{pointerType:'touch'});
 h.send('pointerdown',{pointerType:'touch'});h.send('pointermove',{x:290,pointerType:'touch'});h.send('pointercancel',{pointerType:'touch'});
 assert.deepEqual(h.moves,[]);assert.deepEqual(h.song.phrases.map(p=>p.id),['a','b','c']);
});
test('holding before touch dragging and keyboard alternatives both update musical order',()=>{
 const h=setup();h.send('pointerdown',{index:2,x:250,pointerType:'touch'});h.advance(400);h.send('pointermove',{index:2,x:10,pointerType:'touch'});h.send('pointerup',{index:2,x:10,pointerType:'touch'});
 assert.deepEqual(h.song.phrases.map(p=>p.id),['c','a','b']);
 const keyboard=setup();keyboard.send('keydown',{index:1,altKey:true,key:'ArrowLeft'});assert.deepEqual(keyboard.song.phrases.map(p=>p.id),['b','a','c']);
});

test('ordinary horizontal swipes scroll in both directions without reordering or selecting a phrase',()=>{
 const h=setup();h.send('pointerdown',{x:250,pointerType:'touch'});
 h.send('pointermove',{x:100,pointerType:'touch'});assert.equal(h.list.scrollLeft,150);
 h.advance(500);h.send('pointermove',{x:80,pointerType:'touch'});assert.equal(h.list.scrollLeft,170);
 h.send('pointerup',{x:80,pointerType:'touch'});assert.equal(h.send('click').stopped,true);
 h.send('pointerdown',{x:80,pointerType:'touch'});h.send('pointermove',{x:180,pointerType:'touch'});
 assert.equal(h.list.scrollLeft,70);h.send('pointerup',{x:180,pointerType:'touch'});
 assert.deepEqual(h.moves,[]);assert.equal(h.started(),0);assert.deepEqual(h.song.phrases.map(p=>p.id),['a','b','c']);
});

test('revealing a new or selected phrase scrolls only its tab strip and leaves visible tabs alone',()=>{
 const list={scrollLeft:0,clientLeft:0,clientWidth:100,getBoundingClientRect:()=>({left:10}),querySelectorAll:()=>[...Array(3)].map((_,i)=>({dataset:{select:String(i)},getBoundingClientRect:()=>({left:10+i*80-list.scrollLeft,right:90+i*80-list.scrollLeft,width:80})}))};
 assert.equal(revealPhraseTab(list,'2'),true);assert.equal(list.scrollLeft,140);
 assert.equal(revealPhraseTab(list,'2'),true);assert.equal(list.scrollLeft,140);
 assert.equal(revealPhraseTab(list,'0'),true);assert.equal(list.scrollLeft,0);
 assert.equal(revealPhraseTab(list,'missing'),false);assert.equal(list.scrollLeft,0);
});
