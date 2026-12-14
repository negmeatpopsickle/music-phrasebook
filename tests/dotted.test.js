import {engravedNote,VF,ScoreContext,staveAt,placeNote,drawNote} from '../dist/engraving.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshSong} from '../dist/notebook.js';
import {spell,validateSong,phraseSVG,rebar,durationInfo,BASE_DURATIONS} from '../dist/music.js';
const event=(duration,beat=0,pitches=[spell(60)])=>({id:'note',bar:0,beat,duration,staff:0,pitches,lyric:'Stay'});
test('dotted lengths round-trip with the correct note shapes, flags and augmentation dots',()=>{for(const base of BASE_DURATIONS){const s=freshSong();s.time=[12,8];s.phrases[0].events=[event(base*1.5)];const restored=validateSong(JSON.parse(JSON.stringify(s)));assert.equal(restored.phrases[0].events[0].duration,base*1.5);assert.deepEqual(durationInfo(base*1.5),{base,dotted:true,triplet:false});const svg=phraseSVG(restored.phrases[0],restored);assert.match(svg,/class="augmentation-dot"/);assert.equal(engravedNote(event(base*1.5),'treble',durationInfo(base*1.5)).hasFlag(),base<1);assert.equal(svg.includes('head hollow'),base>=2);assert.equal(svg.includes('class="vf-stem"'),base<4);}});
test('dotted chords and rests render dots without changing lyrics; arbitrary durations are rejected',()=>{const s=freshSong(),p=s.phrases[0];p.events=[event(1.5,0,[spell(60),spell(64),spell(67)]),{...event(.75,1.5,[]),id:'rest'}];validateSong(s);const svg=phraseSVG(p,s);assert.equal((svg.match(/class="augmentation-dot"/g)||[]).length,4);assert.match(svg,/head-shape rest/);assert.ok(!svg.includes('undefined'));assert.equal(p.events[0].lyric,'Stay');p.events[0].duration=1.4;assert.throws(()=>validateSong(s),/timing/);});
test('meter changes preserve dotted timing and use ties for a short segment across a bar line',()=>{const s=freshSong(),p=s.phrases[0];p.events=[event(.375,1.875)];const t=rebar(s,[2,4]);validateSong(t);const es=t.phrases[0].events;assert.equal(es.length,2);assert.equal(es[0].duration,.125);assert.equal(es[1].duration,.25);assert.equal(es.reduce((sum,e)=>sum+e.duration,0),.375);assert.equal(es[0].beat,1.875);assert.equal(es[1].bar,1);assert.ok(es[0].tieTo&&es[1].tieFrom);assert.equal(es.filter(e=>e.lyric==='Stay').length,1);p.events=[event(1.5)];assert.equal(rebar(s,[4,4]).phrases[0].events[0].duration,1.5);});

test('accidentals follow their own note positions instead of stacking beside the first note',()=>{
  const ctx=new ScoreContext(),stave=staveAt(15,100,700,'bass','Db',[4,4]);
  for(const x of [180,480,620]){
    const note=engravedNote({pitches:[{step:26,alter:0}]},'bass',{base:.5});note.addModifier(new VF.Accidental('n'),0);
    placeNote(note,stave,x,ctx);drawNote(note,ctx);
    const modifier=note.getModifierStartXY(VF.Modifier.Position.LEFT,0),head=note.noteHeads[0];
    assert.ok(Math.abs(head.getAbsoluteX()+head.getWidth()/2-x)<.001);
    assert.ok(modifier.x<x&&modifier.x>x-20);
    assert.equal(modifier.y,head.getY());
  }
});
