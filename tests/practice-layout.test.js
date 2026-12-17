import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshSong,hasContent} from '../dist/notebook.js';
import {makePhrase,validateSong,spell,geometry} from '../dist/music.js';
import {insertEvent,cursorAt} from '../dist/rhythm.js';
import {ensurePracticeLayout,lockPracticeOrder,fitPracticeItem,tidyPracticePhrases,PRACTICE_HEIGHT,practiceSource,practiceSequence,practicePlaybackSelection,initialPracticeSelection,practiceZoom,practiceFitMode,addPracticePhrase,addPracticeText,removePracticeItem,movePracticeItem,resizePracticeItem,resizePracticeEdge,reflowPracticeItem,scalePracticeItem,wrapPracticeText} from '../dist/practice-layout.js';
import {pageLayout,pagePhraseSVG} from '../dist/page-layout.js';
import {playbackPlan,playbackFrame} from '../dist/playback-state.js';
const add=(p,s,at,length=1,n=60)=>insertEvent(p,s,cursorAt(at,s),[spell(n,s.key)],length).id;

test('legacy phrases become independent boxes, and moving or resizing one never changes musical notes or neighbours',()=>{
 const s=freshSong(),p=s.phrases[0];add(p,s,0);const second=makePhrase();second.y=300;s.phrases.push(second);
 const music=structuredClone(s.phrases),layout=ensurePracticeLayout(s),before=structuredClone(layout.items[1]),a=layout.items[0];
 resizePracticeItem(a,390,180);movePracticeItem(a,220,150);assert.deepEqual(s.phrases,music);assert.deepEqual(layout.items[1],before);
 validateSong(JSON.parse(JSON.stringify(s)));assert.equal(pageLayout(s)[0].pieces.find(q=>q.box.id===a.id).x,220);
});

test('small practice boxes continue on later sheets without shrinking or losing music',()=>{
 const s=freshSong(),p=s.phrases[0];p.bars=16;for(let i=0;i<64;i++)add(p,s,i,1,60+i%5);
 const box=ensurePracticeLayout(s).items[0];Object.assign(box,{x:0,y:0,width:300,height:180,barsPerLine:4,spacing:.7,musicSize:1.4});
 const pieces=pageLayout(s).flatMap(page=>page.pieces),rows=pieces.flatMap(piece=>piece.spec.geometry.rows.slice(piece.rowStart,piece.rowEnd).flatMap(r=>r.bars.map(b=>b.bar)));
 assert.deepEqual(rows,Array.from({length:16},(_,i)=>i));assert.ok(pieces.length>1);
 for(const piece of pieces){assert.ok(piece.notationWidth<=box.width+.001);assert.ok(piece.y+piece.height<=PRACTICE_HEIGHT+.001);assert.equal(piece.scale,.72);assert.match(pagePhraseSVG(piece,s),/data-phrase=/);}validateSong(s);
});

test('removing a box keeps its original phrase and does not silently re-add it, while deliberate copies remain independent',()=>{
 const s=freshSong(),p=s.phrases[0];add(p,s,0);const layout=ensurePracticeLayout(s),id=layout.items[0].id;
 removePracticeItem(s,id);assert.equal(s.phrases.length,1);assert.equal(ensurePracticeLayout(s).items.length,0);
 const a=addPracticePhrase(s,s,p),b=addPracticePhrase(s,s,p);assert.notEqual(a.id,b.id);a.spacing=.45;assert.equal(b.spacing,1);assert.equal(layout.omitted.length,0);validateSong(s);
});

test('new phrases appear once in the layout and deleting source music removes only its references',()=>{
 const s=freshSong();ensurePracticeLayout(s);const p=makePhrase();s.phrases.push(p);ensurePracticeLayout(s);assert.equal(s.practiceLayout.items.length,2);
 const text=addPracticeText(s);s.phrases=s.phrases.filter(q=>q.id!==p.id);ensurePracticeLayout(s);assert.equal(s.practiceLayout.items.length,2);assert.ok(s.practiceLayout.items.some(i=>i.id===text.id));validateSong(s);
});

test('phrases copied from another song retain music, key and meter independently through save/reopen',()=>{
 const s=freshSong(),other=freshSong();other.title='A waltz';other.key='Db';other.time=[3,4];const p=other.phrases[0];p.bars=2;add(p,other,0,1,61);add(p,other,3,1,65);
 const original=structuredClone(other),item=addPracticePhrase(s,other,p),copy=validateSong(JSON.parse(JSON.stringify(s))),source=practiceSource(copy.practiceLayout.items.find(i=>i.id===item.id),copy);
 assert.equal(source.score.key,'Db');assert.deepEqual(source.score.time,[3,4]);assert.equal(source.phrase.events[1].bar,1);assert.deepEqual(other,original);
 item.source.phrase.events[0].pitches[0]=spell(70);assert.deepEqual(other,original);
 assert.match(pagePhraseSVG(pageLayout(copy)[0].pieces.find(q=>q.box.id===item.id),copy),/notation/);
});

