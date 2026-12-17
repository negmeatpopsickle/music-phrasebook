import test from 'node:test';
import assert from 'node:assert/strict';
import {controlMode,workspaceView,rememberWorkspaceView,pianoKeyHeight,pianoKeyWidth,keyboardAction} from '../dist/controls.js';
import {pianoViewport} from '../dist/piano-range.js';
const key=(key,flags={},context={})=>keyboardAction({key,...flags},context);
test('new controls start compact with explicit expanded access and bound piano height to usable score space',()=>{
 assert.equal(controlMode(undefined),'compact');assert.equal(controlMode('expanded'),'expanded');assert.equal(controlMode('compact'),'compact');
 assert.equal(pianoKeyHeight(400),180);assert.equal(pianoKeyHeight(-30),64);
 assert.equal(pianoKeyHeight(180,{bodyHeight:470,pianoChrome:210,minimumScore:140}),104);
 assert.equal(pianoKeyHeight(NaN),96);
 for(let bodyHeight=450;bodyHeight<=900;bodyHeight+=10){const size=pianoKeyHeight(180,{bodyHeight,pianoChrome:200,minimumScore:140});assert.ok(size>=64&&size<=180);assert.ok(bodyHeight-size-200-16>=140);}
});
test('typing, composing, dialogs and native controls keep their own keyboard behaviour',()=>{
 for(const c of [{editing:true},{dialog:true},{nativeControl:true}])assert.equal(key('Enter',{},c),null);
 for(const flag of ['defaultPrevented','isComposing','altKey'])assert.equal(key('r',{[flag]:true}),null);
 assert.equal(key('z',{ctrlKey:true},{editing:true}),null);
 assert.equal(key('Enter',{repeat:true}),null);assert.equal(key('r',{repeat:true}),null);
 assert.equal(key('c',{ctrlKey:true}),null);assert.equal(key('v',{metaKey:true}),null);
});
test('entry, playback and history shortcuts have explicit scopes and consistent Mac/Windows modifiers',()=>{
 assert.equal(key('Enter'),'add');assert.equal(key(' '),'play');assert.equal(key('Enter',{}, {inEditor:false}),null);
 for(const modifier of ['ctrlKey','metaKey']){assert.equal(key('s',{[modifier]:true}),'save');assert.equal(key('Z',{[modifier]:true,shiftKey:true}),'redo');assert.equal(key('z',{[modifier]:true}),'undo');}
 assert.equal(key('y',{ctrlKey:true}),'redo');assert.equal(key('c'),null);assert.equal(key('n'),null);
 assert.deepEqual(['1','2','3','4','5'].map(k=>key(k)),['duration:4','duration:2','duration:1','duration:0.5','duration:0.25']);
 assert.equal(key('ArrowUp',{shiftKey:true}),'pitch:12');assert.equal(key('ArrowDown'),'pitch:-1');
 assert.equal(key('t',{}, {mode:'compact'}),null);assert.equal(key('l',{}, {mode:'compact'}),null);
 assert.equal(key('t'),'triplet');assert.equal(key('l'),'tie');
});

test('a wider keyboard viewport reveals extra keys at the previous key spacing',()=>{
 for(const width of [700,720,768,1024,1366,1920]){
  for(let height=64;height<=180;height+=4){
   const size=pianoKeyWidth(height,width);
   assert.equal(size,Math.round(Math.min(980,width,660+Math.max(0,height-96)*3.2)));
   assert.ok(pianoViewport(0,width,size*52/15).size>=15/52-1e-9);
  }
 }
 assert.equal(pianoKeyWidth(96,1200),660);
 assert.equal(pianoKeyWidth(96,1920),660);
 assert.ok(pianoViewport(0,1920,660*52/15).size>pianoViewport(0,1200,660*52/15).size);
});
test('phones retain the original playable key spacing as the piano grows',()=>{
 for(const width of [320,360,540,650,699]){
  let previous=0;
  for(let height=64;height<=180;height+=4){
   const size=pianoKeyWidth(height,width);
   assert.equal(size,Math.round(Math.min(790,540+Math.max(0,height-80)*2.5)));
   assert.ok(size>=previous&&size<=790);
   previous=size;
  }
 }
 assert.equal(pianoKeyWidth(80,360),540);assert.ok(pianoKeyWidth(180,360)>540);
});
test('on an exceptionally wide viewport the full instrument spans the screen',()=>{
 const width=4000,size=pianoKeyWidth(96,width);
 assert.ok(size*52/15>=width);
 assert.ok(size*52/15-width<52/15);
});

test('compact note entry exposes only whole, half and quarter lengths through shortcuts',()=>{
 assert.deepEqual(['1','2','3'].map(k=>key(k,{}, {mode:'compact'})),['duration:4','duration:2','duration:1']);
 for(const k of ['4','5','.'])assert.equal(key(k,{}, {mode:'compact'}),null);
 assert.equal(key('4',{}, {mode:'expanded'}),'duration:0.5');assert.equal(key('5',{}, {mode:'expanded'}),'duration:0.25');assert.equal(key('.',{}, {mode:'expanded'}),'dot');
});

test('both Compact and Expanded can open the editor or A4 practice workspace',()=>{
 for(const mode of [undefined,'compact','expanded'])for(const request of ['create','arrange'])assert.equal(workspaceView(mode,request),request);
});


test('last workspace is stored per notebook, independent of Compact and Expanded',()=>{
 const first={preferences:{controlsMode:'compact'}},second={preferences:{controlsMode:'expanded'}};
 assert.equal(rememberWorkspaceView(first,'arrange'),'arrange');
 const restored=JSON.parse(JSON.stringify(first));assert.equal(workspaceView(restored.preferences.controlsMode,restored.preferences.workspaceView),'arrange');
 assert.equal(workspaceView(second.preferences.controlsMode,second.preferences.workspaceView),'create');
 rememberWorkspaceView(first,'create');assert.deepEqual(first.preferences,{controlsMode:'compact',workspaceView:'create'});
 assert.equal(rememberWorkspaceView(second,'invalid'),'create');
});
