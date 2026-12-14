import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshSong,hasContent} from '../dist/notebook.js';
import {spell,geometry,phraseSVG,validateSong,removeBar,rebar} from '../dist/music.js';
import {barLyric,setBarLyric,lyricFit,lyricBoxes} from '../dist/bar-lyrics.js';
import {setRepeat,barOrder,copyBarAfter,performedEvents} from '../dist/repeats.js';
import {insertEvent,cursorAt} from '../dist/rhythm.js';
import {validateRhythm} from '../dist/score-model.js';
import {pageLayout,pagePhraseSVG} from '../dist/page-layout.js';
const setup=()=>{const s=freshSong(),p=s.phrases[0];p.clef='grand';p.bars=3;return[s,p];};
const add=(p,s,at,length=1,staff=0)=>insertEvent(p,s,cursorAt(at,s,staff),[spell(staff?48:60)],length);

test('bar lyrics preserve legacy words and become an independent editable line',()=>{
  const [s,p]=setup();add(p,s,0);add(p,s,1,1,1);p.events[0].lyric='Hello';p.events[1].lyric='again';p.lyrics='An older phrase';
  const original=structuredClone(p);assert.equal(barLyric(p,0),'Hello again An older phrase');assert.deepEqual(p,original);
  setBarLyric(p,0,'A replacement line');assert.equal(barLyric(p,0),'A replacement line');assert.ok(p.events.every(e=>e.lyric===''));assert.equal(p.lyrics,'');
  const saved=validateSong(JSON.parse(JSON.stringify(s)));assert.equal(barLyric(saved.phrases[0],0),'A replacement line');assert.ok(hasContent(saved));
  setBarLyric(p,0,'');assert.equal(barLyric(p,0),'');assert.throws(()=>setBarLyric(p,3,'outside'),/bar/);
});
test('lyrics use fixed bar boxes centered between grand staves without widening music',()=>{
  const [s,p]=setup();add(p,s,0);const before=geometry(p,s,{maxWidth:1000});setBarLyric(p,0,'A long line of words that should fit into this bar');
  const after=geometry(p,s,{maxWidth:1000}),boxes=lyricBoxes(after,p);assert.equal(after.width,before.width);assert.equal(after.height,before.height);assert.deepEqual(after.rows.map(r=>r.bars.map(b=>b.width)),before.rows.map(r=>r.bars.map(b=>b.width)));
  const row=after.rows[0],box=boxes[0];assert.equal(box.width,row.bars[0].width-14);assert.ok(box.y>row.staffTops[0]+40);assert.ok(box.y+box.height<row.staffTops[1]);assert.ok(Math.abs(row.lyricY-((row.staffTops[0]+40+row.staffTops[1])/2+5))<=10);
  const short=lyricFit('Hello',box.width-10),long=lyricFit(box.text,box.width-10);assert.ok(short.spacing>long.spacing);assert.ok(long.fontSize<=short.fontSize);assert.ok(long.length<=box.width-10);
  p.clef='treble';const single=geometry(p,s);assert.ok(lyricBoxes(single,p)[0].y>single.top+40);
});
test('bar lyrics print as one escaped fitted line and wrap with their original bars',()=>{
  const [s,p]=setup();p.bars=12;setBarLyric(p,8,'Words & <symbols> in a later bar');const svg=phraseSVG(p,s);assert.ok(svg.includes('Words &amp; &lt;symbols&gt;'));assert.equal((svg.match(/class="lyric bar-lyric"/g)||[]).length,1);assert.ok(svg.includes('text-anchor="middle"'));
  const pages=pageLayout(s),text=pages.flatMap(page=>page.pieces.map(piece=>pagePhraseSVG(piece,s))).join('');assert.ok(text.includes('data-lyric-bar="8"'));assert.ok(!text.includes('<input'));
});
test('copying a bar inserts both hands and labels, preserving later bar content and independent IDs',()=>{
  const [s,p]=setup();add(p,s,0,.5);add(p,s,.5,.5);add(p,s,0,4,1);add(p,s,4,4);p.chords=[{bar:0,beat:0,text:'Cmaj7'},{bar:1,beat:0,text:'Dm7'}];p.lyrics='Words from an old song';setRepeat(p,0,1);
  const source=structuredClone(p.events.filter(e=>e.bar===0)),later=structuredClone(p.events.find(e=>e.bar===1)),ids=new Set(p.events.map(e=>e.id));assert.equal(copyBarAfter(p,s,0),1);assert.equal(p.bars,4);
  const copied=p.events.filter(e=>e.bar===1);assert.equal(copied.length,source.length);assert.ok(copied.every(e=>!ids.has(e.id)));assert.deepEqual(copied.map(e=>[e.beat,e.duration,e.staff,e.pitches]),source.map(e=>[e.beat,e.duration,e.staff,e.pitches]));
  assert.deepEqual(p.events.find(e=>e.id===later.id),{...later,bar:2});assert.deepEqual(p.chords.map(c=>[c.bar,c.text]),[[0,'Cmaj7'],[2,'Dm7'],[1,'Cmaj7']]);assert.equal(barLyric(p,1),'Words from an old song');assert.deepEqual(p.repeat,{start:0,end:2});validateRhythm(p,s);validateSong(s);
});
test('copied ties stay internal to their bar and incoming or outgoing ties do not join unrelated attacks',()=>{
  const [s,p]=setup();add(p,s,0,5);const before=structuredClone(p.events);copyBarAfter(p,s,0);const copy=p.events.find(e=>e.bar===1);assert.equal(copy.tieFrom,false);assert.equal(copy.tieTo,false);assert.equal(copy.tieGroup,undefined);assert.equal(p.events.find(e=>e.id===before[1].id).bar,2);assert.ok(p.events.every(e=>!e.tieFrom&&!e.tieTo));validateRhythm(p,s);
  const [s2,p2]=setup();add(p2,s2,0,1);add(p2,s2,1,1);for(const [i,e]of p2.events.entries())Object.assign(e,{tieGroup:'pair',tieFrom:i>0,tieTo:i===0});copyBarAfter(p2,s2,0);const copied=p2.events.filter(e=>e.bar===1);assert.equal(copied[0].tieGroup,copied[1].tieGroup);assert.notEqual(copied[0].tieGroup,'pair');assert.ok(copied[0].tieTo&&copied[1].tieFrom);
});
test('repeat playback follows a bounded two-pass order and does not change saved music',()=>{
  const [s,p]=setup();p.bars=5;for(let b=0;b<5;b++)add(p,s,b*4,1);setRepeat(p,1,3);const original=structuredClone(p);assert.deepEqual(barOrder(p),[0,1,2,3,1,2,3,4]);
  const played=performedEvents(p,s);assert.equal(played.bars,8);assert.deepEqual(played.events.map(e=>e.playAt),[0,4,8,12,16,20,24,28]);assert.deepEqual(p,original);validateSong(s);assert.throws(()=>setRepeat(p,3,1),/within/);assert.deepEqual(p,original);
});
test('repeat jumps break boundary ties while a normal second-pass continuation still ties',()=>{
  const [s,p]=setup();add(p,s,0,5);setRepeat(p,0,0);const {events}=performedEvents(p,s);assert.equal(events[0].tieTo,false);assert.equal(events[1].tieTo,true);assert.equal(events[2].tieFrom,true);assert.deepEqual(events.map(e=>e.playAt),[0,4,8]);
  const [s2,p2]=setup();add(p2,s2,3,2);setRepeat(p2,1,1);const performance=performedEvents(p2,s2).events;assert.equal(performance.find(e=>e.playAt===4).tieFrom,true);assert.equal(performance.find(e=>e.playAt===8).tieFrom,false);
});
test('repeat marks and lyrics survive removing bars, and invalid portable values are rejected',()=>{
  const [s,p]=setup();setBarLyric(p,0,'First');setBarLyric(p,1,'Second');setBarLyric(p,2,'Third');setRepeat(p,1,2);removeBar(p,1);assert.deepEqual(p.repeat,{start:1,end:1});assert.equal(barLyric(p,1),'Third');validateSong(s);removeBar(p,1);assert.equal(p.repeat,undefined);validateSong(s);
  for(const repeat of [{start:-1,end:0},{start:0,end:10},{start:1,end:0}])assert.throws(()=>validateSong({...s,phrases:[{...p,repeat}]}),/repeat/);
  assert.throws(()=>validateSong({...s,phrases:[{...p,barLyrics:[{}]}]}),/lyrics/);p.bars=32;const original=structuredClone(p);assert.throws(()=>copyBarAfter(p,s,0),/32 bars/);assert.deepEqual(p,original);
});

