import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshSong} from '../dist/notebook.js';
import {spell,validateSong,phraseSVG,rebar} from '../dist/music.js';
import {insertEvent,resizeEvent,logicalEvents,logicalEvent,duplicateEvent,copyEvent,toggleTie,cursorAt,durationInfo,TICKS,tieEvents,tripletEvents,tupletGroups,beatLabel,snapCursor,endCursor} from '../dist/rhythm.js';
const setup=()=>{const s=freshSong();s.phrases[0].bars=1;return [s,s.phrases[0]];};
const add=(p,s,at,d=1,notes=[60])=>insertEvent(p,s,cursorAt(at,s),notes.map(n=>spell(n)),d);
test('three quavers and a crotchet use 2.5 beats; the remaining 1.5 beats accept notes',()=>{const[s,p]=setup();let at=0;for(const d of [.5,.5,.5,1,1,.5])at=add(p,s,at,d).end;assert.equal(at,4);assert.equal(p.bars,1);assert.equal(p.events.length,6);validateSong(s);});
test('inserting before existing music pushes it and its labels; long notes tie across bars',()=>{const[s,p]=setup();const a=add(p,s,0,1,[60,64,67]),b=add(p,s,1,2,[62,65,69]);p.chords=[{bar:0,beat:1,text:'Dm'}];add(p,s,1,2,[59]);assert.equal(logicalEvent(p,s,b.id).at/TICKS,3);assert.equal(logicalEvent(p,s,b.id).length/TICKS,2);assert.deepEqual(p.chords,[{bar:0,beat:3,text:'Dm'}]);assert.equal(p.bars,2);assert.ok(p.events.some(e=>e.tieTo));assert.ok(p.events.some(e=>e.tieFrom));validateSong(s);});
test('resizing a chord shifts following music and labels by the length change',()=>{const[s,p]=setup();const a=add(p,s,0,1,[60,64,67]),b=add(p,s,1,1,[62]);p.chords=[{bar:0,beat:0,text:'C'},{bar:0,beat:1,text:'Dm'}];resizeEvent(p,s,a.id,4);assert.equal(logicalEvent(p,s,b.id).at/TICKS,4);assert.equal(p.chords[1].bar,1);resizeEvent(p,s,a.id,.5);assert.equal(logicalEvent(p,s,b.id).at/TICKS,.5);assert.equal(p.chords[0].text,'C');validateSong(s);});
test('inserting inside a held note splits it around the insertion and keeps every beat',()=>{const[s,p]=setup();add(p,s,0,4);add(p,s,1,1,[64]);assert.deepEqual(logicalEvents(p,s).map(e=>[e.at/TICKS,e.length/TICKS,e.event.pitches[0].step]),[[0,1,28],[1,1,30],[2,3,28]]);validateSong(s);});
test('inserting at a full bar automatically creates a new bar; capacity failures are atomic',()=>{const[s,p]=setup();add(p,s,0,4);add(p,s,4,1);assert.equal(p.bars,2);p.bars=32;const before=structuredClone(p);assert.throws(()=>add(p,s,128,1),/32 bars/);assert.deepEqual(p,before);});
test('three quaver triplets occupy exactly one beat and render a bracket',()=>{const[s,p]=setup();let at=0;for(let i=0;i<12;i++)at=add(p,s,at,1/3).end;assert.equal(at,4);assert.equal(p.bars,1);assert.equal(logicalEvents(p,s).length,12);assert.deepEqual(durationInfo(1/3),{base:.5,dotted:false,triplet:true});validateSong(JSON.parse(JSON.stringify(s)));assert.equal((phraseSVG(p,s).match(/class="tuplet-number"/g)||[]).length,4);const t=rebar(s,[3,4]);validateSong(t);assert.equal(t.phrases[0].events.reduce((a,e)=>a+Math.round(e.duration*TICKS),0),96);});
test('manual ties join matching pitches, undo by snapshot, untie cleanly and reject different notes',()=>{const[s,p]=setup();const a=add(p,s,0,1,[60,64]),b=add(p,s,1,1,[60,64]);assert.equal(toggleTie(p,s,a.id),true);assert.equal(logicalEvents(p,s).length,1);assert.equal(logicalEvent(p,s,a.id).length/TICKS,2);assert.match(phraseSVG(p,s),/class="tie"/);assert.equal(toggleTie(p,s,a.id),false);assert.equal(logicalEvents(p,s).length,2);p.events[1].pitches=[spell(62)];assert.throws(()=>toggleTie(p,s,a.id),/same pitches/);});
test('duplicate and paste create independent chords, preserve length and labels, and push later music',()=>{const[s,p]=setup();const a=add(p,s,0,1.5,[60,64,67]),b=add(p,s,1.5,.5,[62]);p.chords=[{bar:0,beat:0,text:'Cmaj7'}];const copy=copyEvent(p,s,a.id);const d=duplicateEvent(p,s,a.id);assert.equal(logicalEvent(p,s,b.id).at/TICKS,3);assert.deepEqual(copy.pitches,logicalEvent(p,s,d.id).event.pitches);assert.equal(copy.duration,1.5);assert.equal(p.chords[1].text,'Cmaj7');copy.pitches[0].step++;assert.notDeepEqual(copy.pitches,logicalEvent(p,s,a.id).event.pitches);const pasted=insertEvent(p,s,cursorAt(4,s),copy.pitches,copy.duration,copy);assert.equal(logicalEvent(p,s,pasted.id).at/TICKS,4);assert.equal(p.bars,2);validateSong(s);});
test('ripple edits keep the other hand in place, including its tied notes',()=>{const[s,p]=setup();p.clef='grand';const left=insertEvent(p,s,cursorAt(3.5,s,1),[spell(48)],2);const right=add(p,s,0,1,[60,64]);add(p,s,1,.5,[67]);resizeEvent(p,s,right.id,3);assert.equal(logicalEvent(p,s,left.id).at/TICKS,3.5);assert.equal(logicalEvent(p,s,left.id).length/TICKS,2);assert.equal(logicalEvent(p,s,left.id).ids.length,2);validateSong(s);});
test('mixed dotted and triplet edits preserve duration, avoid overlaps and survive portable save',()=>{const[s,p]=setup();let at=0;for(const d of [1/3,1/3,1/3,1.5,.75,.5])at=add(p,s,at,d).end;const first=p.events[0].id;resizeEvent(p,s,first,1.5);add(p,s,2+1/3,.75,[64,67]);const restored=validateSong(JSON.parse(JSON.stringify(s)));const items=logicalEvents(restored.phrases[0],restored).sort((a,b)=>a.at-b.at);for(let i=1;i<items.length;i++)assert.ok(items[i].at>=items[i-1].at+items[i-1].length);assert.equal(items.reduce((a,e)=>a+e.length,0),136);assert.ok(restored.phrases[0].events.some(e=>e.tieTo));});

