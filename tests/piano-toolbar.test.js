import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {placeSelectionSound,placeChordSuggestion,appendPresent} from '../dist/workspace.js';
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

test('mode switching reserves header and stave slots, with piano extras in the same row or an overlay',()=>{
 const css=source('workspace.css'),workspace=source('workspace.js');
 assert.match(css,/\[data-reserve-expanded\]\{visibility:hidden;pointer-events:none\}/);
 assert.match(css,/\.song-line \.view-switch\{display:flex!important;visibility:hidden;pointer-events:none\}/);
 assert.match(css,/\[data-chord-accidental\]\{display:inline-flex!important;visibility:hidden;pointer-events:none\}/);
 assert.match(css,/\.stave-expanded-tools\{--stave-slot:44px;display:grid;grid-template-columns:repeat\(4,var\(--stave-slot\)\);grid-template-rows:44px/);
 assert.match(css,/\.piano-expanded-tools\{display:none;position:fixed/);
 assert.match(css,/\.piano-expanded-tools\.is-open\{display:contents;position:static/);
 assert.match(workspace,/toolbar\.replaceChildren\(left,middle,advanced,actions,parked\)/);
 assert.doesNotMatch(workspace,/q\('#piano-resize'\)\.before\(advanced\)/);
 assert.match(workspace,/appendPresent\(chordTools,\.\.\.field\.querySelectorAll\('\[data-chord-accidental\]'\),tools\.querySelector\('#invert-chord-down'\),tools\.querySelector\('#invert-chord-up'\)\)/);
 assert.match(workspace,/middle\.append\(q\('\.piano-duration'\),q\('#insert-rest'\)\)/);
 assert.match(workspace,/rhythm\.append\(\.\.\.middle\.querySelectorAll/);
 assert.equal((workspace.match(/setAttribute\('data-reserve-expanded',''\)/g)||[]).length,2);
});

test('mobile has a shared single-row piano toolbar, no empty suggestion height and a usable resize handle',()=>{
 const css=source('workspace.css'),app=source('app.js'),js=source('workspace.js');
 assert.match(css,/grid-template-columns:minmax\(0,1fr\) max-content max-content/);
 assert.match(css,/\.chord-suggestion:empty\{visibility:hidden\}/);
 assert.match(css,/\.piano-resize\{flex:0 0 24px;min-height:24px;touch-action:none\}/);
 assert.match(app,/maxShare:narrow\?\.75:\.6/);
 assert.match(app,/if\(explorerSession\)cancelExplorer\(false\)/);
 assert.match(js,/advanced\.setAttribute\('data-reserve-expanded',''\)/);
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

test('missing optional controls never get appended as null text',()=>{
 const children=[],parent={append(...nodes){children.push(...nodes)}},a={id:'invert-chord-down'},b={id:'invert-chord-up'};
 appendPresent(parent,a,null,undefined,b);
 assert.deepEqual(children,[a,b]);
});
test('classic headings share a size and font and compact/expanded piano controls share their row',()=>{
 const css=source('workspace.css'),workspace=source('workspace.js');
 assert.match(css,/--heading-size:26px/);
 assert.match(css,/font-family:Georgia,"Times New Roman",serif;font-size:var\(--heading-size\);font-weight:400;line-height:1.2;letter-spacing:0/);
 assert.match(css,/\.piano-expanded-tools \.expanded-chord-tools\{grid-column:1;grid-row:1;justify-self:end/);
 assert.match(css,/\.piano-expanded-tools \.expanded-right-tools\{grid-column:3;grid-row:1;justify-self:start/);
 assert.match(css,/#piano-tools-toggle\{visibility:hidden;pointer-events:none\}/);
 assert.match(workspace,/tools\.querySelector\('#invert-chord-down'\),tools\.querySelector\('#invert-chord-up'\)/);
});

test('Chord is shared beside the fixed suggestion slot and compact excludes advanced menus',()=>{
 const workspace=source('workspace.js'),app=source('app.js'),css=source('workspace.css');
 assert.match(workspace,/appendPresent\(tools,builder\)/);
 assert.match(app,/class="builder-trigger" aria-label="Chord">Chord<\/summary>/);
 assert.match(app,/const voicing=simple\?'':/);
 assert.doesNotMatch(app,/compact-inversions-row/);
 assert.match(app,/!simple\?`<div class="explorer-colours"/);
 assert.match(css,/flex:0 1 98px;width:98px/);
});