test('changing meter reanchors bar lyrics and repeat boundaries to the same musical time',()=>{
  const [s,p]=setup();p.bars=4;setBarLyric(p,0,'One');setBarLyric(p,1,'Two');setBarLyric(p,2,'Three');setRepeat(p,2,3);
  const next=rebar(s,[8,4]),q=next.phrases[0];assert.equal(q.bars,2);assert.equal(barLyric(q,0),'One Two');assert.equal(barLyric(q,1),'Three');assert.deepEqual(q.repeat,{start:1,end:1});validateSong(next);validateRhythm(q,next);assert.deepEqual(p.repeat,{start:2,end:3});
});

test('lyrics reserve clearance around low treble ledger notes',()=>{
 const [s,p]=setup();add(p,s,0);p.events[0].pitches=[spell(48)];const g=geometry(p,s),row=g.rows[0],box=lyricBoxes(g,p)[0];const lowestHead=row.top+40-(p.events[0].pitches[0].step-30)*5;assert.ok(box.y>lowestHead+4);assert.ok(box.y+box.height<row.staffTops[1]);
});

test('bass triplet brackets and lyric boxes have separate vertical space without changing bars or music',()=>{
 const [s,p]=setup();s.key='Db';p.bars=4;
 for(let bar=0;bar<4;bar++){insertEvent(p,s,cursorAt(bar*4,s),[61,65,68].map(n=>spell(n,'Db')),4);for(let n=0;n<3;n++)insertEvent(p,s,cursorAt(bar*4+n/3,s,1),[spell([49,49,46][n],'Db')],1/3);}
 setBarLyric(p,0,'Intro');const original=structuredClone(p),g=geometry(p,s,{maxWidth:1400}),box=lyricBoxes(g,p)[0],r=g.rows[0];assert.deepEqual(p,original);assert.equal(r.bars[0].width,240);assert.equal(g.rows.length,1);
 const svg=phraseSVG(p,s,null,null,{maxWidth:1400});assert.equal((svg.match(/class="tuplet-number"/g)||[]).length,4);assert.ok(r.staffTops[1]-box.y-box.height>24);assert.ok(svg.includes('Intro'));
});
