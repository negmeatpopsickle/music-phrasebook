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
