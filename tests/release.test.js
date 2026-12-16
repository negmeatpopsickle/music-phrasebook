import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {prepareRelease,prepareStartupMarkup,prepareSongActionsMarkup} from '../scripts/prepare-release.mjs';
import {revealWorkspaceWhenReady} from '../dist/workspace.js';

test('release fingerprints are stable across builds and change with deployed content without a version bump',()=>{
 const root=mkdtempSync(join(tmpdir(),'phrasebook-release-'));
 try{
  mkdirSync(join(root,'dist'));writeFileSync(join(root,'package.json'),JSON.stringify({version:'1.0.0'}));
  writeFileSync(join(root,'LICENSE.txt'),'Example licence version 1');
  writeFileSync(join(root,'dist/index.html'),'<html><head><title>Test</title></head><body><div class="tempo-compact"><input id="compact-tempo" type="range"></div><script type="module" src="app.js"></script></body></html>');
  writeFileSync(join(root,'dist/app.js'),'const song=1;');
  const first=prepareRelease(root);assert.deepEqual(prepareRelease(root),first);
  assert.equal(readFileSync(join(root,'dist/licence.txt'),'utf8'),'Example licence version 1');
  assert.equal((readFileSync(join(root,'dist/index.html'),'utf8').match(/name="app-release"/g)||[]).length,1);
  assert.deepEqual(JSON.parse(readFileSync(join(root,'dist/release.json'),'utf8')),first);
  const deployed=readFileSync(join(root,'dist/index.html'),'utf8');
  assert.ok(deployed.includes(first.version));
  assert.doesNotMatch(deployed,/tempo-compact|compact-tempo/);
  assert.match(deployed,/<body data-app-startup>/);
  assert.equal((deployed.match(/id="app-startup-status"/g)||[]).length,1);
  writeFileSync(join(root,'dist/app.js'),'const song=2;');const second=prepareRelease(root);
  assert.notEqual(second.version,first.version);assert.equal(second.label,first.label);assert.deepEqual(prepareRelease(root),second);
  writeFileSync(join(root,'dist/style.css'),'body{color:green}');const third=prepareRelease(root);assert.notEqual(third.version,second.version);
  writeFileSync(join(root,'LICENSE.txt'),'Example licence version 2');const fourth=prepareRelease(root);
  assert.notEqual(fourth.version,third.version);assert.equal(readFileSync(join(root,'dist/licence.txt'),'utf8'),'Example licence version 2');assert.deepEqual(prepareRelease(root),fourth);
 }finally{rmSync(root,{recursive:true,force:true});}
});


test('startup markup prevents the first paint of legacy controls without collapsing their layout',()=>{
 const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 assert.equal(prepareStartupMarkup(html),html);
 assert.match(html,/<head>[\s\S]*<style id="app-startup-style">[\s\S]*?body\[data-app-startup\]>:not\(#app-startup-status\)\{visibility:hidden!important;opacity:0!important;pointer-events:none!important\}/);
 assert.match(html,/<body data-app-startup><div id="app-startup-status" role="status"/);
 assert.match(html,/<a href="">Refresh page<\/a>/);
 assert.match(html,/<noscript>Enable JavaScript and refresh/);
 assert.doesNotMatch(html,/tempo-compact|compact-tempo/);
 const app=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
 assert.match(app,/organiseWorkspace\(document,icon\)[\s\S]*renderEditor\(\)[\s\S]*revealWorkspaceWhenReady\(document\);\s*$/);
});

test('the startup cover stays until the scheduled first layout frame, then is removed once',()=>{
 let pending=true,removed=0,frame;
 const document={body:{hasAttribute:name=>name==='data-app-startup'&&pending,removeAttribute:name=>{assert.equal(name,'data-app-startup');pending=false;}},querySelector:selector=>{assert.equal(selector,'#app-startup-status');return {remove(){removed++;}};}};
 revealWorkspaceWhenReady(document,fn=>{frame=fn;});
 assert.equal(pending,true);assert.equal(removed,0);
 frame();assert.equal(pending,false);assert.equal(removed,1);
 revealWorkspaceWhenReady(document,()=>{assert.fail('an already ready workspace must not queue another frame');});
});

test('the published transport swaps Loop and Return without modifying their markup or Play',()=>{
 const original='<button id="return-start" data-icon="restart"></button><button id="loop-btn" aria-pressed="false"></button><button id="play-all">Play</button>';
 const expected='<button id="loop-btn" aria-pressed="false"></button><button id="return-start" data-icon="restart"></button><button id="play-all">Play</button>';
 assert.equal(prepareStartupMarkup(original),expected);
 assert.equal(prepareStartupMarkup(expected),expected);
});

test('the published song actions are relabelled and relocated exactly once on repeated builds',()=>{
 const original='<button id="open-btn">Open a saved song</button><button id="save-btn">Save a copy</button><button id="pdf-btn" data-expanded>Export PDF</button><button id="new-btn"></button><span id="save-state"></span><button id="layout-tidy">Tidy phrases</button>';
 const prepared=prepareSongActionsMarkup(original);
 assert.doesNotMatch(prepared,/<button id="(?:open-btn|save-btn)">/);
 assert.match(prepared,/<button id="new-btn"><\/button><button id="delete-song-btn"[^>]*disabled><\/button><button id="open-btn"[^>]*data-icon="upload"[^>]*><\/button><button id="save-btn"[^>]*data-icon="download"[^>]*><\/button><span id="save-state"/);
 assert.match(prepared,/<button id="layout-tidy">Tidy phrases<\/button><button id="pdf-btn"[^>]*>PDF<\/button>/);
 assert.equal((prepared.match(/id="pdf-btn"/g)||[]).length,1);
 assert.equal((prepared.match(/id="delete-song-btn"/g)||[]).length,1);
 assert.equal(prepareSongActionsMarkup(prepared),prepared);
});