test('practice playback follows page position and counts bars using each copied phrase’s own meter',()=>{
 const s=freshSong(),a=s.phrases[0];a.bars=1;add(a,s,0);const own=ensurePracticeLayout(s).items[0];own.y=300;
 const other=freshSong();other.time=[3,4];other.phrases[0].bars=2;add(other.phrases[0],other,3,1,65);
 const imported=addPracticePhrase(s,other,other.phrases[0]);imported.y=0;
 const sequence=practiceSequence(s),plan=playbackPlan(s,sequence);assert.deepEqual(sequence.map(p=>p.id),[imported.id,own.id]);assert.equal(plan.length,10);
 assert.equal(playbackFrame(plan,3.2).bar,1);assert.equal(playbackFrame(plan,6.2).phrase,own.id);assert.equal(plan.events.find(e=>e.phrase===imported.id).start,3);
});

test('text boxes overlay music, wrap text without losing line breaks or spacing and survive editing/undo snapshots',()=>{
 const s=freshSong();ensurePracticeLayout(s);const before=JSON.stringify(s),text=addPracticeText(s);text.text='  Chorus  twice\nKeep it light';text.bold=true;text.align='center';
 assert.equal(hasContent(s),true);
 assert.equal(pageLayout(s)[0].texts[0].text,text.text);assert.deepEqual(wrapPracticeText(text.text,100,v=>v.length),['  Chorus  twice','Keep it light']);
 assert.ok(wrapPracticeText('averylongword',4,v=>v.length).every(line=>line.length<=4));validateSong(JSON.parse(JSON.stringify(s)));assert.equal(JSON.parse(before).practiceLayout.items.length,1);
});

test('bounds and imported practice data are checked without rejecting valid legacy songs',()=>{
 const s=freshSong();validateSong(s);const item=ensurePracticeLayout(s).items[0];movePracticeItem(item,9999,9999);assert.ok(item.x+item.width<=700);assert.ok(item.y+item.height<=PRACTICE_HEIGHT);resizePracticeItem(item,9999,9999);validateSong(s);
 const good=structuredClone(s);for(const [field,value] of [['width',0],['height',9999],['barsPerLine',99],['musicSize',0]]){const bad=structuredClone(good);bad.practiceLayout.items[0][field]=value;assert.throws(()=>validateSong(bad),/practice|phrase box/);}
 const t=addPracticeText(s);t.text='<b>plain text</b>';validateSong(s);t.fontSize=900;assert.throws(()=>validateSong(s),/practice text/);
});

test('live previews use the same fitting as the final page without changing saved notes or box size',async()=>{
 const {practicePiece}=await import('../dist/page-layout.js');
 const s=freshSong();s.phrases[0].bars=8;for(let i=0;i<32;i++)add(s.phrases[0],s,i);
 const box=ensurePracticeLayout(s).items[0],saved=structuredClone(s);
 for(const changes of [{width:240,height:150},{width:500,height:400,musicSize:.5},{width:360,height:200,spacing:.5}]){
  const preview={...box,...changes},piece=practicePiece(preview,s);
  assert.ok(piece.notationWidth<=preview.width+.001);assert.ok(piece.notationHeight*piece.scale<=piece.height-35+.001);
  const copy=structuredClone(s);Object.assign(copy.practiceLayout.items[0],changes);
  const final=pageLayout(copy)[0].pieces[0];assert.equal(piece.scale,final.scale);assert.equal(piece.rowEnd,final.rowEnd);
 }
 assert.deepEqual(s,saved);
});

test('automatic practice systems fit their music, wrap naturally, and ignore legacy size and bar-count overrides',async()=>{
 const {practicePiece,pageGeometry}=await import('../dist/page-layout.js');
 const s=freshSong(),p=s.phrases[0];p.bars=12;for(let i=0;i<48;i++)add(p,s,i);
 const box=ensurePracticeLayout(s).items[0];Object.assign(box,{width:600,height:800,spacing:1});
 const a=practicePiece(box,s),g=pageGeometry(a.phrase,s),before=structuredClone(p);
 assert.ok(g.rows.length>1);assert.deepEqual(g.rows.flatMap(r=>r.bars.map(b=>b.bar)),Array.from({length:12},(_,i)=>i));
 for(const row of g.rows)assert.ok(row.width*a.scale<=box.width+.001);assert.ok(a.box.width<=box.width);
 const b=practicePiece({...box,musicSize:.3,barsPerLine:1},s);assert.equal(a.scale,b.scale);assert.deepEqual(a.spec.geometry,b.spec.geometry);
 const compact=practicePiece({...box,spacing:.45},s);assert.ok(compact.spec.geometry.rows.length<a.spec.geometry.rows.length);assert.deepEqual(p,before);
 const narrow=practicePiece({...box,width:300},s);assert.ok(narrow.spec.geometry.rows[0].bars.length<g.rows[0].bars.length);
});

