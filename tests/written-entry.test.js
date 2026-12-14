import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshSong} from '../dist/notebook.js';
import {spell,phraseSVG,validateSong} from '../dist/music.js';
import {insertEvent,cursorAt,selectedItems,tieEvents,resizeEvents,duplicateEvents,tripletEvents,logicalEvent} from '../dist/rhythm.js';
import {withVisibleGaps,measureLedger,writingCursor,eventTicks,validateRhythm} from '../dist/score-model.js';
const written={written:true};
const setup=()=>{const s=freshSong(),p=s.phrases[0];p.bars=1;return[s,p];};
const add=(p,s,at,length=1,notes=[60],staff=0)=>insertEvent(p,s,cursorAt(at,s,staff),notes.map(n=>spell(n)),length).id;

test('selecting either written end of a tie highlights only that note; playback still joins them',()=>{
  const [s,p]=setup(),a=add(p,s,0,.5),b=add(p,s,.5,.5);tieEvents(p,s,[a,b]);
  for(const id of [a,b]){const selection=selectedItems(p,s,[id],written);assert.equal(selection.length,1);assert.deepEqual(selection[0].ids,[id]);assert.equal(selection[0].length,12);const svg=phraseSVG(p,s,{event:id,events:selection.flatMap(e=>e.ids)});assert.equal((svg.match(/class="note selected"/g)||[]).length,1);}
  assert.equal(logicalEvent(p,s,a).length,24);assert.equal((phraseSVG(p,s).match(/class="tie"/g)||[]).length,1);
});
test('editing or duplicating one written tied note uses only its own length',()=>{
  const [s,p]=setup(),a=add(p,s,0,.5),b=add(p,s,.5,.5),c=add(p,s,1,1,[62]);tieEvents(p,s,[a,b]);
  resizeEvents(p,s,[b],1,written);assert.equal(p.events.find(e=>e.id===a).duration,.5);assert.equal(p.events.find(e=>e.id===b).duration,1);assert.equal(p.events.find(e=>e.id===c).beat,1.5);assert.equal(logicalEvent(p,s,a).length,36);
  const [copy]=duplicateEvents(p,s,[a],null,written);assert.equal(p.events.find(e=>e.id===copy).duration,.5);validateRhythm(p,s);validateSong(s);
});
test('three written notes, including two tied notes, can be explicitly made a triplet',()=>{
  const [s,p]=setup(),ids=[add(p,s,0,.5),add(p,s,.5,.5),add(p,s,1,.5,[62])];tieEvents(p,s,ids.slice(0,2));
  tripletEvents(p,s,ids,written);assert.equal(selectedItems(p,s,ids,written).length,3);assert.ok(ids.every(id=>p.events.find(e=>e.id===id).duration===1/3));assert.equal(measureLedger(p,s,0).end,24);assert.equal((phraseSVG(p,s).match(/class="tuplet-number"/g)||[]).length,1);validateRhythm(p,s);
});
test('grey remainder rests shrink with entry and disappear when the bar is filled',()=>{
  const [s,p]=setup();let view=withVisibleGaps(p,s);assert.equal(view.events.length,1);assert.equal(view.events[0].measureRest,true);assert.match(phraseSVG(p,s),/data-auto-rest="true"/);
  add(p,s,0,2,[60,64,67]);view=withVisibleGaps(p,s);assert.equal(view.events.filter(e=>e.implicitGap).reduce((n,e)=>n+eventTicks(e),0),48);
  add(p,s,2,1);assert.equal(withVisibleGaps(p,s).events.filter(e=>e.implicitGap).reduce((n,e)=>n+eventTicks(e),0),24);
  add(p,s,3,.5,[]);assert.equal(withVisibleGaps(p,s).events.filter(e=>e.implicitGap).reduce((n,e)=>n+eventTicks(e),0),12);
  add(p,s,3.5,.5);assert.equal(withVisibleGaps(p,s).events.filter(e=>e.implicitGap).length,0);assert.equal(p.events.length,4);assert.ok(p.events.every(e=>!e.implicitGap));validateSong(JSON.parse(JSON.stringify(s)));
});
test('internal and trailing grey rests account for all unfilled time, including triplet fractions',()=>{
  for(const duration of [1/3,2/3,.25,.5,.75,1,1.5,2,3]){const [s,p]=setup();add(p,s,0,duration);const rests=withVisibleGaps(p,s).events.filter(e=>e.implicitGap);assert.equal(rests.reduce((n,e)=>n+eventTicks(e),0),96-Math.round(duration*24));}
  const [s,p]=setup();add(p,s,1,1);const before=JSON.stringify(p),view=withVisibleGaps(p,s);assert.equal(view.events.filter(e=>e.internalGap).reduce((n,e)=>n+eventTicks(e),0),24);assert.equal(view.events.filter(e=>e.implicitGap).reduce((n,e)=>n+eventTicks(e),0),72);assert.equal(JSON.stringify(p),before);assert.equal(withVisibleGaps(view,s).events.length,view.events.length);
});
test('writing in a later bar returns to the first unfinished bar in the same hand',()=>{
  const [s,p]=setup();p.clef='grand';p.bars=3;add(p,s,0,4,[60],0);add(p,s,0,2,[48],1);add(p,s,8,1,[50],1);
  assert.deepEqual(writingCursor(p,s,{bar:2,beat:1,staff:1}),{bar:0,beat:2,staff:1});
  assert.deepEqual(writingCursor(p,s,{bar:2,beat:1,staff:0}),{bar:1,beat:0,staff:0});
  add(p,s,2,2,[48],1);assert.deepEqual(writingCursor(p,s,{bar:2,beat:1,staff:1}),{bar:1,beat:0,staff:1});
  // Deliberately choosing a position within the current bar remains possible;
  // any intervening time is now represented by visible grey rests.
  assert.deepEqual(writingCursor(p,s,{bar:0,beat:1,staff:1}),{bar:0,beat:1,staff:1});
});
test('an internal gap also prevents accidental writing in a later bar',()=>{
  const [s,p]=setup();add(p,s,0,1);add(p,s,2,2);assert.equal(measureLedger(p,s,0).remaining,0);assert.deepEqual(writingCursor(p,s,{bar:1,beat:0,staff:0}),{bar:0,beat:1,staff:0});
});
