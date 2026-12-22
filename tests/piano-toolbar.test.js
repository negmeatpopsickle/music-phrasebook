import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {placeSelectionSound,placeChordSuggestion,appendPresent,placePianoAdvancedTools,pianoToolbarLayout} from '../dist/workspace.js';
const source=name=>readFileSync(new URL('../dist/'+name,import.meta.url),'utf8');
test('successful autosaves leave no label; saving failures remain visible',()=>{
 const app=source('app.js'),index=source('index.html');
 assert.match(index,/<span id="save-state" role="status"><\/span>/);
 assert.match(app,/#save-state'\)\.textContent='';renderSongPicker\(\)/);
 assert.match(app,/#save-state'\)\.textContent='Not saved'/);
});
test('piano controls contain adjacent copy, paste, duplicate and a rightmost sound toggle',()=>{
 const workspace=source('workspace.js'),app=source('app.js');
 assert.match(workspace,/actions\.append\(q\('#multi-select'\),q\('#delete-note'\),q\('#selection-sound'\)\)/);
 assert.match(workspace,/q\('#copy-notes'\),q\('#paste-notes'\),q\('#duplicate-note'\)/);
 assert.doesNotMatch(app,/hear-piano|clear-piano/);
 assert.equal((app.match(/data-expanded data-chord-accidental=/g)||[]).length,2);
 const sound={},other={},parent={lastElementChild:other,classList:{contains:()=>true},append(el){assert.equal(el,sound);this.lastElementChild=el;}};
 const doc={querySelector:s=>s==='#selection-sound'?sound:parent};
 placeSelectionSound(doc);assert.equal(parent.lastElementChild,sound);placeSelectionSound(doc);
});
test('desktop duration controls keep equal-width side columns and phones use a single Compact row',()=>{
 const css=source('workspace.css');
 assert.match(css,/body\[data-controls\][^\n]*\.piano-entry-toolbar\{grid-template-columns:minmax\(0,1fr\) max-content minmax\(0,1fr\)/);
 assert.match(css,/body\[data-controls\][^\n]*\.piano-toolbar-middle\{justify-self:center\}/);
 assert.match(css,/body\[data-controls=compact\][^\n]*\.piano-entry-toolbar\[data-piano-layout=stacked\]\{display:flex;flex-wrap:nowrap/);
});

test('mode switching reserves header and stave slots while piano extras adapt to the viewport',()=>{
 const css=source('workspace.css'),workspace=source('workspace.js');
 assert.match(css,/\[data-reserve-expanded\]\{visibility:hidden;pointer-events:none\}/);
 assert.match(css,/\.song-line \.view-switch\{display:flex;visibility:visible;pointer-events:auto\}/);
 assert.match(css,/\[data-chord-accidental\]\{display:inline-flex!important;visibility:hidden;pointer-events:none\}/);
 assert.match(css,/\.stave-expanded-tools\{--stave-slot:44px;display:grid;grid-template-columns:repeat\(4,var\(--stave-slot\)\);grid-template-rows:44px/);
 assert.match(css,/\.piano-expanded-tools\{display:none;position:fixed/);
 assert.match(css,/\.piano-expanded-tools\.is-open\{display:flex;flex-direction:column/);
 assert.match(css,/\[data-piano-layout=inline\] \.piano-inline-advanced>button\{display:inline-flex!important;visibility:hidden;pointer-events:none\}/);
 assert.match(workspace,/toolbar\.replaceChildren\(left,noteRow,advanced,parked\)/);
 assert.doesNotMatch(workspace,/q\('#piano-resize'\)\.before\(advanced\)/);
 assert.match(workspace,/appendPresent\(chordTools,\.\.\.field\.querySelectorAll\('\[data-chord-accidental\]'\)\)/);
 assert.match(workspace,/appendPresent\(inversions,tools\.querySelector\('#invert-chord-down'\),tools\.querySelector\('#invert-chord-up'\)\)/);
 assert.match(workspace,/middle\.append\(q\('#insert-piano'\),q\('\.piano-duration'\),q\('#insert-rest'\)\)/);
 assert.match(workspace,/rhythm\.append\(\.\.\.middle\.querySelectorAll/);
 assert.match(workspace,/for\(const group of \[chordTools,rhythm,edits\]\).*?group\.setAttribute\('data-reserve-expanded',''\)/);
});

test('phones use one compact row or two expanded rows with a usable resize handle',()=>{
 const css=source('workspace.css'),app=source('app.js'),js=source('workspace.js');
 assert.match(css,/body\[data-controls=expanded\][^\n]*\.piano-entry-toolbar\[data-piano-layout=stacked\]\{display:grid;grid-template-columns:minmax\(0,1fr\);grid-template-rows:auto auto/);
 assert.match(css,/body\[data-controls=expanded\][^\n]*\.piano-note-row\{display:flex;grid-column:1;grid-row:2;[^}]*overflow-x:auto/);
 assert.match(js,/noteRow\.append\(middle,actions\)/);
 assert.match(app,/\$\('\.piano-note-row'\)\.scrollLeft=noteRowScroll/);
 assert.match(css,/\.chord-suggestion:empty\{visibility:hidden\}/);
 assert.match(css,/\.piano-resize\{flex:0 0 24px;min-height:24px;touch-action:none\}/);
 assert.match(app,/maxShare:narrow\?\.75:\.6/);
 assert.match(app,/if\(explorerSession\)cancelExplorer\(false\)/);
 assert.match(js,/advanced\.setAttribute\('data-reserve-expanded',''\)/);
});

test('possible chord names retain a fixed slot after the chord controls and Add/Done sits with note lengths',()=>{
 const css=source('workspace.css'),workspace=source('workspace.js'),app=source('app.js');
 assert.match(workspace,/placeChordSuggestion\(field,tools\)/);
 assert.match(workspace,/middle\.append\(q\('#insert-piano'\),q\('\.piano-duration'\),q\('#insert-rest'\)\)/);
 assert.doesNotMatch(workspace,/hints\.append\(q\('#chord-suggestion'\)/);
 assert.match(css,/\.chord-toolbar-tools \.chord-suggestion\{display:block;flex:0 0 84px;width:84px;min-width:84px;height:36px/);
 assert.match(css,/\.chord-suggestion:empty\{visibility:hidden\}/);
 assert.match(css,/\[data-piano-layout=stacked\] \.piano-toolbar-middle>\.add-piano\{width:36px;min-width:36px/);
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
 assert.match(css,/\.piano-toolbar-middle>\.expanded-duration-tools\{position:absolute;left:calc\(100% \+ 6px\)/);
 assert.match(workspace,/left\.insertBefore\(chord,q\('\.chord-toolbar-tools'\)\)/);
 assert.match(workspace,/actions\.prepend\(edits\)/);
 assert.match(css,/#piano-tools-toggle\{visibility:hidden;pointer-events:none\}/);
 assert.match(workspace,/tools\.querySelector\('#invert-chord-down'\),tools\.querySelector\('#invert-chord-up'\)/);
});

test('Chord is shared beside the fixed suggestion slot and compact excludes advanced menus',()=>{
 const workspace=source('workspace.js'),app=source('app.js'),css=source('workspace.css');
 assert.match(workspace,/appendPresent\(left,builder,inversions,field,tools,notes\)/);
 assert.match(app,/class="builder-trigger" aria-label="Chord">Chord<\/summary>/);
 assert.match(app,/const voicing=simple\?'':/);
 assert.doesNotMatch(app,/compact-inversions-row/);
 assert.match(app,/!simple\?`<div class="explorer-colours"/);
 assert.match(css,/\.piano-toolbar-left>\.chord-name-field\{flex:0 0 64px;width:64px/);
 assert.match(css,/\[data-piano-layout=stacked\] \.piano-toolbar-left>\.chord-name-field\{flex:0 0 64px;width:64px/);
});

test('three groups keep their common control order and move existing advanced nodes by width only',()=>{
 // Lightweight DOM double, including real move semantics and a recursive query.
 function node(selector,children=[]){
  const n={selector,children:[],dataset:{},attrs:{},classList:{remove(){}},
   setAttribute(k,v){this.attrs[k]=v;},
   append(...items){for(const item of items){if(item.parent)item.parent.children.splice(item.parent.children.indexOf(item),1);this.children.push(item);item.parent=this;}},
   prepend(item){this.append(item);this.children.unshift(this.children.pop());},
   insertBefore(item,reference){this.append(item);this.children.pop();this.children.splice(this.children.indexOf(reference),0,item);},
   querySelector(s){for(const child of this.children){if(child.selector===s)return child;const found=child.querySelector(s);if(found)return found;}return null;}
  };n.append(...children);return n;
 }
 const chord=node('.expanded-chord-tools'),rhythm=node('.expanded-duration-tools'),edits=node('.expanded-edit-tools'),
  inversions=node('.piano-inversion-tools'),left=node('.piano-toolbar-left',[node('Chord'),inversions,node('Name'),node('.chord-toolbar-tools'),node('Notes')]),
  middle=node('.piano-toolbar-middle',[node('Add'),node('Lengths'),node('Rest')]),
  right=node('.piano-toolbar-actions',[node('#piano-tools-toggle'),node('Trash'),node('Sound')]),
  panel=node('.piano-expanded-tools',[chord,rhythm,edits]),noteRow=node('.piano-note-row',[middle,right]),toolbar=node('toolbar',[left,noteRow,panel]);
 const selectors=n=>n.children.map(c=>c.selector);
 placePianoAdvancedTools(toolbar,'inline');
 assert.deepEqual(selectors(left),['Chord','.piano-inversion-tools','Name','.expanded-chord-tools','.chord-toolbar-tools','Notes']);
 assert.deepEqual(selectors(middle),['Add','Lengths','Rest','.expanded-duration-tools']);
 assert.deepEqual(selectors(right),['.expanded-edit-tools','#piano-tools-toggle','Trash','Sound']);
 assert.deepEqual(selectors(panel),[]);
 placePianoAdvancedTools(toolbar,'overlay');
 assert.deepEqual(selectors(left),['Chord','.piano-inversion-tools','Name','.chord-toolbar-tools','Notes']);
 assert.deepEqual(selectors(middle),['Add','Lengths','Rest']);
 assert.deepEqual(selectors(right),['#piano-tools-toggle','Trash','Sound']);
 assert.deepEqual(selectors(panel),['.expanded-chord-tools','.expanded-duration-tools','.expanded-edit-tools']);
 placePianoAdvancedTools(toolbar,'overlay');
 assert.deepEqual(selectors(panel),['.expanded-chord-tools','.expanded-duration-tools','.expanded-edit-tools']);
 placePianoAdvancedTools(toolbar,'stacked');
 assert.deepEqual(selectors(left),['Chord','.piano-inversion-tools','Name','.expanded-chord-tools','.chord-toolbar-tools','Notes','.expanded-edit-tools']);
 assert.deepEqual(selectors(middle),['Add','Lengths','Rest','.expanded-duration-tools']);
 assert.deepEqual(selectors(right),['#piano-tools-toggle','Trash','Sound']);
 assert.equal(toolbar.dataset.pianoLayout,'stacked');
 assert.deepEqual(selectors(panel),[]);
 placePianoAdvancedTools(toolbar,'inline');
 assert.equal(toolbar.querySelector('.expanded-chord-tools'),chord);
 assert.equal(toolbar.querySelector('.piano-inversion-tools'),inversions);
 assert.equal(toolbar.querySelector('.expanded-duration-tools'),rhythm);
 assert.equal(toolbar.querySelector('.expanded-edit-tools'),edits);
 assert.equal(toolbar.dataset.pianoLayout,'inline');
 assert.deepEqual(selectors(left),['Chord','.piano-inversion-tools','Name','.expanded-chord-tools','.chord-toolbar-tools','Notes']);
 assert.deepEqual(selectors(right),['.expanded-edit-tools','#piano-tools-toggle','Trash','Sound']);
});

test('expanded multi-select toggles additive score selection without a height-changing hint',()=>{
 const app=source('app.js'),workspace=source('workspace.js'),css=source('workspace.css');
 assert.match(app,/iconButton\('multi-select','multi','Multi-select:/);
 assert.match(app,/aria-pressed="\$\{Boolean\(selected\.multiSelect\)\}"/);
 assert.match(app,/case'multi-select':selected\.multiSelect=!selected\.multiSelect/);
 assert.match(workspace,/actions\.append\(q\('#multi-select'\),q\('#delete-note'\),q\('#selection-sound'\)\)/);
 assert.match(css,/#multi-select\[aria-pressed=true\]\{background:var\(--green\)/);
 assert.match(app,/add=selected\.multiSelect\|\|e\.ctrlKey\|\|e\.metaKey\|\|e\.shiftKey,range=e\.shiftKey/);
 assert.match(app,/else if\(add\)\{ids=ids\.includes\(canonical\)\?ids\.filter/);
 assert.match(app,/if\(a\.ids\.length\)setSelection\(a\.ids\)/);
 assert.match(app,/if\(!status\.ok\)\{toast\(status\.message\);return;\}/);
 assert.doesNotMatch(app,/finish-selecting|Selecting several|tripletAssist/);
});

test('the chord-name field uses Name only as a placeholder, retaining its accessible label and actual chord value',()=>{
 const app=source('app.js');
 assert.match(app,/<input id="chord-name" aria-label="Chord name" placeholder="Name" maxlength="100" value="\$\{esc\(context.name\)\}"/);
});

test('the phone, tablet and desktop breakpoints select the appropriate tool placement',()=>{
 for(const width of [320,360,393,430,700])assert.equal(pianoToolbarLayout(width),'stacked');
 for(const width of [701,768,1024,1249])assert.equal(pianoToolbarLayout(width),'overlay');
 for(const width of [1250,1366,1920])assert.equal(pianoToolbarLayout(width),'inline');
 const css=source('workspace.css');
 assert.match(css,/\[data-piano-layout=stacked\] \.piano-inline-advanced\{display:none!important\}/);
 assert.match(css,/\[data-piano-layout=stacked\] #piano-tools-toggle,[\s\S]*?\[data-piano-layout=stacked\] \.piano-expanded-tools\{display:none!important\}/);
 assert.match(css,/\[data-piano-layout=stacked\] \.piano-toolbar-left>\.chord-toolbar-tools\{display:none!important\}/);
});

test('expanded phones keep a non-scrolling chord grid with the clipboard controls at the right and a flexible suggestion slot',()=>{
 const css=source('workspace.css'),workspace=source('workspace.js'),app=source('app.js');
 assert.match(workspace,/if\(layout==='stacked'\)left\.append\(edits\);\s*else actions\.prepend\(edits\)/);
 assert.match(css,/\[data-piano-layout=stacked\] \.piano-toolbar-left>\.expanded-edit-tools\{grid-column:6;grid-row:1;justify-self:end/);
 assert.match(css,/--piano-phone-icon-width:clamp\(22px,6\.6vw,32px\);--piano-phone-icon-padding:1px;display:grid;grid-template-columns:48px max-content 64px max-content minmax\(0,1fr\) max-content/);
 assert.match(css,/\[data-piano-layout=stacked\] \.piano-toolbar-left\{[^}]*overflow:visible/);
 assert.match(css,/\.piano-toolbar-scroll:has\(\[data-piano-layout=stacked\]\)\{overflow:visible/);
 assert.match(css,/\[data-piano-layout=stacked\] \.chord-toolbar-tools \.chord-suggestion\{flex:1 1 0;width:100%;min-width:0/);
 assert.doesNotMatch(app,/chordRowScroll/);
});

test('the non-scrolling upper-row sizing budget leaves room for a suggestion at common phone widths',()=>{
 // 48px Chord, 64px Name, two inversion icons, two accidental icons and three clipboard
 // icons, five 2px grid gaps, and four 1px gaps inside the icon groups.
 for(const viewport of [320,360,375,393,430,700]){
  const available=viewport-28,iconWidth=Math.max(22,Math.min(32,viewport*.066));
  assert.ok(available-48-64-7*iconWidth-14>0,`upper row has no room for its suggestion at ${viewport}px`);
 }
});

test('both chord inversion arrows are shared and sit between Chord and Name at all widths',()=>{
 const app=source('app.js'),css=source('workspace.css'),workspace=source('workspace.js');
 for(const direction of ['down','up']){
  assert.ok(app.includes("iconButton('invert-chord-"+direction+"','"+direction+"','Invert chord "+direction+"',canInvert?'':'disabled')"));
 }
 assert.match(app,/canInvert=canInvertSelection\(items,selected\.pitch\)/);
 assert.match(app,/case'invert-chord-down':invertSelectedChord\(-1\);break;case'invert-chord-up':invertSelectedChord\(1\)/);
 assert.match(workspace,/appendPresent\(left,builder,inversions,field,tools,notes\)/);
 assert.match(workspace,/middle\.append\(q\('#insert-piano'\),q\('\.piano-duration'\),q\('#insert-rest'\)\)/);
 assert.match(css,/\.piano-toolbar-left>\.piano-inversion-tools\{grid-column:2;grid-row:1\}/);
 assert.match(css,/\.piano-toolbar-left>\.chord-name-field\{grid-column:3;grid-row:1\}/);
 assert.doesNotMatch(workspace,/\[chordTools,inversions,rhythm,edits\]/);
});

test('mobile Compact omits the suggestion container and fits the shared controls at common phone widths',()=>{
 const css=source('workspace.css');
 assert.match(css,/body\[data-controls=compact\][^\n]*\[data-piano-layout=stacked\] \.piano-toolbar-left>\.chord-toolbar-tools\{display:none!important\}/);
 assert.match(css,/--piano-phone-icon-width:clamp\(22px,6vw,32px\)/);
 // Two arrows, three note lengths, rest, trash and sound; 64px name.
 for(const viewport of [360,375,393,412,430,700]){
  const available=viewport-28,icon=Math.max(22,Math.min(32,viewport*.06)),fixed=viewport<=375?44+64+34:48+64+36;
  assert.ok(fixed+8*icon+14<=available,`shared controls exceed available space at ${viewport}px`);
 }
});

test('expanded note row includes multi-select with the existing narrow-phone scroll fallback',()=>{
 const css=source('workspace.css');
 assert.match(css,/\.piano-note-row\{[^}]*--piano-phone-icon-width:clamp\(20px,6\.1vw,32px\)/);
 assert.match(css,/\.piano-note-row\{[^}]*overflow-x:auto/);
 // Three shared lengths, rest, six notation tools, multi-select, trash and sound.
 // 36px Add, 16px of gaps; the last controls can scroll on narrow phones.
 for(const viewport of [393,412,430,700]){
  const available=viewport-28,icon=Math.max(20,Math.min(32,viewport*.061));
  assert.ok(36+13*icon+16<=available,`expanded lower row would overflow at ${viewport}px`);
 }
 for(const viewport of [320,360,375]){
  const available=viewport-28,icon=Math.max(20,Math.min(32,viewport*.061));
  assert.ok(36+11*icon+15<=available,`multi-select should be reachable at ${viewport}px`);
 }
});
