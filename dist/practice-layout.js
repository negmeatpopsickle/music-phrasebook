import {uid,geometry} from './music.js';
export const PRACTICE_WIDTH=700,PRACTICE_HEIGHT=918,PRACTICE_TOP=112,PRACTICE_TEXT_MIN_Y=47-PRACTICE_TOP;
export const PRACTICE_MIN_BOX_SCALE=.5,PRACTICE_MAX_BOX_SCALE=1,PRACTICE_HEADER_HEIGHT=35;
export const practiceBoxScale=item=>item.boxScale??1;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));

export function ensurePracticeLayout(song,reflow=false){
 if(!song.practiceLayout)song.practiceLayout={version:1,pages:1,items:[],omitted:[],editorOrder:[]};
 const layout=song.practiceLayout,order=song.phrases.map(p=>p.id),ids=new Set(order),automatic=Array.isArray(layout.editorOrder);
 layout.items=layout.items.filter(item=>item.type==='text'||item.source||ids.has(item.phraseId));layout.omitted=layout.omitted.filter(id=>ids.has(id));
 for(const p of song.phrases)if(!layout.omitted.includes(p.id)&&!layout.items.some(i=>i.type==='phrase'&&i.phraseId===p.id)){
  if(layout.items.length>=300)break;
  const width=clamp(p.width,160,700),g=geometry({...p,noteSpacing:p.pageSpacing??1},song,{maxWidth:width/(p.pageScale??1)}),height=clamp(35+g.height*Math.min(p.pageScale??1,width/g.width),90,PRACTICE_HEIGHT);
  const item={id:uid(),type:'phrase',phraseId:p.id,page:0,x:0,y:0,width,height,musicSize:p.pageScale??1,spacing:p.pageSpacing??1,barsPerLine:0};
  if(!automatic)placeAtEnd(layout,item);layout.items.push(item);
 }
 for(const item of layout.items.filter(i=>i.type==='phrase'&&i.ranges)){const bars=item.source?.phrase.bars??song.phrases.find(p=>p.id===item.phraseId)?.bars;if(bars)item.ranges=item.ranges.map(r=>({...r,from:Math.min(r.from,bars-1),to:Math.min(r.to,bars-1)}));}
 if(automatic&&(reflow||JSON.stringify(layout.editorOrder)!==JSON.stringify(order))){
  const ordered=order.flatMap(id=>layout.items.filter(i=>i.type==='phrase'&&i.phraseId===id));
  // Generate positions from editor order before any practice formatting. Use
  // copies for measuring so a future spacing edit retains its normal wrap limit.
  const copies=ordered.map(i=>({...i}));
  try{const pages=packPracticeItems(copies,song);copies.forEach((i,n)=>Object.assign(ordered[n],{page:i.page,x:i.x,y:i.y,height:i.height}));layout.pages=Math.max(pages,1,...layout.items.map(i=>i.page+1));}
  catch(error){ // A huge notebook can still be opened; avoid exceeding saved page limits.
   for(const item of ordered){item.page=clamp(item.page,0,29);item.y=clamp(item.y,0,PRACTICE_HEIGHT-item.height);}
  }
  layout.editorOrder=order;
 }
 return layout;
}
// Existing saved layouts (without this metadata) are never silently reordered.
export function lockPracticeOrder(song){const layout=ensurePracticeLayout(song);delete layout.editorOrder;return layout;}
export function practiceSource(item,song){
 const source=item.source,original=source?.phrase||song.phrases.find(p=>p.id===item.phraseId);if(!original)return null;
 const score=source?{...song,key:source.key,time:source.time,tempo:source.tempo}:song;
 const phrase={...original,id:item.continuationOf||item.id,width:item.width,pageSpacing:item.spacing,pageScale:item.musicSize,practiceBox:item,practiceScore:{key:score.key,time:score.time,tempo:score.tempo}};
 return {phrase,score};
}
export function practiceOrderedBoxes(song,page=null){return ensurePracticeLayout(song).items.filter(i=>i.type==='phrase'&&(page==null||i.page===page)).sort((a,b)=>a.page-b.page||a.y-b.y||a.x-b.x);}
export function practiceSequence(song,page=null){
 const items=practiceOrderedBoxes(song,page);
 return items.flatMap(i=>{const source=practiceSource(i,song);return source?[source.phrase]:[];});
}
// The practice transport targets a layout box, not the editor selection or page order.
export function practicePlaybackSelection(song,id){
 const item=song.practiceLayout?.items.find(i=>i.id===id&&i.type==='phrase');
 const source=item&&practiceSource(item,song);return source?[source.phrase]:[];
}
export function initialPracticeSelection(song,currentId,editorPhraseId){
 const phrases=ensurePracticeLayout(song).items.filter(i=>i.type==='phrase');
 return (phrases.find(i=>i.id===currentId)||phrases.find(i=>i.phraseId===editorPhraseId)||phrases.slice().sort((a,b)=>a.page-b.page||a.y-b.y||a.x-b.x)[0])?.id??null;
}
// Fit uses available content dimensions; the same bounds apply to manual zoom.
export function practiceZoom(width,height,mode='page'){
 const w=width/794,h=height/1123;
 return clamp(mode==='width'?w:Math.min(w,h),.25,2);
}
export function appendPracticeItem(song,item){return placeAtEnd(lockPracticeOrder(song),item);}
function placeAtEnd(layout,item){
 const phrases=layout.items.filter(i=>i.type==='phrase'&&i.id!==item.id),last=phrases.slice().sort((a,b)=>a.page-b.page||a.y-b.y).at(-1);
 let page=last?.page??0,y=last?last.y+last.height+18:0;
 if(y+item.height>PRACTICE_HEIGHT){page++;y=0;}
 if(page>=30)throw Error('This practice layout has reached 30 pages.');
 Object.assign(item,{page,x:0,y});layout.pages=Math.max(layout.pages,page+1);return item;
}
// The wrapping limit is independent of the content's visible bounding box.
export const PRACTICE_NOTE_SCALE=.72;
export function practiceMetrics(item,song){
 const source=practiceSource(item,song);if(!source)return null;
 const wrapWidth=item.wrapWidth??item.width/practiceBoxScale(item);
 const phrase={...source.phrase,noteSpacing:item.spacing},options={maxWidth:wrapWidth/PRACTICE_NOTE_SCALE,practiceSpacing:true,barRanges:item.ranges};
 const g=geometry(phrase,source.score,options),scale=Math.min(PRACTICE_NOTE_SCALE,wrapWidth/g.width);
 return {phrase,options,geometry:g,scale};
}
export function fitPracticeItem(item,song,cachedSpec=null){
 if(item.type!=='phrase')return item;
 const factor=practiceBoxScale(item),header=PRACTICE_HEADER_HEIGHT*factor;
 item.wrapWidth??=item.width/factor;
 if(item.manualSize){item.width=clamp(item.width,160*factor,700);item.height=clamp(item.height,90*factor,PRACTICE_HEIGHT);item.x=clamp(item.x,0,700-item.width);item.y=clamp(item.y,0,PRACTICE_HEIGHT-item.height);return item;}
 const spec=cachedSpec??practiceMetrics(item,song);if(!spec)return item;
 const g=spec.geometry,scale=spec.scale*factor,minimum=header+g.rows[0].height*scale;
 item.width=Math.max(160*factor,g.width*scale);item.x=clamp(item.x,0,700-item.width);item.y=clamp(item.y,0,PRACTICE_HEIGHT-minimum);
 const capacity=Math.min(PRACTICE_HEIGHT-item.y,item.flowHeight??PRACTICE_HEIGHT);
 let end=1;while(end<g.rows.length&&header+(g.rows[end].y+g.rows[end].height)*scale<=capacity+.001)end++;
 item.height=header+(g.rows[end-1].y+g.rows[end-1].height)*scale;return item;
}
function packPracticeItems(phrases,song){
 let page=0,y=0;
 for(const item of phrases){
  if(item.manualSize){
   if(y&&y+item.height>PRACTICE_HEIGHT){page++;y=0;}
   Object.assign(item,{page,x:0,y});fitPracticeItem(item,song);y+=item.height+18;
   if(page>=30)throw Error('These phrases need more than 30 pages.');continue;
  }
  const factor=practiceBoxScale(item),header=PRACTICE_HEADER_HEIGHT*factor;
  item.wrapWidth??=item.width/factor;const spec=practiceMetrics(item,song),rows=spec.geometry.rows,scale=spec.scale*factor;
  if(y&&y+header+rows[0].height*scale>PRACTICE_HEIGHT){page++;y=0;}
  Object.assign(item,{page,x:0,y});fitPracticeItem(item,song,spec);
  let start=0;
  while(start<rows.length){const capacity=Math.min(PRACTICE_HEIGHT-y,start===0?(item.flowHeight??PRACTICE_HEIGHT):PRACTICE_HEIGHT);let end=start+1;while(end<rows.length&&header+(rows[end].y+rows[end].height-rows[start].y)*scale<=capacity+.001)end++;
   y+=header+(rows[end-1].y+rows[end-1].height-rows[start].y)*scale+18;start=end;if(start<rows.length){page++;y=0;}
  }
  if(page>=30)throw Error('These phrases need more than 30 pages.');
 }
 return page+1;
}
export function tidyPracticePhrases(song){
 const layout=lockPracticeOrder(song),items=structuredClone(layout.items),phrases=items.filter(i=>i.type==='phrase').sort((a,b)=>a.page-b.page||a.y-b.y||a.x-b.x);
 const pages=packPracticeItems(phrases,song);layout.items=items;layout.pages=Math.max(pages,1,...items.map(i=>i.page+1));return layout;
}
// Reordering only moves practice boxes. Keep crop/wrap settings, copied music,
 // text overlays and the original editor order intact.
