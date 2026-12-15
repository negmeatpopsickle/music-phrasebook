import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {placeSelectionSound,placeChordSuggestion} from '../dist/workspace.js';
const source=name=>readFileSync(new URL('../dist/'+name,import.meta.url),'utf8');
test('successful autosaves leave no label; saving failures remain visible',()=>{
 const app=source('app.js'),index=source('index.html');
 assert.match(index,/<span id="save-state" role="status"><\/span>/);
 assert.match(app,/#save-state'\)\.textContent='';renderSongPicker\(\)/);
 assert.match(app,/#save-state'\)\.textContent='Not saved'/);
});
test('piano controls contain adjacent copy, paste, duplicate and a rightmost sound toggle',()=>{
 const workspace=source('workspace.js'),app=source('app.js');
 assert.match(workspace,/actions\.append\(q\('#delete-note'\),q\('#selection-sound'\)\)/);
 assert.match(workspace,/q\('#copy-notes'\),q\('#paste-notes'\),q\('#duplicate-note'\)/);
 assert.doesNotMatch(app,/hear-piano|clear-piano/);
 assert.equal((app.match(/data-expanded data-chord-accidental=/g)||[]).length,2);
 const sound={},other={},parent={lastElementChild:other,classList:{contains:()=>true},append(el){assert.equal(el,sound);this.lastElementChild=el;}};
 const doc={querySelector:s=>s==='#selection-sound'?sound:parent};
 placeSelectionSound(doc);assert.equal(parent.lastElementChild,sound);placeSelectionSound(doc);
});
test('compact duration controls have equal-width side columns and remain centered on phones',()=>{
 const css=source('workspace.css');
 assert.match(css,/body\[data-controls\][^\n]*\.piano-entry-toolbar\{grid-template-columns:minmax\(0,1fr\) max-content minmax\(0,1fr\)/);
 assert.match(css,/body\[data-controls\][^\n]*\.piano-toolbar-middle\{justify-self:center\}/);
 assert.match(css,/body\[data-controls\][^\n]*\.piano-toolbar-middle\{grid-column:2;grid-row:2\}/);
});

test('mode switching reserves header and stave slots, with piano extras in a separate score-side strip',()=>{
 const css=source('workspace.css'),workspace=source('workspace.js');
 assert.match(css,/\[data-reserve-expanded\]\{visibility:hidden;pointer-events:none\}/);
 assert.match(css,/\.song-line \.view-switch\{display:flex!important;visibility:hidden;pointer-events:none\}/);
 assert.match(css,/\[data-chord-accidental\]\{display:inline-flex!important;visibility:hidden;pointer-events:none\}/);
 assert.match(css,/\.stave-expanded-tools\{--stave-slot:44px;display:grid;grid-template-columns:repeat\(4,var\(--stave-slot\)\);grid-template-rows:44px/);
 assert.match(css,/\.piano-expanded-tools\{[^}]*height:44px/);
 assert.match(workspace,/toolbar\.replaceChildren\(left,middle,actions,parked\)/);
 assert.match(workspace,/q\('#piano-resize'\)\.before\(advanced\)/);
 assert.match(workspace,/chordTools\.append\(\.\.\.field\.querySelectorAll\('\[data-chord-accidental\]'\),tools\.querySelector\('\.chord-builder'\)\)/);
 assert.match(workspace,/middle\.append\(q\('\.piano-duration'\),q\('#insert-rest'\)\)/);
 assert.match(workspace,/rhythm\.append\(\.\.\.middle\.querySelectorAll/);
 assert.equal((workspace.match(/setAttribute\('data-reserve-expanded',''\)/g)||[]).length,1);
});

test('mobile has a shared single-row piano toolbar, no empty suggestion height and a usable resize handle',()=>{
 const css=source('workspace.css'),app=source('app.js'),js=source('workspace.js');
 assert.match(css,/grid-template-columns:minmax\(0,1fr\) max-content max-content/);
 assert.match(css,/\.chord-suggestion:empty\{visibility:hidden\}/);
 assert.match(css,/\.piano-resize\{flex:0 0 24px;min-height:24px;touch-action:none\}/);
 assert.match(app,/maxShare:narrow\?\.75:\.6/);
 assert.match(app,/if\(controlsMode==='compact'&&explorerSession\)cancelExplorer\(false\)/);
 assert.match(js,/advanced\.setAttribute\('data-expanded',''\)/);
});

test('possible chord names are placed in a non-collapsing slot to the right of Add/Done',()=>{
 const css=source('workspace.css'),workspace=source('workspace.js'),app=source('app.js');
 assert.match(workspace,/tools\.append\(q\('#insert-piano'\)\);placeChordSuggestion\(field,tools\)/);
 assert.doesNotMatch(workspace,/hints\.append\(q\('#chord-suggestion'\)/);
 assert.match(css,/\.chord-toolbar-tools \.chord-suggestion\{display:block;flex:0 0 84px;width:84px;min-width:84px;height:36px/);
 assert.match(css,/\.chord-suggestion:empty\{visibility:hidden\}/);
 assert.match(css,/\.chord-toolbar-tools \.add-piano\{width:44px;min-width:44px\}/);
 assert.match(app,/aria-label="Possible name: [^"]+/);
});
test('playback and selection share the same piano and overview highlight class',()=>{
 const app=source('app.js'),css=source('workspace.css');
 assert.match(app,/highlightedPianoKeys\(chosen,soundingPianoKeys,isPlaying\)/);
 assert.equal((app.match(/key\.classList\.toggle\('chosen',selectedKeys\.has\(n\)\)/g)||[]).length,2);
 assert.doesNotMatch(css,/\.overview-key\.sounding|\.piano-(?:white|black)\.sounding/);
});


test('chord suggestion moves from the detached field, and a missing node never becomes null text',()=>{
 const suggestion={id:'chord-suggestion',textContent:''},add={id:'insert-piano'},children=[add];
 const field={isConnected:false,querySelector:selector=>selector==='#chord-suggestion'?suggestion:null};
 const tools={append:node=>children.push(node)};
 placeChordSuggestion(field,tools);
 assert.deepEqual(children,[add,suggestion]);
 assert.equal(suggestion.textContent,'');
 placeChordSuggestion({querySelector:()=>null},tools);
 assert.deepEqual(children,[add,suggestion]);
});
