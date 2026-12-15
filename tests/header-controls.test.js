import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {icon} from '../dist/icons.js';
const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
test('the header keeps welcome beside the file menu and the new song button beside the title',()=>{
 const header=html.match(/<header class="app-header">.*?<\/header>/s)[0];
 assert.match(header,/<div class="profile-welcome" data-user-switch="false">.*?Welcome!.*?<\/div><details class="file-menu"/s);
 assert.doesNotMatch(header,/id="(?:new-btn|add-user-quick|mobile-new|mobile-songs)"/);
 assert.match(header,/<div class="menu"><button id="notebook-tab">Manage saved songs/);
 assert.match(html,/<\/span><\/div><button id="new-btn".*?<\/button><span id="save-state"/);
 assert.match(html,/<div class="view-switch" data-expanded/);
});
test('printed bar repeats use a single end repeat sign, not the playback loop arrows',()=>{
 const repeat=icon('bar-repeat');
 assert.notEqual(repeat,icon('repeat'));
 assert.equal((repeat.match(/<circle /g)||[]).length,2);
 assert.match(icon('beats'),/stroke-dasharray/);
 assert.match(icon('spacing'),/<ellipse /);
 assert.match(icon('lyrics'),/<ellipse /);
});

test('loop and return to start are matching icon-only controls, with Play still labelled',()=>{
 assert.match(html,/<button id="return-start"[^>]+class="icon-button transport-icon"[^>]+><\/button>/);
 assert.match(html,/<button id="loop-btn"[^>]+class="icon-button transport-icon"[^>]+aria-pressed="false"><\/button>/);
 assert.match(html,/<button id="play-all"[^>]*>.*?<span>Play<\/span><\/button>/s);
});
test('the first-visit profile picker is hidden and mobile uses a small initial',()=>{
 assert.match(html,/<span id="profile-initial"><\/span>/);
 assert.match(html,/<select id="profile-picker"[^>]+hidden><\/select>/);
});

test('phrase add and delete are fixed beside undo and redo rather than inside the scrolling tab strip',()=>{
 const tabs=html.match(/<div class="phrase-tabs">.*?<\/div><\/div>/s)[0];
 assert.doesNotMatch(tabs,/id="(?:add-phrase|delete-phrase)"/);
 const buttons=html.match(/<div class="history">.*?<\/div>/s)[0];
 assert.deepEqual([...buttons.matchAll(/id="([^"]+)"/g)].map(m=>m[1]),['undo-btn','redo-btn','add-phrase','delete-phrase']);
});
test('song picker renders songs only, leaving New song to its dedicated button',()=>{
 const app=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8'),picker=app.match(/function renderSongPicker\(\)\{.*?\n\}/s)[0];
 assert.doesNotMatch(picker,/:new|New song|optgroup/);
});
