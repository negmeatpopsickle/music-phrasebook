import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshSong} from '../dist/notebook.js';
import {spell,midi} from '../dist/music.js';
import {selectedItems,insertEvent,cursorAt} from '../dist/rhythm.js';
import {chordInversions,canInvertSelection,rotateChord} from '../dist/editor-view.js';
import {validateRhythm} from '../dist/score-model.js';
const written={written:true};
const add=(p,s,at,notes,length=1,staff=0)=>insertEvent(p,s,cursorAt(at,s,staff),notes.map(n=>spell(n)),length).id;

test('a selected progression inverts each chord independently while leaving single notes, rests and unselected chords alone',()=>{
 const s=freshSong(),p=s.phrases[0];p.bars=2;
 const c=add(p,s,0,[60,64,67]),f=add(p,s,1,[65,69,72]),single=add(p,s,2,[74]),rest=add(p,s,3,[]),untouched=add(p,s,4,[67,71,74]);
 const before=structuredClone(p),items=selectedItems(p,s,[c,f,single,rest],written),up=chordInversions(p,items,1),down=chordInversions(p,items,-1);
 assert.deepEqual(up.map(c=>c.pitches.map(midi)),[[64,67,72],[69,72,77]]);assert.deepEqual(down.map(c=>c.pitches.map(midi)),[[55,60,64],[60,65,69]]);
 assert.deepEqual(up.flatMap(c=>c.ids),[c,f]);assert.ok(!up.some(c=>c.ids.includes(untouched)));assert.deepEqual(p,before);
});
test('selecting one written segment also inverts its tied continuation without changing rhythm or the other stave',()=>{
 const s=freshSong(),p=s.phrases[0];p.bars=3;p.clef='grand';const id=add(p,s,3,[60,64,67],2),bass=add(p,s,3,[48],2,1),other=add(p,s,8,[62,65,69]);
 const before=structuredClone(p),change=chordInversions(p,selectedItems(p,s,[id,other],written),1),chain=p.events.filter(e=>e.tieGroup===p.events.find(e=>e.id===id).tieGroup);
 assert.equal(chain.length,2);assert.deepEqual(new Set(change[0].ids),new Set(chain.map(e=>e.id)));assert.ok(!change.flatMap(c=>c.ids).includes(bass));
 for(const c of change)for(const e of p.events)if(c.ids.includes(e.id))e.pitches=structuredClone(c.pitches);
 assert.deepEqual(p.events.map(({pitches,...e})=>e),before.events.map(({pitches,...e})=>e));assert.deepEqual(p.events.filter(e=>chain.some(n=>n.id===e.id)).map(e=>e.pitches.map(midi)),[[64,67,72],[64,67,72]]);validateRhythm(p,s);
});
test('one out-of-range inversion rejects the entire selection without changing any chords',()=>{
 const s=freshSong(),p=s.phrases[0],a=add(p,s,0,[60,64,67]),b=add(p,s,1,[102,108]),before=structuredClone(p);
 assert.throws(()=>chordInversions(p,selectedItems(p,s,[a,b],written),1),/88-key/);assert.deepEqual(p,before);
 assert.deepEqual(chordInversions(p,[],1),[]);
});


test('single notes, including ties and pending pitches, cannot invert',()=>{
 const s=freshSong(),p=s.phrases[0];p.bars=2;
 const id=add(p,s,3,[61],2),items=selectedItems(p,s,[id],written),before=structuredClone(p);
 assert.equal(canInvertSelection(items),false);
 assert.deepEqual(chordInversions(p,items,1),[]);
 assert.deepEqual(chordInversions(p,items,-1),[]);
 assert.throws(()=>rotateChord([spell(61)],1),/Select a chord/);
 assert.equal(canInvertSelection([]),false);
 assert.deepEqual(p,before);
});

test('an individually selected chord tone cannot invert, but selecting the entire chord works',()=>{
 const s=freshSong(),p=s.phrases[0],id=add(p,s,0,[60,64,67]),items=selectedItems(p,s,[id],written),before=structuredClone(p);
 assert.equal(canInvertSelection(items,1),false);
 assert.deepEqual(chordInversions(p,items,1,1),[]);
 assert.deepEqual(chordInversions(p,items,-1,1),[]);
 assert.equal(canInvertSelection(items),true);
 assert.deepEqual(chordInversions(p,items,1)[0].pitches.map(midi),[64,67,72]);
 assert.deepEqual(p,before);
});

test('an out-of-range single note does not prevent a selected chord from inverting',()=>{
 const s=freshSong(),p=s.phrases[0],a=add(p,s,0,[60,64,67]),b=add(p,s,1,[108]),before=structuredClone(p);
 const items=selectedItems(p,s,[a,b],written);
 assert.equal(canInvertSelection(items),true);
 assert.deepEqual(chordInversions(p,items,1).map(c=>c.pitches.map(midi)),[[64,67,72]]);
 assert.deepEqual(p,before);
});