test('Tidy packs phrase boxes onto consecutive sheets and preserves every text overlay and musical event',async()=>{
 const {tidyPracticePhrases}=await import('../dist/practice-layout.js');
 const s=freshSong(),p=s.phrases[0];add(p,s,0);const a=ensurePracticeLayout(s).items[0];Object.assign(a,{width:430,height:400,x:100,y:300,page:2,spacing:.7});s.practiceLayout.pages=5;
 const b=addPracticePhrase(s,s,p);Object.assign(b,{height:400,page:3,y:20});const c=addPracticePhrase(s,s,p);Object.assign(c,{height:200,page:4,y:200});
 const overlay=addPracticeText(s,2);overlay.text='Over the phrase';const text=structuredClone(overlay),music=structuredClone(s.phrases),original=structuredClone(s);
 tidyPracticePhrases(s);const boxes=s.practiceLayout.items.filter(i=>i.type==='phrase');assert.ok(boxes.every(i=>i.page===0));assert.equal(boxes[0].y,0);assert.equal(boxes[1].y,boxes[0].height+18);assert.equal(boxes[2].y,boxes[1].y+boxes[1].height+18);
 assert.deepEqual(s.practiceLayout.items.find(i=>i.id===text.id),text);assert.deepEqual(s.phrases,music);assert.equal(s.practiceLayout.pages,3);
 assert.equal(boxes[0].wrapWidth,430);assert.ok(boxes[0].width<430);assert.ok(boxes[0].height<400);assert.equal(boxes[0].spacing,.7);validateSong(s);
 const {layoutSnapshot,restoreLayout}=await import('../dist/edit-history.js');const snapshot=layoutSnapshot(original);restoreLayout(s,snapshot);assert.deepEqual(s.practiceLayout,original.practiceLayout);
});

test('appending phrases continues underneath existing boxes and allocates another page instead of overlapping',()=>{
 const s=freshSong(),p=s.phrases[0];const a=ensurePracticeLayout(s).items[0];a.height=PRACTICE_HEIGHT-80;
 const overlay=addPracticeText(s);overlay.height=800;const b=addPracticePhrase(s,s,p);assert.equal(b.page,1);assert.equal(b.y,0);
 const c=addPracticePhrase(s,s,p);assert.equal(c.page,1);assert.equal(c.y,b.height+18);validateSong(s);
});

test('identical copies of a phrase keep separate SVG identities and playback cursors',()=>{
 const s=freshSong(),p=s.phrases[0];add(p,s,0);const a=ensurePracticeLayout(s).items[0],b=addPracticePhrase(s,s,p);Object.assign(b,{width:a.width,height:a.height,spacing:a.spacing});
 const pieces=pageLayout(s).flatMap(page=>page.pieces);assert.equal(pieces.length,2);
 for(const piece of pieces)assert.ok(pagePhraseSVG(piece,s).includes(`data-phrase="${piece.box.id}"`));
});

test('spacing keeps printed note size fixed, fits eight sparse bars, and never breaks a chord label into syllables',async()=>{
 const {pageGeometry}=await import('../dist/page-layout.js');
 const s=freshSong(),p=s.phrases[0];s.key='Ab';p.clef='grand';p.bars=16;
 for(let bar=0;bar<16;bar++){insertEvent(p,s,cursorAt(bar*4,s,0),[60,63,65].map(n=>spell(n,'Ab')),4);insertEvent(p,s,cursorAt(bar*4,s,1),[spell(44,'Ab')],4);p.chords.push({bar,beat:0,text:bar===2?'A♭maj7':'A♭6'});}
 const box=ensurePracticeLayout(s).items[0];Object.assign(box,{width:700,height:790});const sizes=[],rowCounts=[];
 for(const spacing of [.25,.3,.45,.71,1,1.39]){box.spacing=spacing;const pieces=pageLayout(s).flatMap(page=>page.pieces),piece=pieces[0],g=pageGeometry(piece.phrase,s);sizes.push(piece.scale);rowCounts.push(g.rows.length);const svg=pagePhraseSVG(piece,s);assert.ok(svg.includes('>A♭maj7</tspan>'));}
 assert.ok(sizes.every(n=>Math.abs(n-.72)<.00001));assert.ok(rowCounts.every((n,i)=>i===0||n>=rowCounts[i-1]));box.spacing=.3;
 const g=pageGeometry(pageLayout(s)[0].pieces[0].phrase,s);assert.ok(g.rows[0].bars.length>=8);validateSong(s);
});

