import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {freshSong} from '../dist/notebook.js';
import {spell,midi} from '../dist/music.js';
import {insertEvent,cursorAt,selectedItems,TICKS} from '../dist/rhythm.js';
const app=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
const slice=(from,to)=>app.slice(app.indexOf(from),app.indexOf(to,app.indexOf(from)));
// Exercise the real stave gesture and selection functions with a small SVG/DOM
// double. Pointerup delegates box taps to commitStaveClick in the app.
test('multi-select touch taps add and remove written events without dragging or moving the cursor on blank taps',()=>{
 const song=freshSong(),p=song.phrases[0],ids=[0,1,2].map(beat=>insertEvent(p,song,cursorAt(beat,song),[spell(60)],1).id);
 const selected={phrase:p.id,event:null,multiSelect:true};
 const svg={setPointerCapture(){},closest:()=>null};
 const targets=ids.map(id=>({dataset:{event:id},querySelectorAll:()=>[]}));
 const keys={scrollWidth:520,scrollLeft:0,clientWidth:520};
 const ctx={song,selected,cursor:{bar:0,beat:0,staff:0},duration:1,entryDuration:1,WRITTEN:{written:true},phrase:()=>p,event:()=>p.events.find(n=>n.id===selected.event),selectedItems,TICKS,cursorAt,snapInsertion:(_p,_s,c)=>c,stop(){},isPlaying:false,selectionSound:false,WHITE_KEYS:[60],midi,$:()=>keys,clearPianoDraft(){},renderPages(){},renderEditor(){},locationOnStave:()=>({bar:0,beat:0,staff:0}),svgPoint:()=>({x:10,y:15}),editorGeometry:()=>({}),insertionAtPoint:()=>({bar:0,beat:3,staff:0}),chordPitchAt:()=>null,lastNoteTap:null,performance,gesture:null,noteTargets:()=>[],centerPiano:false,beginChordDrag(){throw Error('multi-select must not drag');},canDeleteBlankBar:()=>false};
 runInNewContext(slice('function selectionItems()','function toast(')+slice('function selectEvent(','function placePhrase(')+slice('function startStaveGesture(','function beginChordDrag(')+slice('function commitStaveClick(','$(\'#papers\').addEventListener(\'pointerdown\''),ctx);
 const tap=i=>{
  const note=targets[i];const target={closest(s){if(s==='.editor-stave svg')return svg;if(s==='[data-event]'||s==='[data-event],[data-chord-bar]')return note||null;return null;}};
  ctx.startStaveGesture({target,button:0,pointerType:'touch',pointerId:1,clientX:10,clientY:15,preventDefault(){}});
  assert.equal(ctx.gesture.kind,note?'box':'touch');
  if(note){ctx.commitStaveClick(ctx.gesture.click,p);}else ctx.startStaveGesture(ctx.gesture.startEvent,true);
  ctx.gesture=null;
 };
 tap(0);assert.deepEqual([...selected.events],[ids[0]]);
 tap(1);assert.deepEqual([...selected.events],ids.slice(0,2));
 const cursorBefore={...ctx.cursor};tap(-1);assert.deepEqual({...ctx.cursor},cursorBefore);assert.deepEqual([...selected.events],ids.slice(0,2));
 tap(1);assert.deepEqual([...selected.events],[ids[0]]);
 tap(2);assert.deepEqual([...selected.events],[ids[0],ids[2]]);
 assert.equal(selected.pitch,null);assert.equal(p.events.length,3);
 selected.multiSelect=false;
 // A normal click goes back to the existing single-note selection behavior.
 ctx.commitStaveClick({id:ids[1],tapPitch:null,add:false,range:false},p);assert.deepEqual([...selected.events],[ids[1]]);
});
