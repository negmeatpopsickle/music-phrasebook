import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {icon} from '../dist/icons.js';
const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
test('the header keeps welcome beside the file menu and the new song button beside the title',()=>{
 const header=html.match(/<header class="app-header">.*?<\/header>/s)[0];
 assert.match(header,/<div class="profile-welcome">.*?Welcome!.*?<\/div><details class="file-menu"/s);
 assert.doesNotMatch(header,/id="(?:new-btn|add-user-quick|mobile-new|mobile-songs)"/);
 assert.match(header,/<div class="menu"><button id="notebook-tab">Manage saved songs/);
 assert.match(html,/<\/span><\/div><button id="new-btn".*?<\/button><span id="save-state"/);
 assert.match(html,/<div class="view-switch" data-expanded/);
});
test('printed bar repeats use two repeat signs, not the playback loop arrows',()=>{
 const repeat=icon('bar-repeat');
 assert.notEqual(repeat,icon('repeat'));
 assert.equal((repeat.match(/<circle /g)||[]).length,4);
 assert.match(icon('beats'),/stroke-dasharray/);
 assert.match(icon('spacing'),/<ellipse /);
 assert.match(icon('lyrics'),/<ellipse /);
});