test('page drop geometry permits right-aligned placement and crossing pages at any zoom',async()=>{
 const {practiceDropPosition}=await import('../dist/practice-layout.js');
 const box={id:'small',type:'phrase',page:0,x:0,y:0,width:200,height:150};
 for(const scale of [.25,.85,1.5]){const pages=[0,1].map(page=>({page,left:20,top:50+page*1000*scale,right:20+700*scale,bottom:50+page*1000*scale+PRACTICE_HEIGHT*scale}));
  const at=practiceDropPosition(box,{x:20+480*scale,y:pages[1].top+160*scale},pages,scale);assert.equal(at.page,1);assert.ok(Math.abs(at.x-480)<.001);assert.ok(Math.abs(at.y-160)<.001);assert.equal(box.page,0);
 }
});


test('new practice pages initially follow edit order, then preserve independently arranged positions through reload and editor reordering',()=>{
 const s=freshSong(),a=s.phrases[0],b=makePhrase(),c=makePhrase();a.name='A';b.name='B';c.name='C';
 // Legacy editor positions intentionally disagree with tab order.
 Object.assign(a,{page:0,y:500});Object.assign(b,{page:0,y:0});Object.assign(c,{page:0,y:250});s.phrases.push(b,c);
 ensurePracticeLayout(s);assert.deepEqual(practiceSequence(s).map(p=>p.name),['A','B','C']);
 s.phrases=[c,a,b];ensurePracticeLayout(s,true);assert.deepEqual(practiceSequence(s).map(p=>p.name),['C','A','B']);
 const layout=lockPracticeOrder(s),boxes=layout.items.filter(i=>i.type==='phrase'),first=boxes.find(i=>i.phraseId===c.id),last=boxes.find(i=>i.phraseId===b.id);
 [first.y,last.y]=[last.y,first.y];
 const order=practiceSequence(s).map(p=>p.name),positions=structuredClone(layout.items);
 assert.deepEqual(order,['B','A','C']);
 s.phrases=[a,b,c];ensurePracticeLayout(s,true);assert.deepEqual(layout.items,positions);
 const reopened=validateSong(JSON.parse(JSON.stringify(s)));assert.deepEqual(practiceSequence(reopened).map(p=>p.name),order);
 assert.deepEqual(reopened.phrases.map(p=>p.name),['A','B','C']);
});

test('older saved practice layouts keep their positions and independent order',()=>{
 const s=freshSong(),p=makePhrase();s.phrases.push(p);const layout=ensurePracticeLayout(s);delete layout.editorOrder;
 layout.items[0].y=300;layout.items[1].y=0;const before=structuredClone(layout);
 s.phrases.reverse();ensurePracticeLayout(s,true);assert.deepEqual(layout,before);
});

test('horizontal and vertical crop dimensions are independent of wrapping, spacing and the score, survive reopen and are respected by Tidy',()=>{
 const s=freshSong(),p=s.phrases[0];p.bars=16;for(let i=0;i<64;i++)add(p,s,i,1,60+i%5);
 const layout=lockPracticeOrder(s),box=layout.items[0];fitPracticeItem(box,s);const original=pageLayout(s)[0].pieces[0],music=structuredClone(s.phrases),wrap=box.wrapWidth;
 const oldWidth=box.width,oldHeight=box.height;
 resizePracticeItem(box,220,oldHeight);fitPracticeItem(box,s);
 assert.equal(box.width,220);assert.equal(box.height,oldHeight);assert.equal(box.wrapWidth,wrap);
 resizePracticeItem(box,box.width,140);fitPracticeItem(box,s);
 let pieces=pageLayout(s).flatMap(page=>page.pieces);
 assert.equal(pieces.length,1);const piece=pieces[0];assert.equal(piece.width,220);assert.equal(piece.height,140);
 assert.equal(piece.scale,original.scale);assert.deepEqual(piece.spec.geometry,original.spec.geometry);
 assert.ok(piece.notationWidth>piece.width);assert.ok(piece.notationHeight*piece.scale>piece.height-35);
 assert.deepEqual(s.phrases,music);
 const reopened=validateSong(JSON.parse(JSON.stringify(s)));tidyPracticePhrases(reopened);
 const saved=reopened.practiceLayout.items[0];assert.equal(saved.width,220);assert.equal(saved.height,140);assert.equal(saved.wrapWidth,wrap);
 resizePracticeItem(saved,oldWidth,oldHeight);fitPracticeItem(saved,reopened);assert.equal(saved.width,oldWidth);assert.equal(saved.height,oldHeight);
 assert.deepEqual(reopened.phrases,music);
});

