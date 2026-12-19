import {practiceSource,practiceMetrics,practiceBoxScale,PRACTICE_HEADER_HEIGHT,PRACTICE_HEIGHT,PRACTICE_TOP,practiceHeadingVisibility,retirePracticeExcerpts} from './practice-layout.js';
import {geometry,phraseSVG,keyLabel} from './music.js';
import {barLyric,phraseLyricsVisible} from './bar-lyrics.js';
export const PAGE_CONTENT_HEIGHT=PRACTICE_HEIGHT;
export const PAGE_CONTENT_TOP=PRACTICE_TOP;
export const PAGE_CONTENT_LEFT=47;
export const CARD_HEADER_HEIGHT=PRACTICE_HEADER_HEIGHT;
export function practiceHeading(song){
 const show=practiceHeadingVisibility(song);
 return {title:show.title?(song.title||'Untitled song'):null,composer:show.composer?song.composer:null,key:show.key?keyLabel(song.key)+' · '+song.time.join('/'):null,tempo:show.tempo?'♩ = '+song.tempo:null,footer:show.footer};
}
// A practice box determines wrapping. Old music-size and
// bars-per-line fields remain readable in backups, but no longer compete.
export const PRACTICE_NOTE_SCALE=.72;
function fitPracticeNotation(p,s){return practiceMetrics(p.practiceBox,s);}
export function pageNotation(p,s){
 if(p.practiceBox&&s)return fitPracticeNotation(p,s);
 const scale=p.pageScale??1;
 return {phrase:{...p,noteSpacing:p.pageSpacing??1},options:{maxWidth:p.width/scale},scale};
}
export function pageGeometry(p,s){const spec=pageNotation(p,s);return spec.geometry||geometry(spec.phrase,p.practiceScore?{...s,...p.practiceScore}:s,spec.options);}
export function pagePhraseSVG(piece,s){
 const spec=piece.spec||pageNotation(piece.phrase,piece.score||s);
 return phraseSVG(spec.phrase,piece.score||s,null,null,{...spec.options,rowStart:piece.rowStart,rowEnd:piece.rowEnd});
}
export function practicePiece(box,song,rowStart=0,capacity=PAGE_CONTENT_HEIGHT-box.y,cachedSpec=null){
 const source=practiceSource(box,song);if(!source)return null;
 const {phrase:p,score}=source,spec=cachedSpec||pageNotation(p,score),g=spec.geometry,boxScaleX=practiceBoxScale(box,'x'),boxScaleY=practiceBoxScale(box,'y'),scaleX=spec.scale*boxScaleX,scale=spec.scale*boxScaleY,headerHeight=CARD_HEADER_HEIGHT*boxScaleY;
 const start=g.rows[rowStart];if(!start)return null;
 // A manually sized box is a viewport onto the original engraving, not a
 // wrapping request. Cropped systems are not emitted again on later sheets.
 if(box.manualSize){
  const displayBox={...box},rowEnd=g.rows.length,last=g.rows[rowEnd-1],notationHeight=last.y+last.height-start.y;
  // The engraving includes blank bottom padding. Do not flag a crop of that
  // padding alone; retain allowance for ties, staccato and lyric descenders.
  const lyrics=phraseLyricsVisible(p)&&last.bars.some(b=>barLyric(p,b.bar).trim()),padding=last.reminderLines.length?16:g.staves===2?24:lyrics?20:48;
  const cropY=box.cropY??0,hiddenBelow=(notationHeight-padding)*scale-cropY>box.height-headerHeight+.5*boxScaleY;
  return {phrase:p,score,spec,box:displayBox,sourceBoxId:box.id,practice:true,rowStart,rowEnd,x:box.x,y:box.y,width:box.width,height:box.height,notationWidth:g.width*scaleX,notationHeight,scale,scaleX,boxScaleX,boxScaleY,headerHeight,continuation:false,cropped:true,cropX:box.cropX??0,cropY,hiddenBelow};
 }
 // A box can continue on another sheet; spacing never rescales the symbols.
 if(rowStart===0)capacity=Math.min(capacity,box.flowHeight??capacity);
 let rowEnd=rowStart+1;
 while(rowEnd<g.rows.length&&headerHeight+(g.rows[rowEnd].y+g.rows[rowEnd].height-start.y)*scale<=capacity+.001)rowEnd++;
 const notationHeight=g.rows[rowEnd-1].y+g.rows[rowEnd-1].height-start.y,height=headerHeight+notationHeight*scale;
 const displayBox={...box,width:Math.max(160*boxScaleX,g.width*scaleX),height,y:Math.min(box.y,PAGE_CONTENT_HEIGHT-height)};
 return {phrase:p,score,spec,box:displayBox,sourceBoxId:box.id,practice:true,rowStart,rowEnd,x:displayBox.x,y:displayBox.y,width:displayBox.width,height,notationWidth:g.width*scaleX,notationHeight,scale,scaleX,boxScaleX,boxScaleY,headerHeight,continuation:rowStart>0};
}
function practicePages(song){
 const layout=song.practiceLayout,pages=Array.from({length:layout.pages},(_,logical)=>({logical,texts:layout.items.filter(i=>i.type==='text'&&i.page===logical),pieces:[]})),continuations=[];
 for(const box of layout.items.filter(i=>i.type==='phrase')){
  const piece=practicePiece(box,song,0,PAGE_CONTENT_HEIGHT-box.y);if(!piece)continue;
  pages[box.page].pieces.push(piece);if(!box.manualSize&&piece.rowEnd<piece.spec.geometry.rows.length)continuations.push({box,next:piece.rowEnd});
 }
 for(const {box,next} of continuations){let start=next,page=box.page+1,part=1;const rows=practicePiece(box,song).spec.geometry.rows.length;
  while(start<rows){
   if(!pages[page])pages[page]={logical:page,texts:[],pieces:[]};
   const occupied=pages[page].pieces.filter(p=>p.x<box.x+box.width&&p.x+p.width>box.x).sort((a,b)=>a.y-b.y);
   const row=practicePiece(box,song,start,PAGE_CONTENT_HEIGHT),minimum=row.headerHeight+(row.spec.geometry.rows[start].height)*row.scale;let y=0;
   for(const p of occupied){if(y+minimum<=p.y)break;y=Math.max(y,p.y+p.height+18);}
   if(y+minimum>PAGE_CONTENT_HEIGHT){page++;continue;}
   const following=occupied.find(p=>p.y>y),capacity=(following?following.y-18:PAGE_CONTENT_HEIGHT)-y;
   const display={...box,id:box.id+'-continued-'+part,continuationOf:box.id,page,y,height:capacity},piece=practicePiece(display,song,start,capacity);
   piece.sourceBoxId=box.id;piece.box.height=piece.height=piece.headerHeight+piece.notationHeight*piece.scale;
   pages[page].pieces.push(piece);start=piece.rowEnd;page++;part++;
  }
 }
 return pages;
}
// Every piece contains complete systems. Overflow continues on another A4 sheet.
export function pageLayout(song){
  if(song.practiceLayout){retirePracticeExcerpts(song);return practicePages(song);}
  const pages=[];
  for(let logical=0;logical<song.pages;logical++){
    const sheets=[{logical,pieces:[]}];
    const phrases=song.phrases.filter(p=>p.page===logical).sort((a,b)=>a.y-b.y||a.x-b.x);
    for(const p of phrases){
      const spec=pageNotation(p),g=geometry(spec.phrase,song,spec.options),widthScale=Math.min(spec.scale,p.width/g.width);let sheet=0,y=p.y,start=0;
      while(start<g.rows.length){
        if(!sheets[sheet])sheets[sheet]={logical,pieces:[]};
        const current=sheets[sheet];let overlap=true;
        while(overlap){overlap=false;for(const q of current.pieces){if(p.x<q.x+q.width&&p.x+g.width*widthScale>q.x&&y<q.y+q.height&&y+CARD_HEADER_HEIGHT+g.rows[start].height*widthScale>q.y){y=q.y+q.height+18;overlap=true;}}}
        if(y+CARD_HEADER_HEIGHT+g.rows[start].height*widthScale>PAGE_CONTENT_HEIGHT&&y>0){sheet++;y=0;continue;}
        let scale=widthScale;
        if(g.rows[start].height*scale+CARD_HEADER_HEIGHT>PAGE_CONTENT_HEIGHT)scale=Math.min(scale,(PAGE_CONTENT_HEIGHT-CARD_HEADER_HEIGHT)/g.rows[start].height);
        let end=start+1;
        while(end<g.rows.length&&y+CARD_HEADER_HEIGHT+(g.rows[end].y+g.rows[end].height-g.rows[start].y)*scale<=PAGE_CONTENT_HEIGHT)end++;
        const notationHeight=g.rows[end-1].y+g.rows[end-1].height-g.rows[start].y;
        current.pieces.push({phrase:p,rowStart:start,rowEnd:end,x:p.x,y,width:g.width*scale,height:CARD_HEADER_HEIGHT+notationHeight*scale,notationHeight,scale,continuation:start>0});
        start=end;if(start<g.rows.length){sheet++;y=0;}
      }
    }
    pages.push(...sheets);
  }
  return pages;
}
