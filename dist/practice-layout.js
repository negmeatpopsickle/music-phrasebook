import {uid,geometry} from './music.js';
export const PRACTICE_WIDTH=700,PRACTICE_HEIGHT=850;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));

export function ensurePracticeLayout(song){
 if(!song.practiceLayout)song.practiceLayout={version:1,pages:song.pages,items:[],omitted:[]};
 const layout=song.practiceLayout,ids=new Set(song.phrases.map(p=>p.id));
 layout.items=layout.items.filter(item=>item.type==='text'||item.source||ids.has(item.phraseId));layout.omitted=layout.omitted.filter(id=>ids.has(id));
 for(const p of song.phrases)if(!layout.omitted.includes(p.id)&&!layout.items.some(i=>i.type==='phrase'&&i.phraseId===p.id)){
  if(layout.items.length>=300)break;
  const width=clamp(p.width,160,700),g=geometry({...p,noteSpacing:p.pageSpacing??1},song,{maxWidth:width/(p.pageScale??1)}),height=clamp(35+g.height*Math.min(p.pageScale??1,width/g.width),90,850);
  layout.items.push({id:uid(),type:'phrase',phraseId:p.id,page:clamp(p.page,0,layout.pages-1),x:clamp(p.x,0,700-width),y:clamp(p.y,0,850-height),width,height,musicSize:p.pageScale??1,spacing:p.pageSpacing??1,barsPerLine:0});
 }
 for(const item of layout.items.filter(i=>i.type==='phrase'&&i.ranges)){const bars=item.source?.phrase.bars??song.phrases.find(p=>p.id===item.phraseId)?.bars;if(bars)item.ranges=item.ranges.map(r=>({...r,from:Math.min(r.from,bars-1),to:Math.min(r.to,bars-1)}));}
 return layout;
}
export function practiceSource(item,song){
 const source=item.source,original=source?.phrase||song.phrases.find(p=>p.id===item.phraseId);if(!original)return null;
 const score=source?{...song,key:source.key,time:source.time,tempo:source.tempo}:song;
 const phrase={...original,id:item.continuationOf||item.id,width:item.width,pageSpacing:item.spacing,pageScale:item.musicSize,practiceBox:item,practiceScore:{key:score.key,time:score.time,tempo:score.tempo}};
 return {phrase,score};
}
export function practiceSequence(song,page=null){
 const items=ensurePracticeLayout(song).items.filter(i=>i.type==='phrase'&&(page==null||i.page===page)).sort((a,b)=>a.page-b.page||a.y-b.y||a.x-b.x);
 return items.flatMap(i=>{const source=practiceSource(i,song);return source?[source.phrase]:[];});
}
export function appendPracticeItem(song,item){
 const layout=ensurePracticeLayout(song),phrases=layout.items.filter(i=>i.type==='phrase'&&i.id!==item.id),last=phrases.slice().sort((a,b)=>a.page-b.page||a.y-b.y).at(-1);
 let page=last?.page??0,y=last?last.y+last.height+18:0;
 if(y+item.height>PRACTICE_HEIGHT){page++;y=0;}
 if(page>=30)throw Error('This practice layout has reached 30 pages.');
 Object.assign(item,{page,x:0,y});layout.pages=Math.max(layout.pages,page+1);return item;
}
// The wrapping limit is independent of the content's visible bounding box.
export const PRACTICE_NOTE_SCALE=.72;
export function practiceMetrics(item,song){
 const source=practiceSource(item,song);if(!source)return null;
 const phrase={...source.phrase,noteSpacing:item.spacing},options={maxWidth:(item.wrapWidth??item.width)/PRACTICE_NOTE_SCALE,practiceSpacing:true,barRanges:item.ranges};
 const g=geometry(phrase,source.score,options),scale=Math.min(PRACTICE_NOTE_SCALE,(item.wrapWidth??item.width)/g.width);
 return {phrase,options,geometry:g,scale};
}
export function fitPracticeItem(item,song){
 if(item.type!=='phrase')return item;
 item.wrapWidth??=item.width;const spec=practiceMetrics(item,song);if(!spec)return item;
 const {geometry:g,scale}=spec,minimum=35+g.rows[0].height*scale;
 item.width=Math.max(160,g.width*scale);item.x=clamp(item.x,0,700-item.width);item.y=clamp(item.y,0,850-minimum);
 let end=1;while(end<g.rows.length&&35+(g.rows[end].y+g.rows[end].height)*scale<=850-item.y+.001)end++;
 item.height=35+(g.rows[end-1].y+g.rows[end-1].height)*scale;return item;
}
export function tidyPracticePhrases(song){
 const layout=ensurePracticeLayout(song),items=structuredClone(layout.items),phrases=items.filter(i=>i.type==='phrase').sort((a,b)=>a.page-b.page||a.y-b.y||a.x-b.x);
 let page=0,y=0;
 for(const item of phrases){
  item.wrapWidth??=item.width;const spec=practiceMetrics(item,song),rows=spec.geometry.rows,scale=spec.scale;
  if(y&&y+35+rows[0].height*scale>850){page++;y=0;}
  Object.assign(item,{page,x:0,y});fitPracticeItem(item,song);
  let start=0;
  while(start<rows.length){let end=start+1;while(end<rows.length&&y+35+(rows[end].y+rows[end].height-rows[start].y)*scale<=850+.001)end++;
   y+=35+(rows[end-1].y+rows[end-1].height-rows[start].y)*scale+18;start=end;if(start<rows.length){page++;y=0;}
  }
  if(page>=30)throw Error('These phrases need more than 30 pages.');
 }
 layout.items=items;layout.pages=Math.max(page+1,1,...items.map(i=>i.page+1));return layout;
}
export function addPracticePhrase(song,sourceSong,p){
 const layout=ensurePracticeLayout(song);if(layout.items.length>=300)throw Error('This practice layout has reached 300 objects.');
 const source=sourceSong===song?{phraseId:p.id}:{source:{title:sourceSong.title,key:sourceSong.key,time:[...sourceSong.time],tempo:sourceSong.tempo,phrase:structuredClone(p)}};
 const score=sourceSong,g=geometry({...p,noteSpacing:1},score,{maxWidth:700}),height=clamp(35+g.height,90,850);
 const item={id:uid(),type:'phrase',...source,page:0,x:0,y:0,width:700,height,musicSize:1,spacing:1,barsPerLine:0};
 appendPracticeItem(song,item);layout.items.push(item);if(sourceSong===song)layout.omitted=layout.omitted.filter(id=>id!==p.id);return item;
}
export function addPracticeText(song,page=0){
 const layout=ensurePracticeLayout(song);if(layout.items.length>=300)throw Error('This practice layout has reached 300 objects.');
 const item={id:uid(),type:'text',page,x:40,y:40,width:280,height:90,text:'',fontSize:18,bold:false,align:'left'};layout.items.push(item);return item;
}
export function removePracticeItem(song,id){
 const layout=ensurePracticeLayout(song),item=layout.items.find(i=>i.id===id);layout.items=layout.items.filter(i=>i.id!==id);
 if(item?.phraseId&&!layout.items.some(i=>i.phraseId===item.phraseId)&&!layout.omitted.includes(item.phraseId))layout.omitted.push(item.phraseId);
}
export function movePracticeItem(item,x,y){item.x=clamp(x,0,700-item.width);item.y=clamp(y,0,850-item.height);return item;}
export function resizePracticeItem(item,width,height){item.width=clamp(width,item.type==='text'?80:160,700-item.x);if(item.type==='phrase')item.wrapWidth=item.width;item.height=clamp(height,item.type==='text'?32:90,850-item.y);return item;}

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
 const distance=r=>Math.max(r.left-point.x,0,point.x-r.right)**2+Math.max(r.top-point.y,0,point.y-r.bottom)**2;
 const page=pages.reduce((best,p)=>distance(p)<distance(best)?p:best,pages[0]);
 const next={...item,page:page.page};next.x=clamp((point.x-page.left)/scale,0,700-item.width);next.y=clamp((point.y-page.top)/scale,0,850-(item.type==='phrase'?90:item.height));return next;
}
