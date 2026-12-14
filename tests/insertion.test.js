import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshSong} from '../dist/notebook.js';
import {geometry,positionAt,spell,phraseSVG,validateSong} from '../dist/music.js';
import {insertEvent,cursorAt,tieEvents} from '../dist/rhythm.js';
import {measureLedger,withVisibleGaps,validateRhythm} from '../dist/score-model.js';
import {editorPhrase} from '../dist/editor-view.js';
import {insertionStops,snapInsertion,writingInsertion,insertionPosition,insertionAtPoint,insertionLabel,adjacentInsertion,insertRest} from '../dist/insertion.js';
const setup=()=>{const s=freshSong(),p=s.phrases[0];p.bars=1;return[s,p];};
const add=(p,s,at,length=1,notes=[60],staff=0)=>insertEvent(p,s,cursorAt(at,s,staff),notes.map(n=>spell(n)),length).id;

test('insertion stops follow written boundaries and never quantize into a held note',()=>{
  const [s,p]=setup();add(p,s,0,1/3);add(p,s,1/3,1/3,[62]);add(p,s,2/3,1/3,[64]);add(p,s,1,2);
  assert.deepEqual(insertionStops(p,s,0),[0,8,16,24,72,96]);assert.deepEqual(snapInsertion(p,s,{bar:0,beat:2.5,staff:0}),{bar:0,beat:3,staff:0});
  assert.deepEqual(snapInsertion(p,s,{bar:0,beat:1.6,staff:0}),{bar:0,beat:1,staff:0});
  assert.deepEqual(adjacentInsertion(p,s,{bar:0,beat:1/3,staff:0},1),{bar:0,beat:2/3,staff:0});
});
test('caret lies between heads and hit testing recovers its boundary across wrapped systems',()=>{
  const [s,p]=setup();p.clef='grand';p.bars=3;for(let i=0;i<24;i++)add(p,s,i*.5,.5,[48+i%4],1);
  const g=geometry(p,s,{maxWidth:750});assert.ok(g.rows.length>1);
  for(const [bar,beat] of [[0,.5],[1,1],[2,2.5]]){const c={bar,beat,staff:1},pos=insertionPosition(g,p,s,c),previous=positionAt(g,p,s,bar,beat-.5,1),next=positionAt(g,p,s,bar,beat,1);assert.ok(pos.x>previous.x&&pos.x<next.x);assert.deepEqual(insertionAtPoint(g,p,s,pos.x,pos.y+20),c);}
});
test('a remaining ordinary quaver rest fills the bar without another bar or tuplets',()=>{
  const [s,p]=setup();let at=0;for(const d of [1/3,1/3,1/3,1,1,.5])at=insertEvent(p,s,cursorAt(at,s),[spell(60)],d).end;
  const before=structuredClone(p.events),grey=withVisibleGaps(p,s).events.find(e=>e.implicitGap);assert.equal(grey.duration,.5);
  const result=insertRest(p,s,{bar:0,beat:grey.beat,staff:0},grey.duration);assert.equal(result.end,4);assert.equal(p.bars,1);assert.deepEqual(p.events.filter(e=>before.some(n=>n.id===e.id)),before);assert.equal(measureLedger(p,s,0).remaining,0);assert.equal(p.events.at(-1).notation.type,'eighth');assert.ok(!p.events.at(-1).notation.timeModification);validateSong(s);
});
test('screenshot-like partial triplet tail rejects an oversized rest, then accepts the exact grey rest',()=>{
  const [s,p]=setup();p.bars=2;p.clef='grand';s.key='Db';add(p,s,0,4,[48],1);
  const first=add(p,s,4,1/3,[50],1),second=add(p,s,4+1/3,1/3,[50],1);add(p,s,4+2/3,1/3,[47],1);tieEvents(p,s,[first,second]);
  add(p,s,5,1/3,[48],1);add(p,s,5+1/3,1/3,[48],1);add(p,s,5+2/3,2,[51],1);
  const grey=withVisibleGaps(p,s).events.find(e=>e.implicitGap&&e.bar===1&&e.staff===1);assert.equal(grey.duration,1/3);
  const before=structuredClone(p),at={bar:1,beat:grey.beat,staff:1};assert.throws(()=>insertRest(p,s,at,.5),/automatic rest/);assert.deepEqual(p,before);
  const result=insertRest(p,s,at,grey.duration);assert.equal(result.end,8);assert.equal(p.bars,2);assert.equal(measureLedger(p,s,1,1).remaining,0);assert.deepEqual(p.events.filter(e=>before.events.some(n=>n.id===e.id)),before.events);validateRhythm(p,s);validateSong(s);
});
test('moving an insertion point after a full bar changes no saved bars or music',()=>{
  const [s,p]=setup();add(p,s,0,4);const before=structuredClone(p),cursor=cursorAt(4,s),shown=editorPhrase(p,{cursor});assert.equal(shown.bars,1);assert.deepEqual(p,before);assert.equal(insertionLabel(p,s,cursor),'After bar 1');
  const pos=insertionPosition(geometry(shown,s),shown,s,cursor);assert.equal(pos.barIndex,0);assert.equal(pos.beat,4);
  const result=insertRest(p,s,cursor,.5);assert.equal(result.end,4.5);assert.equal(p.bars,2);assert.equal(p.events.at(-1).bar,1);
});
test('insertion still returns to unfinished earlier bars in the same hand',()=>{
  const [s,p]=setup();p.bars=2;p.clef='grand';add(p,s,0,4,[60],0);add(p,s,0,2,[48],1);
  assert.deepEqual(writingInsertion(p,s,{bar:1,beat:0,staff:1}),{bar:0,beat:2,staff:1});
  assert.deepEqual(writingInsertion(p,s,{bar:1,beat:0,staff:0}),{bar:1,beat:0,staff:0});
});
test('triplet brackets never join pieces from opposite sides of a bar line',()=>{
  const [s,p]=setup();add(p,s,3+2/3,1/3,[]);add(p,s,4,1/6,[]);assert.equal((phraseSVG(p,s).match(/class="tuplet-number"/g)||[]).length,0);
});
