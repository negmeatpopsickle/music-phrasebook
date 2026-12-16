import test from 'node:test';
import assert from 'node:assert/strict';
import {editorScoreFit,editorScrollTarget} from '../dist/editor-layout.js';
const geometry={width:700,height:640,rows:[{y:0,height:300,staffTops:[60,210],bars:[{bar:0},{bar:1}]},{y:320,height:300,staffTops:[380,530],bars:[{bar:2}]}]};
test('screen fitting keeps a grand staff above the piano without changing print geometry',()=>{
 const before=structuredClone(geometry),fit=editorScoreFit(geometry,720,250,0);
 assert.ok(fit.row.height*fit.scale<=234);
 assert.ok(fit.width<=704);
 assert.equal(fit.scale,editorScoreFit(geometry,720,250,2).scale);
 assert.deepEqual(geometry,before);
});
test('inserting on a wrapped line reveals that line and preserves a visible line',()=>{
 const fit=editorScoreFit(geometry,720,330,2),scroll=editorScrollTarget(fit,330,0);
 assert.ok(scroll>0);
 assert.ok(fit.row.y*fit.scale>=scroll);
 assert.ok((fit.row.y+fit.row.height)*fit.scale<=scroll+330);
 assert.equal(editorScrollTarget(fit,330,scroll),scroll);
});
test('very short displays keep the chosen stave in view and never exceed the screen width',()=>{
 const fit=editorScoreFit(geometry,320,100,2);
 assert.ok(fit.width<=304);assert.equal(fit.scale,304/geometry.width);
 const top=editorScrollTarget(fit,100,0,0),bass=editorScrollTarget(fit,100,0,1);
 assert.ok(bass>top);
 for(const [scroll,line] of [[top,380],[bass,530]])assert.ok((line+20)*fit.scale>scroll&&(line+20)*fit.scale<scroll+100);
});

import {freshSong} from '../dist/notebook.js';
import {geometry as engrave,phraseSVG,spell,positionAt,pointToNote} from '../dist/music.js';
import {editorNotationLayout,fitEditorPhraseSpacing} from '../dist/editor-layout.js';
function tabletScore(bars=8){
 const s=freshSong(),p=s.phrases[0];s.key='Ab';p.clef='grand';p.showLyrics=true;p.bars=bars;p.events=[];p.chords=[];
 for(let bar=0;bar<bars;bar++){
  p.events.push({id:`treble-${bar}`,bar,beat:0,staff:0,duration:4,pitches:[spell(60,'Ab'),spell(65,'Ab'),spell(68,'Ab')],lyric:''},{id:`bass-${bar}`,bar,beat:0,staff:1,duration:4,pitches:[spell(44,'Ab')],lyric:''});
  p.chords.push({bar,beat:0,text:'Ab6',roman:bar===0?'I':''});
 }
 return [s,p];
}
const screenFit=(l,w,h,bar=0)=>editorScoreFit({...l.g,width:l.g.width+48},w,h,bar,l.scale);
test('short landscape tablet systems fill nearly the entire score pane without stretching glyphs',()=>{
 const [s,p]=tabletScore(12),before=structuredClone(s),w=1200,h=220;
 for(const density of [.45,1,1.4]){
  const source={...p,noteSpacing:density},l=editorNotationLayout(source,s,w,h),fit=screenFit(l,w,h);
  assert.ok(fit.scale<1);assert.ok(fit.width<=w-16+1e-8);
  assert.ok(l.g.rows[0].width*fit.scale>=w-66);
  assert.deepEqual(l.g.rows.flatMap(r=>r.bars.map(b=>b.bar)),Array.from({length:12},(_,i)=>i));
  for(const row of l.g.rows.filter(r=>r.bars.length>1))assert.ok(Math.abs(row.width-l.options.maxWidth)<.001);
  assert.equal(fit.scale,screenFit(l,w,h,11).scale);
  assert.ok(phraseSVG(source,s,null,null,l.options).includes(`viewBox="0 0 ${l.g.width} ${l.g.height}"`));
 }
 assert.deepEqual(s,before);
});
test('resizing and density change wrapping; cursor and note coordinates use the justified geometry',()=>{
 const [s,p]=tabletScore(12),w=1200,h=220;
 const compact=editorNotationLayout({...p,noteSpacing:.45},s,w,h),roomy=editorNotationLayout({...p,noteSpacing:1.4},s,w,h);
 assert.ok(compact.g.rows[0].bars.length>roomy.g.rows[0].bars.length);
 for(const row of compact.g.rows)for(const bar of row.bars)for(const beat of [0,1,2,3]){
  const pos=positionAt(compact.g,p,s,bar.bar,beat,0),loc=pointToNote(compact.g,p,s,pos.x,pos.y+20);
  assert.equal(loc.bar,bar.bar);assert.equal(loc.beat,beat);assert.equal(loc.staff,0);
 }
 assert.ok(editorNotationLayout(p,s,390,400).g.rows.length>compact.g.rows.length);
});
test('fit on one line uses tablet engraving width and small phrases keep natural one-bar spacing',()=>{
 const [s,p]=tabletScore(6),w=1200,h=220,printBefore=engrave(p,s,{maxWidth:650,practiceSpacing:true}),spacing=fitEditorPhraseSpacing(p,s,w,h);
 assert.ok(spacing>=.45&&spacing<=1.4);
 const l=editorNotationLayout({...p,noteSpacing:spacing},s,w,h);
 assert.equal(l.g.rows.length,1);assert.ok(l.g.width*screenFit(l,w,h).scale>=w-66);
 const [shortSong,short]=tabletScore(1),single=editorNotationLayout(short,shortSong,w,h);
 assert.ok(single.g.width<single.options.maxWidth);
 // Editor-only width has no effect on the existing A4 engraving.
 assert.deepEqual(engrave(p,s,{maxWidth:650,practiceSpacing:true}),printBefore);
});