test('four edge grips preserve engraving and source music while clipping from the chosen edge',()=>{
 const s=freshSong(),p=s.phrases[0];p.bars=8;for(let i=0;i<32;i++)add(p,s,i);
 const box=ensurePracticeLayout(s).items[0];Object.assign(box,{x:40,y:40,width:500,height:300,wrapWidth:500});const music=structuredClone(p);
 resizePracticeItem(box,500,300);const original=pageLayout(s)[0].pieces[0];
 for(const [edge,dx,dy,x,y,width,height,cropX,cropY] of [['left',50,0,90,40,450,300,50,0],['right',50,0,40,40,550,300,0,0],['top',0,50,40,90,500,250,0,50],['bottom',0,50,40,40,500,350,0,0]]){
  const copy=structuredClone(s),item=copy.practiceLayout.items[0];resizePracticeEdge(item,edge,dx,dy);fitPracticeItem(item,copy);
  const piece=pageLayout(copy)[0].pieces[0];assert.deepEqual([piece.x,piece.y,piece.width,piece.height,piece.cropX,piece.cropY],[x,y,width,height,cropX,cropY]);
  assert.deepEqual(piece.spec.geometry,original.spec.geometry);assert.equal(piece.scale,original.scale);assert.deepEqual(copy.phrases[0],music);
  const reopened=validateSong(JSON.parse(JSON.stringify(copy)));assert.equal(pageLayout(reopened)[0].pieces[0].cropX,cropX);assert.equal(pageLayout(reopened)[0].pieces[0].cropY,cropY);
  resizePracticeEdge(item,edge,-dx,-dy);assert.deepEqual([item.x,item.y,item.width,item.height,item.cropX??0,item.cropY??0],[40,40,500,300,0,0]);
 }
});
test('corner follows width and height independently, reflows bars and flags clipped music',()=>{
 const s=freshSong(),p=s.phrases[0];p.bars=16;for(let i=0;i<64;i++)add(p,s,i);
 const box=ensurePracticeLayout(s).items[0];lockPracticeOrder(s);reflowPracticeItem(box,700,900,s);
 const wide=pageLayout(s)[0].pieces[0],music=structuredClone(p);
 resizePracticeEdge(box,'left',25,0);assert.equal(box.cropX,25);
 reflowPracticeItem(box,350,253,s);assert.equal(box.manualSize,true);assert.equal(box.cropX,0);assert.equal(box.cropY,0);assert.equal(box.wrapWidth,350);assert.equal(box.flowHeight,null);
 const [piece,...rest]=pageLayout(s).flatMap(page=>page.pieces);
 assert.equal(rest.length,0);assert.equal(piece.width,350);assert.equal(piece.height,253);assert.equal(piece.hiddenBelow,true);
 assert.ok(piece.spec.geometry.rows[0].bars.length<wide.spec.geometry.rows[0].bars.length);assert.equal(piece.scale,wide.scale);
 assert.deepEqual(piece.spec.geometry.rows.flatMap(row=>row.bars.map(b=>b.bar)),Array.from({length:16},(_,i)=>i));
 // A vertical movement follows the exact pointer delta without changing wrapping.
 reflowPracticeItem(box,350,254,s);const taller=pageLayout(s)[0].pieces[0];assert.equal(taller.height,254);assert.deepEqual(taller.spec.geometry,piece.spec.geometry);
 reflowPracticeItem(box,675,900,s);const revealed=pageLayout(s)[0].pieces[0];assert.equal(revealed.hiddenBelow,false);assert.equal(revealed.height,900);assert.equal(revealed.width,675);
 assert.deepEqual(s.phrases[0],music);
 const saved=validateSong(JSON.parse(JSON.stringify(s)));tidyPracticePhrases(saved);const item=saved.practiceLayout.items[0];assert.equal(item.width,675);assert.equal(item.height,900);assert.equal(item.manualSize,true);assert.equal(pageLayout(saved)[0].pieces[0].hiddenBelow,false);
});
test('height-only corner resizing preserves existing wrap limit and offsets; hidden notice updates both ways',()=>{
 const s=freshSong(),p=s.phrases[0];p.bars=6;for(let i=0;i<24;i++)add(p,s,i);const box=ensurePracticeLayout(s).items[0];
 Object.assign(box,{x:10,y:15,width:310,height:450,wrapWidth:560,cropX:5,cropY:10,manualSize:true});
 const before=pageLayout(s)[0].pieces[0];reflowPracticeItem(box,310,91,s);const clipped=pageLayout(s)[0].pieces[0];
 assert.equal(clipped.hiddenBelow,true);assert.equal(clipped.height,91);assert.equal(clipped.x,10);assert.equal(clipped.y,15);
 assert.equal(box.wrapWidth,560);assert.equal(box.cropX,5);assert.equal(box.cropY,10);assert.deepEqual(clipped.spec.geometry,before.spec.geometry);
 reflowPracticeItem(box,310,600,s);assert.equal(pageLayout(s)[0].pieces[0].hiddenBelow,false);assert.equal(box.height,600);
 const complete=pageLayout(s)[0].pieces[0],marginOnly=Math.max(90,35+complete.notationHeight*complete.scale-box.cropY-3);
 reflowPracticeItem(box,310,marginOnly,s);assert.equal(pageLayout(s)[0].pieces[0].hiddenBelow,false);

 reflowPracticeItem(box,310,9999,s);assert.equal(box.height,PRACTICE_HEIGHT-15);validateSong(s);
});