export function reorderPracticePhrases(song,ids){
 const layout=ensurePracticeLayout(song),items=structuredClone(layout.items),byId=new Map(items.filter(i=>i.type==='phrase').map(i=>[i.id,i]));
 if(ids.length!==byId.size||new Set(ids).size!==ids.length||ids.some(id=>!byId.has(id)))throw Error('The practice phrases have changed. Reopen Reorder phrases.');
 const pages=packPracticeItems(ids.map(id=>byId.get(id)),song);
 delete layout.editorOrder;layout.items=items;layout.pages=Math.max(layout.pages,pages,1,...items.map(i=>i.page+1));return layout;
}
export function movePracticeOrder(ids,id,index){
 const from=ids.indexOf(id);if(from<0||!Number.isInteger(index)||index<0||index>=ids.length)return ids;
 const next=ids.slice();next.splice(from,1);next.splice(index,0,id);return next;
}
export const PRACTICE_HEADING_FIELDS=['title','composer','key','tempo'];
export function practiceHeadingVisibility(song){
 return Object.fromEntries(PRACTICE_HEADING_FIELDS.map(field=>[field,song.practiceLayout?.heading?.[field]!==false]));
}
export function setPracticeHeading(song,field,visible){
 if(!PRACTICE_HEADING_FIELDS.includes(field)||typeof visible!=='boolean')throw Error('Invalid page heading option.');
 const layout=lockPracticeOrder(song);layout.heading={...practiceHeadingVisibility(song),[field]:visible};return layout.heading;
}
export function addPracticePhrase(song,sourceSong,p){
 const layout=lockPracticeOrder(song);if(layout.items.length>=300)throw Error('This practice layout has reached 300 objects.');
 const source=sourceSong===song?{phraseId:p.id}:{source:{title:sourceSong.title,key:sourceSong.key,time:[...sourceSong.time],tempo:sourceSong.tempo,phrase:structuredClone(p)}};
 const score=sourceSong,g=geometry({...p,noteSpacing:1},score,{maxWidth:700}),height=clamp(35+g.height,90,PRACTICE_HEIGHT);
 const item={id:uid(),type:'phrase',...source,page:0,x:0,y:0,width:700,height,musicSize:1,spacing:1,barsPerLine:0};
 appendPracticeItem(song,item);layout.items.push(item);if(sourceSong===song)layout.omitted=layout.omitted.filter(id=>id!==p.id);return item;
}
export function addPracticeText(song,page=0){
 const layout=lockPracticeOrder(song);if(layout.items.length>=300)throw Error('This practice layout has reached 300 objects.');
 const item={id:uid(),type:'text',page,x:40,y:40,width:280,height:90,text:'',fontSize:18,bold:false,align:'left'};layout.items.push(item);return item;
}
export function removePracticeItem(song,id){
 const layout=lockPracticeOrder(song),item=layout.items.find(i=>i.id===id);layout.items=layout.items.filter(i=>i.id!==id);
 if(item?.phraseId&&!layout.items.some(i=>i.phraseId===item.phraseId)&&!layout.omitted.includes(item.phraseId))layout.omitted.push(item.phraseId);
}
export function movePracticeItem(item,x,y){item.x=clamp(x,0,700-item.width);item.y=clamp(y,item.type==='text'?PRACTICE_TEXT_MIN_Y:0,PRACTICE_HEIGHT-item.height);return item;}
export function resizePracticeItem(item,width,height){const factor=item.type==='phrase'?practiceBoxScale(item):1;if(item.type==='phrase'){item.wrapWidth??=item.width/factor;item.manualSize=true;}item.width=clamp(width,item.type==='text'?80:160*factor,700-item.x);item.height=clamp(height,item.type==='text'?32:90*factor,Math.min(PRACTICE_HEIGHT,PRACTICE_HEIGHT-item.y));return item;}

