import {test} from 'node:test';
import assert from 'node:assert/strict';
import {watchEditorWidth,reflowLyricInputs} from '../dist/editor-viewport.js';
import {freshSong} from '../dist/notebook.js';
import {geometry} from '../dist/music.js';
import {lyricBoxes,setBarLyric} from '../dist/bar-lyrics.js';

// Model the resize stream emitted by a keyboard opening/closing, browser chrome,
// rotation and continuous desktop resizing without a real OS keyboard.
function viewport(width=390){const listeners=new Map(),jobs=new Map();let id=0;return {innerWidth:width,innerHeight:800,addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:(name)=>listeners.delete(name),setTimeout:fn=>{jobs.set(++id,fn);return id;},clearTimeout:id=>jobs.delete(id),resize(w,h){this.innerWidth=w;this.innerHeight=h;listeners.get('resize')?.();},flush(){const all=[...jobs.values()];jobs.clear();all.forEach(fn=>fn());},get pending(){return jobs.size;}};}
test('keyboard and browser-chrome height changes never rebuild or resize the editor',()=>{
 const win=viewport(),calls=[];const detach=watchEditorWidth(win,()=>calls.push(win.innerWidth));
 for(const height of [780,600,420,399,420,600,800])win.resize(390,height);win.flush();assert.deepEqual(calls,[]);
 win.resize(844,390);win.resize(844,350);win.flush();assert.deepEqual(calls,[844]);detach();win.resize(390,800);win.flush();assert.equal(calls.length,1);
});
test('real width changes debounce and are not cancelled by height-only keyboard events',()=>{
 const win=viewport(),calls=[];watchEditorWidth(win,()=>calls.push(win.innerWidth));win.resize(600,800);win.resize(700,800);win.resize(800,800);win.resize(800,400);assert.equal(win.pending,1);win.flush();assert.deepEqual(calls,[800]);win.resize(390,400);win.flush();assert.deepEqual(calls,[800,390]);
});
test('rotation reflows the same lyric input objects while preserving text, caret and composition state',()=>{
 const song=freshSong(),p=song.phrases[0];p.clef='grand';p.bars=4;setBarLyric(p,0,'A melody in progress');const inputs=new Map(Array.from({length:4},(_,bar)=>[bar,{value:bar?'':'A melody in progress',style:{},selectionStart:9,selectionEnd:9,isComposing:true}]));
 const focused=inputs.get(0),container={querySelector:s=>inputs.get(Number(s.match(/"(\d+)"/)[1]))};
 const wide=lyricBoxes(geometry(p,song,{maxWidth:1100}),p),narrow=lyricBoxes(geometry(p,song,{maxWidth:300}),p);reflowLyricInputs(container,wide);const firstTop=focused.style.top;reflowLyricInputs(container,narrow);
 assert.equal(inputs.get(0),focused);assert.equal(focused.value,'A melody in progress');assert.equal(focused.selectionStart,9);assert.equal(focused.selectionEnd,9);assert.equal(focused.isComposing,true);assert.equal(focused.style.top,firstTop);assert.notEqual(inputs.get(3).style.top,wide[3].y+'px');assert.equal(focused.style.width,narrow[0].width+'px');
});