test('practice play selects exactly one layout phrase, including a copied song or duplicate, never text or an empty selection',()=>{
 const s=freshSong(),p=s.phrases[0];add(p,s,0);const own=ensurePracticeLayout(s).items[0];
 const other=freshSong();other.time=[3,4];other.key='Db';other.phrases[0].bars=2;add(other.phrases[0],other,3,1,65);
 const imported=addPracticePhrase(s,other,other.phrases[0]),duplicate=addPracticePhrase(s,s,p),text=addPracticeText(s);
 for(const item of [own,duplicate,imported]){
  const sequence=practicePlaybackSelection(s,item.id);assert.equal(sequence.length,1);assert.equal(sequence[0].id,item.id);
  const plan=playbackPlan(s,sequence);assert.ok(plan.segments.every(segment=>segment.phrase===item.id));assert.ok(plan.events.every(event=>event.phrase===item.id));
 }
 assert.deepEqual(practicePlaybackSelection(s,text.id),[]);assert.deepEqual(practicePlaybackSelection(s,null),[]);assert.deepEqual(practicePlaybackSelection(s,'missing'),[]);
 assert.equal(playbackPlan(s,practicePlaybackSelection(s,imported.id)).length,6);
 assert.equal(initialPracticeSelection(s,null,p.id),own.id);assert.equal(initialPracticeSelection(s,duplicate.id,p.id),duplicate.id);assert.equal(initialPracticeSelection(s,text.id,p.id),own.id);
});
test('fit width uses the full available page width, fit page also respects height and both respect zoom limits',()=>{
 assert.equal(practiceZoom(794,1123,'page'),1);assert.equal(practiceZoom(950,505.35,'half'),.9);assert.equal(practiceZoom(390,561.5,'half'),1);assert.equal(practiceZoom(794,561.5,'page'),.5);assert.equal(practiceZoom(794,561.5,'width'),1);
 assert.equal(practiceZoom(397,1123,'width'),.5);assert.equal(practiceZoom(50,50,'page'),.25);assert.equal(practiceZoom(3000,1123,'width'),2);
});

test('practice heading flags are independent of music, persist on reopen and allow text in the title area',async()=>{
 const {practiceHeadingVisibility,setPracticeHeading,PRACTICE_TEXT_MIN_Y,practiceDropPosition}=await import('../dist/practice-layout.js');
 const {practiceHeading,PAGE_CONTENT_TOP}=await import('../dist/page-layout.js');
 const {layoutSnapshot,restoreLayout}=await import('../dist/edit-history.js');
 const s=freshSong();s.title='Test title';s.composer='Test composer';s.key='Bb';s.tempo=80;
 const music=structuredClone(s),layout=ensurePracticeLayout(s),before=layoutSnapshot(s);
 assert.deepEqual(practiceHeadingVisibility(s),{title:true,composer:true,key:true,tempo:true,footer:true});
 setPracticeHeading(s,'title',false);setPracticeHeading(s,'tempo',false);setPracticeHeading(s,'footer',false);
 assert.deepEqual(practiceHeading(s),{title:null,composer:'Test composer',key:'B♭ major · 4/4',tempo:null,footer:false});
 const text=addPracticeText(s);text.text='My custom heading';
 const dropped=practiceDropPosition(text,{x:10,y:100+PRACTICE_TEXT_MIN_Y*.5},[{page:0,left:0,right:350,top:100,bottom:100+PRACTICE_HEIGHT*.5}],.5);
 Object.assign(text,dropped);assert.equal(text.y,PRACTICE_TEXT_MIN_Y);assert.equal(PAGE_CONTENT_TOP+text.y,47);
 resizePracticeItem(text,700,9999);assert.equal(text.height,PRACTICE_HEIGHT);validateSong(s);
 const reopened=validateSong(JSON.parse(JSON.stringify(s)));assert.deepEqual(practiceHeading(reopened),practiceHeading(s));assert.deepEqual(reopened.practiceLayout.items.find(i=>i.id===text.id),text);
 const {practiceLayout,...score}=s;assert.deepEqual(score,music);
 restoreLayout(s,before);assert.equal(practiceHeading(s).title,'Test title');assert.equal(practiceHeading(s).tempo,'♩ = 80');assert.equal(practiceHeading(s).footer,true);
 const bad=structuredClone(reopened);bad.practiceLayout.heading.key='false';assert.throws(()=>validateSong(bad),/practice heading/);
 const tooHigh=structuredClone(reopened);tooHigh.practiceLayout.items.find(i=>i.id===text.id).y=PRACTICE_TEXT_MIN_Y-1;assert.throws(()=>validateSong(tooHigh),/practice object/);
});