// Side grips magnify the whole existing view, not its wrapping or crop. Keep
// the top-left fixed and cap enlargement at normal notation size/page bounds.
export function scalePracticeItem(item,axis,delta){
 if(item.type!=='phrase'||!['x','y'].includes(axis))return item;
 const before=practiceBoxScale(item),dimension=axis==='x'?item.width:item.height;
 const maximum=Math.min(PRACTICE_MAX_BOX_SCALE,before*(PRACTICE_WIDTH-item.x)/item.width,before*(PRACTICE_HEIGHT-item.y)/item.height);
 const factor=clamp(before*(dimension+delta)/dimension,PRACTICE_MIN_BOX_SCALE,maximum),ratio=factor/before;
 if(Math.abs(ratio-1)<1e-8)return item;
 item.wrapWidth??=item.width/before;
 item.width*=ratio;item.height*=ratio;item.boxScale=factor;
 if(item.cropX!=null)item.cropX*=ratio;if(item.cropY!=null)item.cropY*=ratio;
 // Preserve the systems already shown on an automatic first box, rather
 // than pulling previously continued music into its now smaller outline.
 if(!item.manualSize)item.flowHeight=item.height;
 else if(item.flowHeight!=null)item.flowHeight*=ratio;
 return item;
}

// The middle handles resize the viewport without changing any musical wrapping.
// Left/top move the window over the same engraving; right/bottom keep its origin.
export function resizePracticeEdge(item,edge,dx,dy){
 const factor=item.type==='phrase'?practiceBoxScale(item):1,minWidth=item.type==='text'?80:160*factor,minHeight=item.type==='text'?32:90*factor;
 if(item.type==='phrase'){item.wrapWidth??=item.width/factor;item.manualSize=true;item.flowHeight=null;}
 if(edge==='left'){
  const right=item.x+item.width,x=clamp(item.x+dx,0,right-minWidth);
  if(item.type==='phrase')item.cropX=clamp((item.cropX??0)+x-item.x,-PRACTICE_WIDTH,PRACTICE_WIDTH);
  item.x=x;item.width=right-x;
 }else if(edge==='top'){
  const bottom=item.y+item.height,y=clamp(item.y+dy,0,bottom-minHeight);
  if(item.type==='phrase')item.cropY=clamp((item.cropY??0)+y-item.y,-PRACTICE_HEIGHT,PRACTICE_HEIGHT);
  item.y=y;item.height=bottom-y;
 }else if(edge==='right')item.width=clamp(item.width+dx,minWidth,PRACTICE_WIDTH-item.x);
 else if(edge==='bottom')item.height=clamp(item.height+dy,minHeight,PRACTICE_HEIGHT-item.y);
 return item;
}

