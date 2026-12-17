import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshSong} from '../dist/notebook.js';
import {ensurePracticeLayout,addPracticeText,resizePracticeItem,scalePracticeItem,setPracticeHeading,movePracticeItem,PRACTICE_TEXT_MIN_Y} from '../dist/practice-layout.js';
import {pageLayout,PAGE_CONTENT_TOP} from '../dist/page-layout.js';
import {exportPDF} from '../dist/pdf.js';

test('PDF export places fitted music and printable text in the same page coordinates, above the music and without controls',async()=>{
 const s=freshSong();s.title='Print rehearsal';const box=ensurePracticeLayout(s).items[0];Object.assign(box,{x:40,y:70,width:350,height:180,barsPerLine:2});resizePracticeItem(box,160,90);box.cropX=23;box.cropY=12;
 const text=addPracticeText(s);Object.assign(text,{x:60,y:80,text:'Chorus twice',width:260,height:80,bold:true});
 const piece=pageLayout(s)[0].pieces[0],calls=[],ctx={scale(){},fillRect(){},save(){},restore(){},beginPath(){},rect:(...args)=>calls.push(['clip-rect',...args]),clip(){},measureText:t=>({width:t.length*8}),fillText:(...args)=>calls.push(['text',...args]),drawImage:(...args)=>calls.push(['music',...args.slice(1)])};
 const originals={document:globalThis.document,Image:globalThis.Image,fetch:globalThis.fetch,setTimeout:globalThis.setTimeout,create:URL.createObjectURL,revoke:URL.revokeObjectURL};let pdf,clicked=false;
 globalThis.document={fonts:{ready:Promise.resolve()},createElement:tag=>tag==='canvas'?{getContext:()=>ctx,toDataURL:()=> 'data:image/jpeg;base64,'+btoa('test image')}:{click:()=>clicked=true}};
 globalThis.Image=class {set src(value){queueMicrotask(()=>this.onload());}};globalThis.fetch=async()=>({arrayBuffer:async()=>new ArrayBuffer(4)});globalThis.setTimeout=()=>0;URL.createObjectURL=blob=>{pdf=blob;return 'blob:test';};URL.revokeObjectURL=()=>{};
 try{
  await exportPDF(s);assert.equal(clicked,true);assert.match(await pdf.text(),/^%PDF-1.4/);
  const music=calls.find(c=>c[0]==='music');assert.deepEqual(music.slice(1),[64,PAGE_CONTENT_TOP+70+35-12,piece.notationWidth,piece.notationHeight*piece.scale]);
  assert.ok(calls.some(c=>JSON.stringify(c)===JSON.stringify(['clip-rect',87,PAGE_CONTENT_TOP+70,160,90])));assert.ok(piece.notationWidth>piece.width);assert.ok(calls.some(c=>JSON.stringify(c)===JSON.stringify(['clip-rect',87,PAGE_CONTENT_TOP+70+35,160,55])));
  const overlay=calls.find(c=>c[0]==='text'&&c[1]==='Chorus twice');assert.ok(overlay);assert.ok(calls.indexOf(overlay)>calls.indexOf(music));assert.equal(overlay[2],113);
  assert.ok(!calls.some(c=>c[0]==='text'&&/Resize|Remove from page|Add phrase/.test(c[1])));
  assert.ok(calls.some(c=>c[0]==='text'&&c[1]==='Print rehearsal'));
  scalePracticeItem(box,'x',-80);calls.length=0;await exportPDF(s);
  const scaled=pageLayout(s)[0].pieces[0];assert.equal(scaled.headerHeight,35);
  assert.deepEqual(calls.find(c=>c[0]==='music').slice(1),[87-11.5,PAGE_CONTENT_TOP+70+35-12,scaled.notationWidth,scaled.notationHeight*scaled.scale]);
  assert.ok(calls.some(c=>JSON.stringify(c)===JSON.stringify(['clip-rect',87,PAGE_CONTENT_TOP+70,80,90])));
  scalePracticeItem(box,'y',-45);calls.length=0;await exportPDF(s);const shorter=pageLayout(s)[0].pieces[0];assert.equal(shorter.headerHeight,17.5);assert.deepEqual(calls.find(c=>c[0]==='music').slice(1),[87-11.5,PAGE_CONTENT_TOP+70+17.5-6,shorter.notationWidth,shorter.notationHeight*shorter.scale]);
  assert.ok(calls.some(c=>c[0]==='text'&&c[1]==='Music Phrasebook'));
  s.composer='Test composer';for(const field of ['title','composer','key','tempo','footer'])setPracticeHeading(s,field,false);
  movePracticeItem(text,0,PRACTICE_TEXT_MIN_Y);text.text='Replacement heading';calls.length=0;
  await exportPDF(s);
  for(const label of ['Print rehearsal','Test composer','C major · 4/4','♩ = 60','Music Phrasebook','1 / 1'])assert.ok(!calls.some(c=>c[0]==='text'&&c[1]===label));
  assert.ok(calls.some(c=>c[0]==='clip-rect'&&c[1]===47&&c[2]===47));
  assert.ok(calls.some(c=>c[0]==='text'&&c[1]==='Replacement heading'));

 }finally{globalThis.document=originals.document;globalThis.Image=originals.Image;globalThis.fetch=originals.fetch;globalThis.setTimeout=originals.setTimeout;URL.createObjectURL=originals.create;URL.revokeObjectURL=originals.revoke;}
});
