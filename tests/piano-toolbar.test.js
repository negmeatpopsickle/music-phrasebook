import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {placeSelectionSound} from '../dist/workspace.js';
const source=name=>readFileSync(new URL('../dist/'+name,import.meta.url),'utf8');
test('successful autosaves leave no label; saving failures remain visible',()=>{
 const app=source('app.js'),index=source('index.html');
 assert.match(index,/<span id="save-state" role="status"><\/span>/);
 assert.match(app,/#save-state'\)\.textContent='';renderSongPicker\(\)/);
 assert.match(app,/#save-state'\)\.textContent='Not saved'/);
});
test('piano controls contain adjacent copy, paste, duplicate and a rightmost sound toggle',()=>{
 const workspace=source('workspace.js'),app=source('app.js');
 assert.match(workspace,/actions\.append\(q\('#copy-notes'\),q\('#paste-notes'\),q\('#duplicate-note'\),q\('#delete-note'\),q\('#selection-sound'\)\)/);
 assert.doesNotMatch(app,/hear-piano|clear-piano/);
 assert.equal((app.match(/data-expanded data-chord-accidental=/g)||[]).length,2);
 const sound={},other={},parent={lastElementChild:other,classList:{contains:()=>true},append(el){assert.equal(el,sound);this.lastElementChild=el;}};
 const doc={querySelector:s=>s==='#selection-sound'?sound:parent};
 placeSelectionSound(doc);assert.equal(parent.lastElementChild,sound);placeSelectionSound(doc);
});
test('compact duration controls have equal-width side columns and remain centered on phones',()=>{
 const css=source('workspace.css');
 assert.match(css,/body\[data-controls=compact\][^\n]*\.piano-entry-toolbar\{grid-template-columns:minmax\(0,1fr\) max-content minmax\(0,1fr\)/);
 assert.match(css,/body\[data-controls=compact\][^\n]*\.piano-toolbar-middle\{justify-self:center\}/);
 assert.match(css,/body\[data-controls=compact\][^\n]*\.piano-toolbar-middle\{grid-column:2;grid-row:2\}/);
});
