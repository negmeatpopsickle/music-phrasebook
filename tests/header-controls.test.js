import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {icon} from '../dist/icons.js';
const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
test('the header keeps welcome beside the file menu and New Song then Delete Song beside the title',()=>{
 const header=html.match(/<header class="app-header">.*?<\/header>/s)[0];
 assert.match(header,/<details class="profile-welcome" data-user-switch="false">.*?Welcome!.*?<\/details><details class="file-menu"/s);
 assert.doesNotMatch(header,/id="(?:new-btn|add-user-quick|mobile-new|mobile-songs)"/);
 assert.match(header,/<div class="menu"><button id="notebook-tab">Manage saved songs/);
 assert.match(html,/<\/span><\/div><button id="new-btn".*?<\/button><button id="delete-song-btn"[^>]*data-icon="trash"[^>]*aria-label="Delete song"[^>]*disabled><\/button><button id="open-btn"[^>]*data-icon="upload"[^>]*><\/button><button id="save-btn"[^>]*data-icon="download"[^>]*><\/button><span id="save-state"/);
 assert.match(html,/<div class="view-switch"[^>]*role="group"/);
 const workspace=readFileSync(new URL('../dist/workspace.js',import.meta.url),'utf8');
 assert.match(workspace,/q\('\.view-switch'\)\.removeAttribute\('data-expanded'\)/);
});
test('printed bar repeats use a single end repeat sign, not the playback loop arrows',()=>{
 const repeat=icon('bar-repeat');
 assert.notEqual(repeat,icon('repeat'));
 assert.equal((repeat.match(/<circle /g)||[]).length,2);
 assert.match(icon('beats'),/stroke-dasharray/);
 assert.match(icon('spacing'),/<ellipse /);
 assert.match(icon('lyrics'),/M4 4\.5h16v12H10l-5 4v-4H4z/);
 assert.match(icon('lyrics'),/M11 7h3v2\.4[^"]*" fill="currentColor" stroke="none"/);
});

test('loop and return to start are icon-only controls, with Play still labelled',()=>{
 assert.match(html,/<button id="return-start"[^>]+class="icon-button transport-icon"[^>]+><\/button>/);
 assert.match(html,/<button id="loop-btn"[^>]+class="icon-button transport-icon"[^>]+aria-pressed="false"><\/button>/);
 assert.match(html,/<button id="play-all"[^>]*>.*?<span>Play<\/span><\/button>/s);
});
test('the user picker is a styled site dropdown, with a direct create user button and mobile initial',()=>{
 assert.match(html,/<span id="profile-initial"><\/span>/);
 assert.match(html,/<summary id="profile-picker"[^>]*>/);
 assert.doesNotMatch(html,/<select id="profile-picker"/);
 assert.match(html,/<button id="create-user-quick" type="button">Create a user<\/button>/);
 const app=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
 assert.doesNotMatch(app,/<optgroup label="Actions"/);
 assert.match(app,/data-pick-profile=/);
 assert.match(app,/#create-user-quick'\)\.onclick=\(\)=>\{openUsers/);
});

test('phrase add follows the last tab on every render, while delete stays beside undo and redo',()=>{
 const app=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
 const render=app.match(/function renderList\(\)\{[^\n]*\}/)[0];
 assert.match(render,/add=\$\('#add-phrase'\)/);
 assert.match(render,/list\.innerHTML=song\.phrases\.map[\s\S]*?\.join\(''\);list\.append\(add\);/);
 assert.equal((html.match(/id="add-phrase"/g)||[]).length,1);
 const buttons=html.match(/<div class="history">.*?<\/div>/s)[0];
 assert.match(buttons,/id="undo-btn"[\s\S]*id="redo-btn"[\s\S]*id="delete-phrase"/);
 const css=readFileSync(new URL('../dist/workspace.css',import.meta.url),'utf8');
 assert.match(css,/#phrase-list>#add-phrase\{flex:none/);
});
test('song picker renders songs only, leaving New song to its dedicated button',()=>{
 const app=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8'),picker=app.match(/function renderSongPicker\(\)\{.*?\n\}/s)[0];
 assert.doesNotMatch(picker,/:new|New song|optgroup/);
});

test('playback keeps tempo left of Loop, Return to start and Play, in that order',()=>{
 const line=html.match(/<div class="score-playback".*?\n/s)[0];
 assert.ok(line.indexOf('class="practice-play-tools"')<line.indexOf('class="transport main-transport"'));
 assert.deepEqual([...line.matchAll(/id="(return-start|loop-btn|play-all)"/g)].map(m=>m[1]),['loop-btn','return-start','play-all']);
 const workspace=readFileSync(new URL('../dist/workspace.js',import.meta.url),'utf8');
 assert.match(workspace,/line\.append\(q\('\.title-area'\),q\('\.view-switch'\),q\('\.score-playback'\)\)/);
 assert.doesNotMatch(workspace,/main-transport[^\n]*insertBefore/);
 const css=readFileSync(new URL('../dist/workspace.css',import.meta.url),'utf8');
 assert.match(css,/\.song-line \.main-transport\{margin-left:auto;flex:none\}/);
 assert.match(css,/body \.song-line \.score-playback\{grid-column:3;grid-row:1;justify-self:end\}/);
 assert.match(css,/body \.song-line \.score-playback\{grid-column:1\/-1;grid-row:2\}/);
 assert.doesNotMatch(css,/body\[data-controls=compact\] \.song-line[^\n]*grid-column:/);
});

test('common phrase actions stay immediately left of the stave menu, with expanded tools before them',()=>{
 const workspace=readFileSync(new URL('../dist/workspace.js',import.meta.url),'utf8');
 const css=readFileSync(new URL('../dist/workspace.css',import.meta.url),'utf8');
 assert.match(workspace,/toolbar\.append\(advanced,q\('\.history'\),quick\)/);
 assert.match(css,/\.stave-expanded-tools\{[^}]*order:1\}/);
 assert.match(css,/\.editor-toolbar \.history\{[^}]*order:2;margin:0\}/);
 assert.match(css,/\.stave-quick-tools\{order:3;flex:none;margin-left:0\}/);
});

test('Return to start is permanently filled green, while Loop fills only when active',()=>{
 const css=readFileSync(new URL('../dist/workspace.css',import.meta.url),'utf8');
 assert.match(css,/#return-start,body\[data-controls\] \.song-line \.score-playback \.main-transport #loop-btn\[aria-pressed=true\]\{background:var\(--green\);color:white\}/);
 assert.match(css,/#return-start:hover\{background:#244d43;color:white\}/);
});

test('practice navigation stays visible and mode switching no longer forces the editor',()=>{
 const app=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8'),css=readFileSync(new URL('../dist/workspace.css',import.meta.url),'utf8');
 const modeFunction=app.match(/function applyControlMode\(\)\{.*?\n\}/s)[0];
 assert.doesNotMatch(modeFunction,/setView\('create'\)/);
 assert.doesNotMatch(css,/body\[data-controls=compact\] \.song-line \.view-switch/);
});

test('lyrics and bar spacing have square, non-shrinking art at desktop and mobile sizes',()=>{
 const css=readFileSync(new URL('../dist/workspace.css',import.meta.url),'utf8');
 for(const name of ['lyrics','spacing'])assert.match(icon(name),/viewBox="0 0 24 24"/);
 assert.match(css,/#spacing-menu>summary\) svg,[\s\S]*?#layout-spacing-menu>summary svg\{width:26px;height:26px;aspect-ratio:1;flex:none/);
 assert.match(css,/#layout-spacing-menu>summary svg\{width:22px;height:22px\}/);
});

test('the title trash and saved-song trash share a confirmation and a recoverable deletion',()=>{
 const app=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
 assert.match(app,/#delete-song-btn'\)\.onclick=\(\)=>\{[^}]*requestSongDeletion\(songId\)/);
 assert.match(app,/if\(b\?\.dataset\.deleteSong\)\{requestSongDeletion\(b\.dataset\.deleteSong,true\)/);
 assert.match(app,/confirmAction\('Delete this song\?',[^\n]*Manage saved songs[^\n]*deleteSavedSong\(id,fromList\)/);
 assert.match(app,/if\(!save\(\)\|\|!db\.songs\[id\]\)return false;/);
 assert.match(app,/commitSongDeletion\(db,id,\(\)=>save\(\)\)/);
 assert.match(app,/if\(!committed\)\{songId=previousId;song=previousSong;renderSongPicker\(\);\}/);
 assert.match(app,/remove\.disabled=!db\.songs\[songId\]&&!hasContent\(song\)/);
});
test('song file actions sit after the title trash and in the saved-song manager; PDF stays in practice',()=>{
 const menu=html.match(/<details class="file-menu"[^>]*>[\s\S]*?<\/details>/)[0];
 assert.doesNotMatch(menu,/id="(?:open-btn|save-btn)"/);
 const manager=html.match(/<dialog id="songs-dialog">.*?<\/dialog>/s)[0];
 assert.match(manager,/<button id="manage-upload-btn"[^>]*data-icon="upload"[^>]*aria-label="Upload file"/);
 const app=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
 assert.match(app,/data-download-song=/);
 assert.match(app,/if\(b\?\.dataset\.downloadSong\)\{const entry=db\.songs\[b\.dataset\.downloadSong\];if\(entry\)downloadSong\(entry\.song\);return;/);
 assert.match(app,/#open-btn'\)\.onclick=\$\('#manage-upload-btn'\)\.onclick/);
 assert.notEqual(icon('upload'),icon('download'));
 assert.doesNotMatch(menu,/pdf-btn|Export PDF/);
 const practice=html.slice(html.indexOf('class="arrange-toolbar practice-toolbar"'),html.indexOf('id="papers"'));
 assert.match(practice,/<button id="pdf-btn" type="button" aria-label="Export to PDF" title="Export to PDF">PDF<\/button>/);
 assert.equal((html.match(/id="pdf-btn"/g)||[]).length,1);
 const css=readFileSync(new URL('../dist/workspace.css',import.meta.url),'utf8');
 assert.match(css,/\.title-area :is\(#new-btn,#delete-song-btn,#open-btn,#save-btn\)\{flex:none/);
 assert.match(css,/\.practice-edit-controls\{gap:clamp\(12px,2vw,32px\);flex:1;justify-content:space-evenly\}/);
});


test('the Instrument tuner link shares the menu button typography in both modes',()=>{
 const css=readFileSync(new URL('../dist/workspace.css',import.meta.url),'utf8');
 assert.match(html,/<a id="tuner-link" href="tuner.html">Instrument tuner<\/a>/);
 assert.match(css,/#file-menu \.menu>:is\(button,a\)\{font:14px\/1\.3 Georgia,"Times New Roman",serif\}/);
 assert.match(css,/body\[data-controls=compact\] #file-menu \.menu>:is\(button,a\)\{font-size:16px;min-height:44px\}/);
 assert.doesNotMatch(css,/#file-menu \.menu>a\{[^}]*font:/);
});


test('practice toolbar no longer offers bar excerpts and page guides are screen only',()=>{
 const css=readFileSync(new URL('../dist/workspace.css',import.meta.url),'utf8'),app=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
 assert.doesNotMatch(html,/layout-excerpts-menu|layout-excerpt-add/);
 assert.doesNotMatch(app,/renderExcerptPanel|#layout-excerpt/);
 assert.match(css,/#papers \.phrase-layer\{top:112px;height:918px;overflow:visible\}/);
 assert.match(css,/#papers \.paper::before\{top:112px\}/);
 assert.match(css,/#papers \.paper::after\{top:1030px\}/);
 assert.doesNotMatch(app,/data-layout-resize="\$\{edge\}"/);
 assert.match(app,/data-layout-resize="flow"/);
 assert.doesNotMatch(css,/\.layout-resize-(?:left|right|top|bottom)/);
 assert.match(app,/class="practice-overflow" \$\{piece.hiddenBelow\?'':'hidden'\}/);
 assert.match(app,/overflow.hidden=!piece.hiddenBelow/);
 assert.match(css,/@media print\{\s*\.practice-toolbar,\.layout-resize,\.practice-overflow/);
 assert.doesNotMatch(html,/id="layout-inspector"/);
 assert.match(html,/<button id="layout-add-text">Add text box<\/button><input id="layout-size" type="number"[^>]+><input id="layout-size-slider" type="range"/);
});

test('practice toolbar groups left actions, zoom and PDF; the phrase glyph is a five-line measure with a whole rest',()=>{
 const practice=html.slice(html.indexOf('class="arrange-toolbar practice-toolbar"'),html.indexOf('id="papers"'));
 const ids=[...practice.matchAll(/id="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(ids.filter(id=>!['layout-bar-spacing','layout-spacing-value','page-zoom-value'].includes(id)),['layout-add-phrase','layout-duplicate','layout-remove','layout-tidy','layout-reorder','layout-heading-menu','layout-spacing-menu','layout-add-text','layout-size','layout-size-slider','layout-undo','layout-redo','page-zoom','page-zoom-fit','page-zoom-width','pdf-btn']);
 assert.match(practice,/aria-label="Phrase boxes"/);assert.match(practice,/aria-label="Text boxes"/);assert.match(practice,/aria-label="Page elements and bar spacing"/);assert.match(practice,/aria-label="Page history"/);
 assert.doesNotMatch(html,/practice-first-page|practice-site-top/);
 const path=icon('add-phrase').match(/<path d="([^"]+)"/)[1];assert.equal((path.match(/M/g)||[]).length,5);assert.match(path,/^(?:M[\d.]+ [\d.]+h[\d.]+){5}$/);assert.match(icon('add-phrase'),/<rect x="9" y="8.5" width="6" height="3" fill="currentColor"/);
 const app=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8'),workspace=readFileSync(new URL('../dist/workspace.js',import.meta.url),'utf8');
 assert.match(workspace,/q\('\.practice-zoom-controls'\)\.append\(pdf\)/);
 assert.match(app,/if\(view==='arrange'\)\{const phrases=practicePlaybackSelection\(song,selectedPractice\);if\(phrases.length\)playPhrases\(phrases\);return;/);
 assert.match(app,/if\(view==='arrange'&&isPlaying\)stopPlayback\(\)/);
 assert.match(app,/selectPracticeItem\(play.dataset.practicePlay\)/);
 assert.match(app,/pageFitMode='width';fitPage\(\)/);
 assert.match(app,/textSizeSlider.oninput=updatePracticeTextSize/);
});

test('Edit and Practice have permanent labels and a shared sliding selection, with five optional page elements',()=>{
 const css=readFileSync(new URL('../dist/workspace.css',import.meta.url),'utf8'),workspace=readFileSync(new URL('../dist/workspace.js',import.meta.url),'utf8');
 assert.match(html,/<button id="create-view"[^>]*><span>Edit<\/span><\/button><button id="arrange-view"[^>]*><span>Practice<\/span>/);
 assert.match(workspace,/\['create-view','music','Edit'\],\['arrange-view','page','Practice'\]/);
 assert.match(css,/:has\(#arrange-view\[aria-pressed=true\]\)::before\{transform:translateX\(100%\)\}/);
 assert.deepEqual([...html.matchAll(/data-practice-heading="([^"]+)"/g)].map(m=>m[1]),['title','composer','key','tempo','footer']);
 assert.match(html,/id="practice-order-list"/);assert.match(html,/id="practice-order-apply"/);
});

test('wide tablets keep the entire song toolbar on one row; narrow screens split it and compact hides file icons',()=>{
 const css=readFileSync(new URL('../dist/workspace.css',import.meta.url),'utf8');
 assert.doesNotMatch(css,/@media[^\n]*\(any-pointer:coarse\)[^\n]*\{\s*body \.song-line\{grid-template-columns/);
 assert.match(css,/body \.song-line\{display:grid;grid-template-columns:minmax\(180px,1fr\) auto auto/);
 assert.match(css,/body \.song-line \.score-playback\{grid-column:3;grid-row:1;justify-self:end\}/);
 assert.match(css,/@media screen and \(max-width:900px\)\{\s*body \.song-line\{grid-template-columns:minmax\(0,1fr\) auto;gap:5px 8px\}/);
 assert.match(css,/\.song-line \.view-switch\{grid-column:2;grid-row:1;justify-self:end\}/);
 assert.match(css,/\.song-line \.score-playback\{grid-column:1\/-1;grid-row:2;justify-self:stretch\}/);
 assert.match(css,/\.song-line \.score-playback \.practice-play-tools\{width:auto;justify-content:flex-start\}/);
 assert.match(css,/body\[data-controls=compact\] \.song-line \.title-area :is\(#open-btn,#save-btn\)\{display:none\}/);
 assert.match(css,/:has\(#save-state\[data-failed=true\]\) #save-btn\{display:inline-flex\}/);
});
test('Roman numeral editing is in the existing stave menu, not a permanent toolbar field',()=>{
 const settings=html.match(/<section class="settings-panel"[^>]*>.*?<\/section>/s)[0];
 assert.match(settings,/<button id="roman-numeral-btn"[^>]*data-expanded[^>]*>Roman numeral…<\/button>/);
 assert.match(html,/<dialog id="roman-dialog"/);assert.match(html,/<input id="roman-value"[^>]*maxlength="24"/);
 const app=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
 assert.match(app,/openRomanDialog\(romanAtElement\(roman\)\)/);
});


test('named users keep a full-width text greeting on desktop and tablets, not an icon-width summary',()=>{
 const css=readFileSync(new URL('../dist/workspace.css',import.meta.url),'utf8');
 assert.match(html,/<summary id="profile-picker" class="profile-trigger"/);
 assert.doesNotMatch(html,/<summary id="profile-picker"[^>]*class="[^"]*icon-button/);
 assert.doesNotMatch(css,/\.app-header nav>details>summary\{[^}]*width:/);
 assert.match(css,/\.app-header nav>details>summary\.icon-button\{width:44px/);
 assert.match(css,/\.profile-trigger\{display:flex;align-items:center;gap:3px;width:auto;min-width:0;max-width:100%;height:44px;min-height:44px;padding:0/);
 assert.match(css,/@media screen and \(max-width:700px\)\{[^}]*\}\s*[^}]*\}\s*\.profile-welcome #profile-greeting\{display:none\}/);
});


test('practice phrase boxes expose distinct reflow and independent compression grips',()=>{
 const app=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8'),css=readFileSync(new URL('../dist/workspace.css',import.meta.url),'utf8');
 assert.match(app,/data-layout-resize="flow"/);assert.match(app,/data-layout-resize="x"/);assert.match(app,/data-layout-resize="y"/);
 assert.match(app,/scalePracticeItem\(copy,axis,axis==='x'\?dx:dy\)/);
 assert.match(css,/\.layout-resize-scale-x[^}]*cursor:ew-resize/);assert.match(css,/\.layout-resize-scale-y[^}]*cursor:ns-resize/);
});


test('practice uses responsive opening zoom, restores the local-user view and conditionally renders the footer',()=>{
 const app=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8'),css=readFileSync(new URL('../dist/workspace.css',import.meta.url),'utf8');
 assert.match(app,/pageFitMode='auto'/);assert.match(app,/practiceZoom\(width,height,resolvedPracticeFit\(\)\)/);assert.match(css,/\.paper-wrap\{flex:none;overflow:hidden;overflow:clip/);assert.match(app,/rememberWorkspaceView\(db,next\)/);assert.match(app,/setView\(db.preferences\?\.workspaceView\)/);
 assert.match(app,/showFooter=practiceHeadingVisibility\(song\).footer/);assert.match(app,/showFooter\?`<footer class="paper-footer"/);
 assert.match(app,/scale\(\$\{piece.boxScaleX\?\?1\}, \$\{piece.boxScaleY\?\?1\}\)/);
 assert.match(css,/justify-content:space-evenly/);
});