// The corner follows the pointer in both axes. Width controls wrapping; height
// is a viewport, never snapped to a complete system. Preserve the existing
// wrap/crop when only the height changes (including old cropped layouts).
export function reflowPracticeItem(item,width,height,song){
 if(item.type!=='phrase')return resizePracticeItem(item,width,height);
 const oldWidth=item.width;
 resizePracticeItem(item,width,height);
 if(Math.abs(item.width-oldWidth)>.001){item.wrapWidth=item.width/practiceBoxScale(item);item.cropX=0;item.cropY=0;}
 item.flowHeight=null;
 return item;
}


export function wrapPracticeText(text,width,measure){
 const lines=[];for(const paragraph of String(text).split('\n')){
  let line='';for(const word of paragraph.match(/\S+|\s+/g)||['']){
   if(/^\s+$/.test(word)){line+=word;continue;}
   if(line&&measure(line+word)>width){lines.push(line.trimEnd());line='';}
   let part=word;while(part&&measure(part)>width){let n=1;while(n<part.length&&measure(part.slice(0,n+1))<=width)n++;if(line){lines.push(line);line='';}lines.push(part.slice(0,n));part=part.slice(n);}
   line+=part;
  }lines.push(line);
 }return lines;
}

export function practiceDropPosition(item,point,pages,scale=1){
 if(!pages.length)return {...item};
 const minY=item.type==='text'?PRACTICE_TEXT_MIN_Y:0;
 const distance=r=>Math.max(r.left-point.x,0,point.x-r.right)**2+Math.max(r.top+minY*scale-point.y,0,point.y-r.bottom)**2;
 const page=pages.reduce((best,p)=>distance(p)<distance(best)?p:best,pages[0]);
 const next={...item,page:page.page};next.x=clamp((point.x-page.left)/scale,0,700-item.width);next.y=clamp((point.y-page.top)/scale,minY,PRACTICE_HEIGHT-(item.type==='phrase'&&!item.manualSize?90*practiceBoxScale(item):item.height));return next;
}