const tripletCount=(p,s)=>tupletGroups(p.events,s).length;
test('a tied opening triplet survives rest insertion and the fourth beat accepts rest-note-note',()=>{
  const[s,p]=setup();p.clef='grand';s.key='Db';
  const right=insertEvent(p,s,cursorAt(0,s,0),[61,65,68].map(n=>spell(n,'Db')),2).id;
  const left=(at,d,notes)=>insertEvent(p,s,cursorAt(at,s,1),notes.map(n=>spell(n,'Db')),d);
  const opening=[left(0,1/3,[50]),left(1/3,1/3,[50]),left(2/3,1/3,[47])].map(e=>e.id);
  tieEvents(p,s,opening.slice(0,2));
  left(1,1,[48]);left(2,1,[51]);
  const before=structuredClone(p.events.filter(e=>opening.includes(e.id)));
  const rest=left(3,1/3,[]);assert.equal(rest.end,3+1/3);
  assert.deepEqual(p.events.filter(e=>opening.includes(e.id)),before);
  assert.equal(tripletCount(p,s),1); // No boxed 3 on an unfinished rest.
  const pickup=left(rest.end,1/3,[46]);const last=left(pickup.end,1/3,[48]);
  assert.equal(last.end,4);assert.equal(p.bars,1);
  assert.equal(logicalEvent(p,s,right).length,48);
  const groups=tupletGroups(p.events,s);assert.equal(groups.length,2);
  assert.deepEqual(groups[1].map(e=>[e.beat,e.duration,e.pitches.length]),[[3,1/3,0],[3+1/3,1/3,1],[3+2/3,1/3,1]]);
  assert.equal(p.events.filter(e=>e.staff===1).reduce((n,e)=>n+Math.round(e.duration*TICKS),0),96);
  const svg=phraseSVG(p,s);assert.equal((svg.match(/class="tuplet-number"/g)||[]).length,2);assert.match(svg,/class="tie"/);assert.match(svg,/head-shape rest/);
  const restored=validateSong(JSON.parse(JSON.stringify(s)));assert.equal(tripletCount(restored.phrases[0],restored),2);
  left(last.end,1,[49]);assert.equal(p.bars,2);assert.equal(tripletCount(p,s),2);assert.deepEqual(p.events.filter(e=>opening.includes(e.id)),before);
});
test('rest followed by two ordinary quavers can be converted into a final beat triplet',()=>{
  const[s,p]=setup();add(p,s,0,3);
  const ids=[add(p,s,3,.5,[]).id,add(p,s,3.5,.5,[62]).id,add(p,s,4,.5,[64]).id];
  tripletEvents(p,s,ids);
  assert.deepEqual(logicalEvents(p,s).slice(1).map(e=>[e.at,e.length]),[[72,8],[80,8],[88,8]]);
  assert.equal(tripletCount(p,s),1);assert.equal(p.events.find(e=>e.id===ids[0]).pitches.length,0);validateSong(s);
});
test('legacy mixed-value triplets share one bracket and unfinished groups have none',()=>{
  const[s,p]=setup();add(p,s,0,2/3);assert.equal(tripletCount(p,s),0);
  add(p,s,2/3,1/3,[62]);assert.equal(tripletCount(p,s),1);
  add(p,s,3,1/3,[]);assert.equal(tripletCount(p,s),1);
  add(p,s,3+1/3,1/3,[64]);assert.equal(tripletCount(p,s),1);
  add(p,s,3+2/3,1/3,[65]);assert.equal(tripletCount(p,s),2);
  assert.equal((phraseSVG(p,s).match(/class="tuplet-number"/g)||[]).length,2);
});
test('triplet positions are labelled as beat fractions rather than decimals',()=>{
  assert.equal(beatLabel(3),'4');assert.equal(beatLabel(3+1/3),'4 + ⅓');assert.equal(beatLabel(3+2/3),'4 + ⅔');assert.equal(beatLabel(3.5),'4 + ½');
});

test('entry positions snap to the chosen rhythm and continue finds the end of the correct hand',()=>{
  const[s,p]=setup();p.clef='grand';add(p,s,0,2,[60]);insertEvent(p,s,cursorAt(0,s,1),[spell(48)],3);
  assert.deepEqual(endCursor(p,s,1),{bar:0,beat:3,staff:1});assert.deepEqual(endCursor(p,s,0),{bar:0,beat:2,staff:0});
  assert.deepEqual(snapCursor(3+23/24,s,1,1/3),{bar:1,beat:0,staff:1});
  assert.deepEqual(snapCursor(3.32,s,1,1/3),{bar:0,beat:3+1/3,staff:1});assert.deepEqual(snapCursor(2.99,{time:[3,4]},1,2/3),{bar:1,beat:0,staff:1});
  const rest=insertEvent(p,s,endCursor(p,s,1),[],1/3);const a=insertEvent(p,s,cursorAt(rest.end,s,1),[spell(57,'Db')],1/3);insertEvent(p,s,cursorAt(a.end,s,1),[spell(48)],1/3);
  assert.deepEqual(endCursor(p,s,1),{bar:1,beat:0,staff:1});assert.ok(p.events.every(e=>e.duration>=1/3));validateSong(s);
});