test('practice reorder repacks only phrase boxes, preserves text and cropped/copied settings, and is one layout undo step',async()=>{
 const {practiceOrderedBoxes,reorderPracticePhrases,movePracticeOrder}=await import('../dist/practice-layout.js');
 const {layoutSnapshot,restoreLayout}=await import('../dist/edit-history.js');
 const s=freshSong();s.phrases[0].name='First';s.phrases.push(makePhrase(),makePhrase());s.phrases[1].name='Second';s.phrases[2].name='Third';
 const other=freshSong();other.phrases[0].name='Copied';const copied=addPracticePhrase(s,other,other.phrases[0]);resizePracticeItem(copied,250,170);copied.spacing=.8;copied.cropX=9;
 const overlay=addPracticeText(s);overlay.text='Leave this alone';const textBefore=structuredClone(overlay),music=structuredClone(s.phrases),before=layoutSnapshot(s);
 const order=practiceOrderedBoxes(s).map(i=>i.id),newOrder=movePracticeOrder(order,copied.id,0);
 assert.deepEqual(order,practiceOrderedBoxes(s).map(i=>i.id));assert.equal(movePracticeOrder(order,'missing',0),order);
 reorderPracticePhrases(s,newOrder);assert.deepEqual(practiceOrderedBoxes(s).map(i=>i.id),newOrder);assert.deepEqual(practiceSequence(s).map(p=>p.name),['Copied','First','Second','Third']);
 const after=s.practiceLayout.items.find(i=>i.id===copied.id);for(const field of ['width','height','cropX','spacing','wrapWidth','manualSize','source'])assert.deepEqual(after[field],copied[field]);
 assert.deepEqual(s.practiceLayout.items.find(i=>i.id===overlay.id),textBefore);assert.deepEqual(s.phrases,music);
 const reopened=validateSong(JSON.parse(JSON.stringify(s)));assert.deepEqual(practiceOrderedBoxes(reopened).map(i=>i.id),newOrder);
 const unchanged=structuredClone(s.practiceLayout);assert.throws(()=>reorderPracticePhrases(s,newOrder.slice(1)),/phrases have changed/);assert.deepEqual(s.practiceLayout,unchanged);
 s.phrases.reverse();ensurePracticeLayout(s,true);assert.deepEqual(practiceOrderedBoxes(s).map(i=>i.id),newOrder);
 restoreLayout(s,before);assert.deepEqual(practiceOrderedBoxes(s).map(i=>i.id),order);assert.deepEqual(s.phrases,music.slice().reverse());
});


