import test from 'node:test';
import assert from 'node:assert/strict';
import {removeEmptiedBars,canDeleteBlankBar} from '../dist/bar-lifecycle.js';
import {makePhrase,spell} from '../dist/music.js';
import {pianoPanelSplit} from '../dist/controls.js';
const note=(id,bar,staff=0,rest=false)=>({id,bar,beat:0,duration:1,staff,pitches:rest?[]:[spell(60)],lyric:''});
test('only explicitly emptied bars disappear; another hand or an explicit rest retains a bar',()=>{
 const p=makePhrase();p.bars=4;p.events=[note('bass',0,1),note('rest',1,0,true),note('next',3)];
 assert.deepEqual(removeEmptiedBars(p,[0,1]),[]);
 assert.deepEqual(removeEmptiedBars(p,[2]),[2]);assert.equal(p.bars,3);assert.equal(p.events.at(-1).bar,2);
 p.events=p.events.filter(e=>e.id!=='bass');assert.deepEqual(removeEmptiedBars(p,[0]),[0]);assert.equal(p.bars,2);assert.equal(p.events.find(e=>e.id==='rest').bar,0);
});
test('bar deletion reanchors annotations and repeats, preserves untouched blanks and keeps one stave',()=>{
 const p=makePhrase();p.bars=4;p.barLyrics=['one','two','three','four'];p.chords=[{bar:0,beat:0,text:'C'},{bar:3,beat:0,text:'G'}];p.repeat={start:2,end:3};p.events=[note('later',3)];
 assert.deepEqual(removeEmptiedBars(p,[0,2]),[2,0]);assert.equal(p.bars,2);assert.equal(p.events[0].bar,1);assert.deepEqual(p.barLyrics,['two','four']);assert.deepEqual(p.chords,[{bar:1,beat:0,text:'G'}]);assert.deepEqual(p.repeat,{start:1,end:1});
 p.events=[];removeEmptiedBars(p,[1,0]);assert.equal(p.bars,1);
});
test('deleting an automatic rest only removes a wholly blank bar, preserving label-only ideas',()=>{
 const p=makePhrase();assert.equal(canDeleteBlankBar(p,null),false);assert.equal(canDeleteBlankBar(p,1),true);p.chords=[{bar:1,beat:0,text:'Dm9'}];assert.equal(canDeleteBlankBar(p,1),false);p.chords=[];p.barLyrics=[null,'remember'];assert.equal(canDeleteBlankBar(p,1),false);p.barLyrics=[];p.events=[note('rest',1,1,true)];assert.equal(canDeleteBlankBar(p,1),false);
});
test('piano divider stays within a 60/40 split and reserves usable keys at short heights',()=>{
 for(const bodyHeight of [450,600,800])for(const request of [-3,.4,.5,.6,3]){
  const r=pianoPanelSplit(request,{bodyHeight,pianoChrome:110});assert.ok(r.share>=.4&&r.share<=.6);assert.ok(r.keyHeight>=64);assert.ok(Math.abs((r.panelHeight+r.scoreHeight)-(bodyHeight-18))<1);assert.ok(Math.abs(r.panelHeight/(bodyHeight-18)-r.share)<.003);
 }
 assert.equal(pianoPanelSplit(undefined,{bodyHeight:800}).share,.4);
 assert.equal(pianoPanelSplit(.6,{bodyHeight:800}).share,.6);
});
