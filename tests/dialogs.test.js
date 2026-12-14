import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mountOutsideDismiss} from '../dist/dialogs.js';
test('all dialog backdrops dismiss on outside mouse or touch clicks, including anchored windows',()=>{
 for(const [x,y] of [[5,150],[450,150],[150,5],[150,450]]){
  const handlers={},dialog={getBoundingClientRect:()=>({left:100,right:400,top:100,bottom:400}),addEventListener:(type,fn)=>handlers[type]=fn,close:()=>dialog.closed=true};mountOutsideDismiss(dialog);
  handlers.pointerdown({target:dialog,clientX:x,clientY:y});handlers.click({target:dialog,clientX:x,clientY:y});assert.equal(dialog.closed,true);
 }
});
test('window padding, contents, and text selections dragged outside keep the window open',()=>{
 const handlers={},dialog={getBoundingClientRect:()=>({left:100,right:400,top:100,bottom:400}),addEventListener:(type,fn)=>handlers[type]=fn,close:()=>dialog.closed=true};mountOutsideDismiss(dialog);
 for(const target of [dialog,{}]){handlers.pointerdown({target,clientX:150,clientY:150});handlers.click({target:dialog,clientX:5,clientY:5});assert.equal(dialog.closed,undefined);}
 handlers.pointerdown({target:dialog,clientX:150,clientY:150});handlers.click({target:dialog,clientX:150,clientY:150});assert.equal(dialog.closed,undefined);
});
