import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {prepareRelease} from '../scripts/prepare-release.mjs';

test('release fingerprints are stable across builds and change with deployed content without a version bump',()=>{
 const root=mkdtempSync(join(tmpdir(),'phrasebook-release-'));
 try{
  mkdirSync(join(root,'dist'));writeFileSync(join(root,'package.json'),JSON.stringify({version:'1.0.0'}));
  writeFileSync(join(root,'dist/index.html'),'<html><head><title>Test</title></head><body></body></html>');
  writeFileSync(join(root,'dist/app.js'),'const song=1;');
  const first=prepareRelease(root);assert.deepEqual(prepareRelease(root),first);
  assert.equal((readFileSync(join(root,'dist/index.html'),'utf8').match(/name="app-release"/g)||[]).length,1);
  assert.deepEqual(JSON.parse(readFileSync(join(root,'dist/release.json'),'utf8')),first);
  assert.ok(readFileSync(join(root,'dist/index.html'),'utf8').includes(first.version));
  writeFileSync(join(root,'dist/app.js'),'const song=2;');const second=prepareRelease(root);
  assert.notEqual(second.version,first.version);assert.equal(second.label,first.label);assert.deepEqual(prepareRelease(root),second);
  writeFileSync(join(root,'dist/style.css'),'body{color:green}');assert.notEqual(prepareRelease(root).version,second.version);
 }finally{rmSync(root,{recursive:true,force:true});}
});
