import {test} from 'node:test';
import assert from 'node:assert/strict';
import {usesTouchControls,withoutShortcutHint} from '../dist/device.js';
import {pianoViewport,overviewGrab,overviewScroll} from '../dist/piano-range.js';
import {emptySong,phraseSVG,geometry} from '../dist/music.js';

test('shortcut help is hidden for touchscreens and tablets independently of their viewport width',()=>{
 assert.equal(usesTouchControls(),false);assert.equal(usesTouchControls({maxTouchPoints:5}),true);assert.equal(usesTouchControls({coarsePointer:true}),true);assert.equal(usesTouchControls({maxTouchPoints:0,coarsePointer:false}),false);
 assert.equal(withoutShortcutHint('Copy selection (Ctrl/⌘ C)'),'Copy selection');assert.equal(withoutShortcutHint('Duplicate selection (D)'),'Duplicate selection');assert.equal(withoutShortcutHint('Add notes (Enter)'),'Add notes');assert.equal(withoutShortcutHint('Select a chord'),'Select a chord');
});

test('grabbing the overview rectangle keeps the exact range until the pointer moves',()=>{
 const instrument=2200,view=pianoViewport(550,550,instrument),pointer=view.left+.05,grab=overviewGrab(pointer,view);
 assert.ok(Math.abs(overviewScroll(pointer,grab,view.size,instrument)-550)<1e-8);
 assert.ok(Math.abs(overviewScroll(pointer+.1,grab,view.size,instrument)-770)<1e-8);
 assert.equal(overviewScroll(-2,grab,view.size,instrument),0);assert.equal(overviewScroll(2,grab,view.size,instrument),1650);
 const outside=.9;assert.equal(overviewGrab(outside,view),view.size/2);
});

test('signature edit targets follow the engraver and stay out of print and A4 geometry',()=>{
 const song=emptySong(),phrase=song.phrases[0];
 for(const key of ['C','Db','Bbm','F#'])for(const time of [[4,4],[6,8],[3,4]]){
  song.key=key;song.time=time;const before=geometry(phrase,song),normal=phraseSVG(phrase,song),editable=phraseSVG(phrase,song,null,null,{editSignatures:true});
  assert.doesNotMatch(normal,/data-edit-signature/);assert.match(editable,/data-edit-signature="key" role="button" tabindex="0"/);assert.match(editable,/data-edit-signature="time" role="button" tabindex="0"/);assert.match(editable,/Edit key signature:/);assert.match(editable,/Edit time signature:/);assert.deepEqual(geometry(phrase,song),before);
 }
});