test('either grip compresses just one axis without rewrapping, cropping music or changing the other axis',()=>{
 const s=freshSong(),p=s.phrases[0];p.bars=8;for(let i=0;i<32;i++)add(p,s,i);
 const box=lockPracticeOrder(s).items[0];Object.assign(box,{x:40,y:30});reflowPracticeItem(box,500,250,s);box.cropX=12;box.cropY=8;
 const before=pageLayout(s)[0].pieces[0],music=structuredClone(s.phrases);
 for(const axis of ['x','y']){
  const copy=structuredClone(s),item=copy.practiceLayout.items[0],x=axis==='x'?.75:1,y=axis==='y'?.75:1;
  scalePracticeItem(item,axis,axis==='x'?-125:-62.5);fitPracticeItem(item,copy);
  const piece=pageLayout(copy)[0].pieces[0];assert.deepEqual([item.x,item.y,item.width,item.height,item.wrapWidth,piece.boxScaleX,piece.boxScaleY,item.cropX,item.cropY],[40,30,500*x,250*y,500,x,y,12*x,8*y]);
  assert.deepEqual(piece.spec.geometry,before.spec.geometry);assert.equal(piece.rowEnd,before.rowEnd);assert.equal(piece.scale,before.scale*y);assert.ok(Math.abs(piece.notationWidth-before.notationWidth*x)<1e-8);assert.equal(piece.headerHeight,before.headerHeight*y);assert.equal(piece.hiddenBelow,before.hiddenBelow);
  assert.equal(pagePhraseSVG(piece,copy),pagePhraseSVG(before,s));assert.deepEqual(copy.phrases,music);
  const saved=validateSong(JSON.parse(JSON.stringify(copy)));tidyPracticePhrases(saved);assert.equal(saved.practiceLayout.items[0][axis==='x'?'boxScaleX':'boxScaleY'],.75);
  scalePracticeItem(item,axis,axis==='x'?125:62.5);assert.deepEqual([item.width,item.height,item.cropX,item.cropY],[500,250,12,8]);
  scalePracticeItem(item,'x',-1000);scalePracticeItem(item,'y',-1000);assert.equal(item.boxScaleX,.5);assert.equal(item.boxScaleY,.5);assert.equal(item.width,250);assert.equal(item.height,125);
  reflowPracticeItem(item,180,200,copy);assert.equal(item.boxScaleX,.5);assert.equal(item.boxScaleY,.5);assert.equal(item.wrapWidth,360);assert.equal(item.height,200);assert.ok(pageLayout(copy)[0].pieces[0].spec.geometry.rows[0].bars.length<=before.spec.geometry.rows[0].bars.length);validateSong(copy);
 }
 const invalid=structuredClone(s);invalid.practiceLayout.items[0].boxScaleX=.49;assert.throws(()=>validateSong(invalid),/scale/);
 // Previously saved proportional boxes retain their size until one axis is deliberately changed.
 Object.assign(box,{boxScale:.75,width:375,height:187.5,cropX:9,cropY:6});
 const old=pageLayout(validateSong(JSON.parse(JSON.stringify(s))))[0].pieces[0];assert.equal(old.boxScaleX,.75);assert.equal(old.boxScaleY,.75);
 scalePracticeItem(box,'x',125);const restored=pageLayout(s)[0].pieces[0];assert.equal(restored.boxScaleX,1);assert.equal(restored.boxScaleY,.75);assert.equal(restored.height,187.5);validateSong(s);
});

test('scaling an automatic phrase keeps its first visible systems and all continuing bars',()=>{
 const s=freshSong(),p=s.phrases[0];p.bars=32;for(let i=0;i<128;i++)add(p,s,i);
 const box=lockPracticeOrder(s).items[0];Object.assign(box,{width:200,wrapWidth:200,x:0,y:0});fitPracticeItem(box,s);
 const before=pageLayout(s).flatMap(page=>page.pieces);assert.ok(before.length>1);
 const width=box.width,height=box.height;scalePracticeItem(box,'x',-width/2);fitPracticeItem(box,s);assert.equal(box.height,height);scalePracticeItem(box,'y',-height/2);fitPracticeItem(box,s);
 const after=pageLayout(s).flatMap(page=>page.pieces);assert.equal(after[0].rowEnd,before[0].rowEnd);assert.equal(box.width,width/2);assert.equal(box.height,height/2);
 assert.deepEqual(after[0].spec.geometry,before[0].spec.geometry);
 assert.deepEqual(after.flatMap(piece=>piece.spec.geometry.rows.slice(piece.rowStart,piece.rowEnd).flatMap(r=>r.bars.map(b=>b.bar))),Array.from({length:32},(_,i)=>i));
 validateSong(JSON.parse(JSON.stringify(s)));
});


test('automatic practice zoom fits phone width in either orientation and keeps half-page height on wider devices',()=>{
 for(const [w,h,touch] of [[393,780,true],[360,740,true],[844,390,true],[700,900,false]]){
  assert.equal(practiceFitMode('auto',w,h,touch),'width');
  assert.ok(Math.abs(794*practiceZoom(w-8,h,practiceFitMode('auto',w,h,touch))-(w-8))<.001);
 }
 assert.equal(practiceFitMode('auto',1440,900,false),'half');
 assert.equal(practiceFitMode('auto',1180,720,true),'half');
 assert.equal(practiceFitMode('page',390,800,true),'page');assert.equal(practiceFitMode('width',1440,900,false),'width');
});
