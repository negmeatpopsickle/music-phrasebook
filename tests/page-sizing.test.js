import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshSong} from '../dist/notebook.js';
import {makePhrase,geometry,spell,validateSong,positionAt,uid} from '../dist/music.js';
import {insertEvent,cursorAt} from '../dist/rhythm.js';
import {pageNotation,pageGeometry,pageLayout,pagePhraseSVG,PAGE_CONTENT_HEIGHT,PAGE_CONTENT_TOP} from '../dist/page-layout.js';
const add=(p,s,at,length,notes=[60],staff=0)=>insertEvent(p,s,cursorAt(at,s,staff),notes.map(n=>spell(n,s.key)),length).id;
function example(){
  const s=freshSong();s.key='Db';const a=s.phrases[0];a.clef='grand';a.bars=4;a.name='Held chords';
  for(let b=0;b<4;b++){add(a,s,b*4,4,[61,64,68]);add(a,s,b*4,4,[37],1);}
  a.chords=[{bar:0,beat:0,text:'Dbm'},{bar:1,beat:0,text:'Ab'}];
  const p=makePhrase();p.name='Triplet phrase';p.bars=4;p.y=350;s.phrases.push(p);
  for(let b=0;b<4;b++){
    add(p,s,b*4,4,[61,65,68]);
    for(let i=0;i<3;i++)add(p,s,b*4+i/3,1/3,[49+i],1);
    add(p,s,b*4+1,1,[48],1);add(p,s,b*4+2,1,[51],1);add(p,s,b*4+3,.5,[],1);add(p,s,b*4+3.5,.5,[48],1);
  }
  return s;
}
test('100% gives sparse held chords and busy triplets the same baseline bar width',()=>{
  const s=example(),before=structuredClone(s),a=geometry(s.phrases[0],s,{maxWidth:1200}),b=geometry(s.phrases[1],s,{maxWidth:1200});
  assert.equal(a.rows[0].bars[0].width,240);assert.equal(b.rows[0].bars[0].width,240);assert.equal(a.rows.length,b.rows.length);assert.equal(a.width,b.width);assert.deepEqual(s,before);
  for(const bar of b.rows.flatMap(r=>r.bars)){const onsets=bar.points.slice(0,-1).map(v=>v.x);assert.ok(onsets.slice(1).every((x,i)=>Math.abs(x-onsets[i]-(onsets[1]-onsets[0]))<1e-8));}
});
test('dense glyphs and long labels reserve readable space instead of overlapping',()=>{
  const s=example(),p=s.phrases[0];p.events=[];p.chords=[];p.bars=2;
  for(let i=0;i<32;i++)add(p,s,i/4,.25,[60]);
  let g=geometry(p,s,{maxWidth:700});assert.ok(g.rows[0].bars[0].width>=16*28);
  p.chords=[{bar:0,beat:0,text:'F sharp minor ninth / G flat'}];g=geometry(p,s,{maxWidth:700});const svg=pagePhraseSVG(pageLayout(s)[0].pieces[0],s);assert.ok(g.labelWidth>=24);assert.match(svg,/chord-label/);
});
test('A4 music size, width and spacing change independently of editor and other phrases',()=>{
  const s=example(),p=s.phrases[1],other=structuredClone(s.phrases[0]),music=structuredClone(p.events),editor=geometry(p,s,{maxWidth:1200});
  p.noteSpacing=.75;const edited=geometry(p,s,{maxWidth:1200});
  assert.equal(pageNotation(p).phrase.noteSpacing,1);p.pageScale=.6;p.pageSpacing=.9;p.width=650;
  assert.deepEqual(geometry(p,s,{maxWidth:1200}),edited);assert.deepEqual(p.events,music);assert.deepEqual(s.phrases[0],other);assert.notDeepEqual(pageGeometry(p,s),editor);
  const roundtrip=validateSong(JSON.parse(JSON.stringify(s))).phrases[1];assert.equal(roundtrip.pageScale,.6);assert.equal(roundtrip.pageSpacing,.9);assert.equal(roundtrip.width,650);
});
test('smaller A4 notation fits four bars on one line and preserves exact row slice geometry',()=>{
  const s=example(),p=s.phrases[1];s.phrases=[p];p.y=0;assert.equal(pageGeometry(p,s).rows.length,2);
  p.pageScale=.6;assert.equal(pageGeometry(p,s).rows.length,1);const piece=pageLayout(s)[0].pieces[0],g=pageGeometry(p,s),svg=pagePhraseSVG(piece,s);
  assert.equal(piece.scale,.6);assert.equal(piece.width,g.width*.6);assert.equal(piece.height,35+g.height*.6);assert.match(svg,/style="overflow:hidden"/);assert.match(svg,new RegExp(`viewBox="0 0 ${g.width} ${g.height}"`));
});
test('A4 pagination keeps complete systems inside the content region with no duplication',()=>{
  const s=example(),p=s.phrases[1];s.phrases=[p];p.y=0;p.bars=32;const original=structuredClone(p.events);
  for(let bar=4;bar<32;bar++)for(const e of original.filter(e=>e.bar===bar%4))p.events.push({...structuredClone(e),id:uid(),bar});
  p.pageScale=1.25;p.width=550;const g=pageGeometry(p,s),pages=pageLayout(s),rows=[];assert.ok(pages.length>2);
  for(const sheet of pages)for(const piece of sheet.pieces){assert.ok(piece.y>=0&&piece.y+piece.height<=PAGE_CONTENT_HEIGHT+.01);assert.ok(PAGE_CONTENT_TOP+piece.y+piece.height<1060);assert.ok(piece.x+piece.width<=700.01);rows.push(...Array.from({length:piece.rowEnd-piece.rowStart},(_,i)=>piece.rowStart+i));const svg=pagePhraseSVG(piece,s);assert.match(svg,/style="overflow:hidden"/);const start=g.rows[piece.rowStart];assert.match(svg,new RegExp(`viewBox="0 ${start.y} ${g.width} ${piece.notationHeight}"`));}
  assert.deepEqual(rows,g.rows.map(r=>r.index));assert.equal(g.rows.flatMap(r=>r.bars).length,32);
});
test('A4 settings reject invalid values while legacy files retain default layout',()=>{
  const s=example(),p=s.phrases[0];assert.equal(pageNotation(p).scale,1);assert.equal(pageNotation(p).phrase.noteSpacing,1);validateSong(s);
  for(const [key,value] of [['pageScale',0],['pageScale',1.5],['pageScale','1'],['pageSpacing',.1],['pageSpacing',NaN]]){p[key]=value;assert.throws(()=>validateSong(s),/A4/);delete p[key];}
});
