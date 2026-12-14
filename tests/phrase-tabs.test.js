import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mountPhraseReordering} from '../dist/phrase-tabs.js';
import {movePhrase} from '../dist/song-structure.js';

// Exercise the gesture controller without a browser or a sound device.
function setup(){
 const song={phrases:['a','b','c'].map(id=>({id}))},handlers=new Map(),captures=new Set(),moves=[];
 const classes=()=>{const values=new Set();return {add:(...names)=>names.forEach(n=>values.add(n)),remove:(...names)=>names.forEach(n=>values.delete(n)),contains:n=>values.has(n)};};
 const tabs=song.phrases.map((p,i)=>{const tab={style:{},classList:classes(),getBoundingClientRect:()=>({left:i*100,width:100})};tab.button={dataset:{select:p.id},closest:()=>tab};return tab;});
 const list={scrollLeft:0,classList:classes(),querySelectorAll:()=>tabs,getBoundingClientRect:()=>({left:0,right:300,width:300}),hasPointerCapture:id=>captures.has(id),setPointerCapture:id=>captures.add(id),releasePointerCapture:id=>captures.delete(id),addEventListener:(name,fn)=>handlers.set(name,fn)};
 let started=0;mountPhraseReordering(list,{move:(id,index)=>{moves.push([id,index]);movePhrase(song,id,index);},onStart:()=>started++});
 function send(type,{index=0,x=50,y=20,pointerType='mouse',...extra}={}){const target={closest:()=>tabs[index].button},e={target,pointerId:1,isPrimary:true,button:0,clientX:x,clientY:y,pointerType,preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.stopped=true;},...extra};handlers.get(type)?.(e);return e;}
 return {song,list,moves,send,started:()=>started};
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
test('horizontal touch dragging and keyboard alternatives both update musical order',()=>{
 const h=setup();h.send('pointerdown',{index:2,x:250,pointerType:'touch'});h.send('pointermove',{index:2,x:10,pointerType:'touch'});h.send('pointerup',{index:2,x:10,pointerType:'touch'});
 assert.deepEqual(h.song.phrases.map(p=>p.id),['c','a','b']);
 const keyboard=setup();keyboard.send('keydown',{index:1,altKey:true,key:'ArrowLeft'});assert.deepEqual(keyboard.song.phrases.map(p=>p.id),['b','a','c']);
});
