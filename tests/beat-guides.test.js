import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshSong} from '../dist/notebook.js';
import {geometry,phraseSVG,spell} from '../dist/music.js';
import {insertEvent,cursorAt} from '../dist/rhythm.js';
import {insertionAtPoint,insertionStops,insertionPosition} from '../dist/insertion.js';
import {beatGuides,withBeatGuides} from '../dist/beat-guides.js';

test('each bar has one subtle guide per time-signature beat, across clefs and wrapped lines',()=>{
 for(const time of [[4,4],[3,4],[2,4],[6,8],[9,8],[5,4],[7,8]])for(const clef of ['treble','grand','bass']){
  const s=freshSong(),p=s.phrases[0];s.time=time;p.clef=clef;p.bars=3;
  const g=geometry(p,s,{maxWidth:300}),guides=beatGuides(g,p,s),staffCount=clef==='grand'?2:1;
  assert.equal(guides.length,time[0]*3*staffCount);
  for(let bar=0;bar<3;bar++)for(let staff=0;staff<staffCount;staff++){
   const marks=guides.filter(mark=>mark.bar===bar&&mark.staff===staff);
   assert.deepEqual(marks.map(mark=>mark.beat),Array.from({length:time[0]},(_,i)=>i*4/time[1]));
   for(const mark of marks){assert.deepEqual(insertionAtPoint(g,p,s,mark.x,(mark.y1+mark.y2)/2),{bar,beat:mark.beat,staff});}
   for(let i=1;i<marks.length;i++)assert.ok(marks[i].x>marks[i-1].x);
  }
 }
});
test('guides use cursor positions and do not depend on key signature or selected note length',()=>{
 const s=freshSong(),p=s.phrases[0];s.key='Db';insertEvent(p,s,cursorAt(0,s),[spell(61,s.key)],1);
 const before=structuredClone(s),g=geometry(p,s,{maxWidth:400});
 for(const mark of beatGuides(g,p,s))assert.equal(mark.x,insertionPosition(g,p,s,mark).x);
 assert.deepEqual(s,before);
});
test('held notes remain intact and guides interpolate through their occupied beats',()=>{
 const s=freshSong(),p=s.phrases[0];insertEvent(p,s,cursorAt(0,s),[spell(60)],4);const before=structuredClone(p),g=geometry(p,s);
 const marks=beatGuides(g,p,s);assert.equal(new Set(marks.map(mark=>mark.x)).size,4);assert.deepEqual(insertionStops(p,s,0),[0,96]);assert.deepEqual(p,before);
});
test('empty-bar beat positions span the bar instead of being squeezed into its first half',()=>{
 const s=freshSong(),p=s.phrases[0],g=geometry(p,s),bar=g.rows[0].bars[0],marks=beatGuides(g,p,s);
 assert.ok(marks[3].x>bar.x+bar.width*.65);assert.ok(insertionPosition(g,p,s,{bar:0,beat:4,staff:0}).x>bar.x+bar.width*.9);
});
test('guide layers are optional, drawn behind notes, and absent from ordinary print notation',()=>{
 const s=freshSong(),p=s.phrases[0],g=geometry(p,s),svg=phraseSVG(p,s),withGuides=withBeatGuides(svg,g,p,s);
 assert.equal(withBeatGuides(svg,g,p,s,false),svg);assert.ok(!svg.includes('beat-guides'));assert.equal((withGuides.match(/class="beat-guide"/g)||[]).length,4);
 assert.ok(withGuides.indexOf('class="beat-guides"')<withGuides.indexOf('class="implicit-gap'));
 assert.match(withGuides,/aria-hidden="true" pointer-events="none"/);
});

test('half-note treble chords and quarter-note bass use the same evenly spaced beat grid',()=>{
 const s=freshSong(),p=s.phrases[0];p.clef='grand';p.bars=2;s.key='F';
 for(const beat of [0,2,4])insertEvent(p,s,cursorAt(beat,s),[spell(60),spell(64),spell(67)],2);
 for(let beat=0;beat<8;beat++)insertEvent(p,s,cursorAt(beat,s,1),[spell(48+beat)],1);
 p.chords=[{bar:0,beat:0,text:'F'},{bar:0,beat:2,text:'Dm'},{bar:1,beat:0,text:'G'},{bar:1,beat:2,text:'C'}];
 const before=structuredClone(s);
 for(const maxWidth of [300,700,1400]){
  const g=geometry(p,s,{maxWidth,proportional:true}),marks=beatGuides(g,p,s);
  for(let bar=0;bar<2;bar++){
   const treble=marks.filter(m=>m.bar===bar&&m.staff===0),bass=marks.filter(m=>m.bar===bar&&m.staff===1);
   assert.deepEqual(treble.map(m=>m.x),bass.map(m=>m.x));const gap=treble[1].x-treble[0].x;
   for(let i=2;i<4;i++)assert.ok(Math.abs((treble[i].x-treble[i-1].x)-gap)<1e-8);
   for(const mark of bass)assert.deepEqual(insertionAtPoint(g,p,s,mark.x,(mark.y1+mark.y2)/2),{bar,beat:mark.beat,staff:1});
  }
 }
 assert.deepEqual(s,before);
});
test('mixed written durations retain rhythmic proportions in the editor grid',async()=>{
 const {positionAt}=await import('../dist/music.js'),s=freshSong(),p=s.phrases[0];
 for(const [at,length] of [[0,.5],[.5,.5],[1,1],[2,2]])insertEvent(p,s,cursorAt(at,s),[spell(60)],length);
 const g=geometry(p,s,{maxWidth:1000,proportional:true}),x=beat=>positionAt(g,p,s,0,beat).x,marks=beatGuides(g,p,s);
 assert.ok(Math.abs((x(1)-x(.5))-(x(.5)-x(0)))<1e-8);assert.ok(Math.abs((x(2)-x(1))-2*(x(.5)-x(0)))<1e-8);
 for(const mark of marks)assert.ok(Math.abs(x(mark.beat)-mark.x-12)<1e-8);
});
