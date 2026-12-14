import {practiceSource} from './practice-layout.js';
import {geometry,phraseSVG} from './music.js';
export const PAGE_CONTENT_HEIGHT=850;
export const PAGE_CONTENT_TOP=148;
export const PAGE_CONTENT_LEFT=47;
export const CARD_HEADER_HEIGHT=35;
// A practice box determines wrapping. Old music-size and
// bars-per-line fields remain readable in backups, but no longer compete.
export const PRACTICE_NOTE_SCALE=.72;
const fitCache=new WeakMap();
function fitPracticeNotation(p,s){
 const box=p.practiceBox,score=p.practiceScore?{...s,...p.practiceScore}:s;
 const key=JSON.stringify([p.id,p.name,box.width,box.spacing,p.clef,p.bars,p.events,p.chords,p.lyrics,p.barLyrics,p.showLyrics,p.reminder,p.repeat,score.key,score.time]);
 const cached=fitCache.get(p.events);if(cached?.key===key)return cached.spec;
 const phrase={...p,noteSpacing:box.spacing},options={maxWidth:box.width/PRACTICE_NOTE_SCALE,fillWidth:true,practiceSpacing:true};
 const g=geometry(phrase,score,options),scale=Math.min(PRACTICE_NOTE_SCALE,box.width/g.width),spec={phrase,options,scale,geometry:g};
 fitCache.set(p.events,{key,spec});return spec;
}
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
export function practicePiece(box,song,rowStart=0,capacity=box.height){
 const source=practiceSource(box,song);if(!source)return null;
 const {phrase:p,score}=source,spec=pageNotation(p,score),g=spec.geometry,scale=spec.scale;
 const start=g.rows[rowStart];if(!start)return null;
 // A box can continue on another sheet; spacing never rescales the symbols.
 let rowEnd=rowStart+1;
 while(rowEnd<g.rows.length&&CARD_HEADER_HEIGHT+(g.rows[rowEnd].y+g.rows[rowEnd].height-start.y)*scale<=capacity+.001)rowEnd++;
 const notationHeight=g.rows[rowEnd-1].y+g.rows[rowEnd-1].height-start.y,height=Math.max(Math.min(capacity,box.height),CARD_HEADER_HEIGHT+notationHeight*scale);
 const displayBox={...box,height,y:Math.min(box.y,PAGE_CONTENT_HEIGHT-height)};
 return {phrase:p,score,spec,box:displayBox,sourceBoxId:box.id,practice:true,rowStart,rowEnd,x:displayBox.x,y:displayBox.y,width:box.width,height,notationWidth:g.width*scale,notationHeight,scale,continuation:rowStart>0};
}
function practicePages(song){
 const layout=song.practiceLayout,pages=Array.from({length:layout.pages},(_,logical)=>({logical,texts:layout.items.filter(i=>i.type==='text'&&i.page===logical),pieces:[]})),continuations=[];
 for(const box of layout.items.filter(i=>i.type==='phrase')){
  const piece=practicePiece(box,song,0,Math.min(box.height,PAGE_CONTENT_HEIGHT-box.y));if(!piece)continue;
  pages[box.page].pieces.push(piece);if(piece.rowEnd<piece.spec.geometry.rows.length)continuations.push({box,next:piece.rowEnd});
 }
 for(const {box,next} of continuations){let start=next,page=box.page+1,part=1;const rows=practicePiece(box,song).spec.geometry.rows.length;
  while(start<rows){
   if(!pages[page])pages[page]={logical:page,texts:[],pieces:[]};
   const occupied=pages[page].pieces.filter(p=>p.x<box.x+box.width&&p.x+p.width>box.x).sort((a,b)=>a.y-b.y);
   const row=practicePiece(box,song,start,850),minimum=35+(row.spec.geometry.rows[start].height)*row.scale;let y=0;
   for(const p of occupied){if(y+minimum<=p.y)break;y=Math.max(y,p.y+p.height+18);}
   if(y+minimum>850){page++;continue;}
   const following=occupied.find(p=>p.y>y),capacity=(following?following.y-18:850)-y;
   const display={...box,id:box.id+'-continued-'+part,continuationOf:box.id,page,y,height:capacity},piece=practicePiece(display,song,start,capacity);
   piece.sourceBoxId=box.id;piece.box.height=piece.height=35+piece.notationHeight*piece.scale;
   pages[page].pieces.push(piece);start=piece.rowEnd;page++;part++;
  }
 }
 return pages;
}
// Every piece contains complete systems. Overflow continues on another A4 sheet.
export function pageLayout(song){
  if(song.practiceLayout)return practicePages(song);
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
